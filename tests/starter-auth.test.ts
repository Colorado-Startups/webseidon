import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as harbor from '../packages/core/runtime-entry.ts';
import { createMcpWorker } from '../packages/mcp-worker/handler.ts';
import {
  type AuthEmailDispatch,
  createAuthHandlers,
  createMemoryRateLimiter,
  createStarterAuthWorker,
  type D1LikeDatabase,
  type D1LikePreparedStatement,
  type D1LikeResult,
  hashPassword,
  PBKDF2_ITERATIONS,
  verifyPassword,
} from '../packages/starter-auth/index.ts';
import { sanitizeReturnPath } from '../starter/auth/src/scripts/account-tabs.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MIGRATION_PATH = join(ROOT, 'starter/auth/migrations/0001_core_auth.sql');
const ORIGIN = 'https://customer.example.org';
const PEPPER = 'unit-test-pepper-0123456789abcdef0123456789abcdef';

function createSqliteD1(): { db: D1LikeDatabase; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(readFileSync(MIGRATION_PATH, 'utf8'));

  const makeStmt = (query: string, params: unknown[] = []): D1LikePreparedStatement => ({
    bind(...values: unknown[]) {
      return makeStmt(
        query,
        values.map((v) => (v === undefined ? null : v)),
      );
    },
    async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
      const stmt = sqlite.prepare(query);
      const row = stmt.get(...(params as (string | number | bigint | Uint8Array | null)[])) as
        | Record<string, unknown>
        | undefined;
      if (!row) return null;
      return (colName ? (row[colName] ?? null) : { ...row }) as T;
    },
    async all<T = Record<string, unknown>>(): Promise<D1LikeResult<T>> {
      const stmt = sqlite.prepare(query);
      const rows = stmt.all(...(params as (string | number | bigint | Uint8Array | null)[])) as Record<
        string,
        unknown
      >[];
      return { success: true, results: rows.map((r) => ({ ...r }) as T), meta: { changes: 0 } };
    },
    async run<T = Record<string, unknown>>(): Promise<D1LikeResult<T>> {
      const stmt = sqlite.prepare(query);
      const bound = params as (string | number | bigint | Uint8Array | null)[];
      if (/^\s*(UPDATE|INSERT|DELETE)\b[\s\S]*\bRETURNING\b/i.test(query)) {
        const rows = stmt.all(...bound) as Record<string, unknown>[];
        return { success: true, results: rows.map((r) => ({ ...r }) as T), meta: { changes: rows.length } };
      }
      const res = stmt.run(...bound);
      return { success: true, results: [], meta: { changes: Number(res.changes ?? 0) } };
    },
  });

  const db: D1LikeDatabase = {
    prepare(query: string) {
      return makeStmt(query);
    },
    async batch<T = unknown>(statements: D1LikePreparedStatement[]): Promise<D1LikeResult<T>[]> {
      sqlite.exec('BEGIN');
      try {
        const out: D1LikeResult<T>[] = [];
        for (const s of statements) {
          out.push(await s.run<T>());
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
  return { db, sqlite };
}

function sameOriginHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'content-type': 'application/json',
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    ...extra,
  };
}

function cookiePairHeader(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

test('schema matches 8 core PQ-3 auth tables and excludes isolated tenant tables', () => {
  const { sqlite } = createSqliteD1();
  try {
    const tables = (
      sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]
    ).map((r) => r.name);
    assert.deepEqual(tables, [
      'community_members',
      'email_suppressions',
      'member_auth_tokens',
      'member_oauth_identities',
      'member_preferences',
      'member_quests',
      'member_sessions',
      'member_sources',
    ]);
    assert.ok(!tables.includes('founders_waitlist'));
  } finally {
    sqlite.close();
  }
});

test('password hashing uses exact 100k PBKDF2-SHA256 format and constant-time verify', async () => {
  const hash = await hashPassword('super-secret-passphrase', PEPPER);
  const parts = hash.split('$');
  assert.equal(parts.length, 5);
  assert.equal(parts[0], 'v1');
  assert.equal(parts[1], 'pbkdf2-sha256');
  assert.equal(parts[2], String(PBKDF2_ITERATIONS));
  assert.equal(await verifyPassword('super-secret-passphrase', hash, PEPPER), true);
  assert.equal(await verifyPassword('wrong-password-12345', hash, PEPPER), false);
  assert.equal(await verifyPassword('super-secret-passphrase', hash, 'wrong-pepper'), false);
  await assert.rejects(() => hashPassword('short', ''));
});

test('join enforces CSRF, honeypot, Turnstile fail-closed, consent, rate limits, and neutral duplicate handling', async () => {
  const { db, sqlite } = createSqliteD1();
  const sent: AuthEmailDispatch[] = [];
  const auth = createAuthHandlers({
    onSendAuthEmail: (d) => {
      sent.push(d);
    },
    verifyTurnstile: async (token) => token === 'valid-turnstile-token',
  });
  const baseEnv = { DB: db, PASSWORD_PEPPER: PEPPER };

  try {
    // Missing Origin and Sec-Fetch-Site rejected (CSRF).
    const noCsrf = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'a@example.org', consent_terms: true, consent_privacy: true }),
      }),
      baseEnv,
    );
    assert.equal(noCsrf?.status, 403);

    // Honeypot returns neutral 200 without DB write or email dispatch.
    const hp = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'bot@example.org',
          website_hp: 'https://spam.example',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      baseEnv,
    );
    assert.equal(hp?.status, 200);
    assert.equal(sent.length, 0);
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM community_members').get() as { n: number }).n, 0);

    // Misconfigured Turnstile site key without secret fails closed (503).
    const misconfig = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ email: 'm@example.org', consent_terms: true, consent_privacy: true }),
      }),
      { ...baseEnv, TURNSTILE_SITE_KEY: '0xsitekey' },
    );
    assert.equal(misconfig?.status, 503);

    // Turnstile enabled: missing/invalid token rejected (403).
    const turnstileEnv = { ...baseEnv, TURNSTILE_SITE_KEY: '0xsitekey', TURNSTILE_SECRET_KEY: 'secret' };
    const badTs = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'm@example.org',
          turnstile_token: 'bad-token',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      turnstileEnv,
    );
    assert.equal(badTs?.status, 403);
    assert.equal((await badTs?.json() as { error: string }).error, 'verification');

    // Missing consent rejected (400).
    const noConsent = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'm@example.org',
          turnstile_token: 'valid-turnstile-token',
          consent_terms: false,
          consent_privacy: true,
        }),
      }),
      turnstileEnv,
    );
    assert.equal(noConsent?.status, 400);

    // Valid join succeeds and passes token ONLY to onSendAuthEmail (never HTTP body).
    const okJoin = await auth.handleRequest(
      new Request(`${ORIGIN}/api/community/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'Founder@Example.org',
          password: 'correct-horse-battery-staple',
          display_name: 'Ada Builder',
          newsletter_opt_in: true,
          consent_terms: true,
          consent_privacy: true,
          turnstile_token: 'valid-turnstile-token',
          completed_quests: ['welcome_tour'],
        }),
      }),
      turnstileEnv,
    );
    assert.equal(okJoin?.status, 200);
    const okText = await okJoin?.text() ?? '';
    assert.equal(sent.length, 1);
    assert.equal(sent[0].purpose, 'verify_email');
    assert.ok(!okText.includes(sent[0].token));

    // Duplicate email returns neutral 200 and sends no second email.
    const dupJoin = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'founder@example.org',
          password: 'another-valid-password-123',
          consent_terms: true,
          consent_privacy: true,
          turnstile_token: 'valid-turnstile-token',
        }),
      }),
      turnstileEnv,
    );
    assert.equal(dupJoin?.status, 200);
    assert.equal(sent.length, 1);

    // Rate limiter returns 429 with Retry-After: 60.
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 60_000 });
    const rlEnv = { ...baseEnv, AUTH_RATE_LIMIT: limiter };
    const r1 = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: sameOriginHeaders({ 'cf-connecting-ip': '203.0.113.9' }),
        body: JSON.stringify({ mode: 'magic', email: 'nobody@example.org' }),
      }),
      rlEnv,
    );
    assert.equal(r1?.status, 202);
    const r2 = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: sameOriginHeaders({ 'cf-connecting-ip': '203.0.113.9' }),
        body: JSON.stringify({ mode: 'magic', email: 'nobody@example.org' }),
      }),
      rlEnv,
    );
    assert.equal(r2?.status, 429);
    assert.equal(r2?.headers.get('retry-after'), '60');
  } finally {
    sqlite.close();
  }
});

test('full lifecycle: verify, dual host-only cookies, login, reset, /api/account/* CRUD, export, delete preserving suppression', async () => {
  const { db, sqlite } = createSqliteD1();
  const sent: AuthEmailDispatch[] = [];
  const worker = createStarterAuthWorker(
    harbor,
    { siteName: 'example-site', workersUrl: ORIGIN, completedNodes: [] },
    createMcpWorker,
    {
      onSendAuthEmail: (d) => {
        sent.push(d);
      },
    },
  );
  const env = { DB: db, PASSWORD_PEPPER: PEPPER };

  try {
    // Missing DB returns 503 for auth routes while /mcp and /api/health stay live.
    assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/auth/me`), {})).status, 503);
    assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/health`), {})).status, 200);
    assert.equal((await worker.fetch(new Request(`${ORIGIN}/llms.txt`), {})).status, 200);

    // Unauthenticated /api/auth/me and /api/account/* return 401.
    for (const path of ['/api/auth/me', '/api/account/settings', '/api/account/profile', '/api/account/preferences', '/api/account/quests', '/api/account/sessions', '/api/account/export']) {
      assert.equal((await worker.fetch(new Request(`${ORIGIN}${path}`), env)).status, 401, path);
    }

    // Join.
    const joinRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'alice@example.org',
          password: 'first-strong-password',
          display_name: 'Alice',
          newsletter_opt_in: false,
          consent_terms: true,
          consent_privacy: true,
          completed_quests: ['first_steps'],
        }),
      }),
      env,
    );
    assert.equal(joinRes.status, 200);
    const verifyToken = sent[0].token;

    // Unverified password login denied.
    assert.equal(
      (
        await worker.fetch(
          new Request(`${ORIGIN}/api/auth/login`, {
            method: 'POST',
            headers: sameOriginHeaders(),
            body: JSON.stringify({ mode: 'password', email: 'alice@example.org', password: 'first-strong-password' }),
          }),
          env,
        )
      ).status,
      401,
    );

    // Verify token creates session with host-only dual cookies.
    const verifyRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: verifyToken, purpose: 'verify_email' }),
      }),
      env,
    );
    assert.equal(verifyRes.status, 200);
    const cookies = verifyRes.headers.getSetCookie();
    assert.equal(cookies.length, 2);
    assert.match(cookies[0], /^cs_session=.+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/);
    assert.match(cookies[1], /^cs_logged_in=1; Path=\/; Secure; SameSite=Lax; Max-Age=2592000$/);
    assert.doesNotMatch(cookies.join('\n'), /Domain=/i);

    // Token replay fails.
    assert.equal(
      (
        await worker.fetch(
          new Request(`${ORIGIN}/api/auth/verify`, {
            method: 'POST',
            headers: sameOriginHeaders(),
            body: JSON.stringify({ token: verifyToken, purpose: 'verify_email' }),
          }),
          env,
        )
      ).status,
      400,
    );

    const cookie1 = cookiePairHeader(verifyRes);

    // Password login now succeeds and creates a second session.
    const loginRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ mode: 'password', email: 'alice@example.org', password: 'first-strong-password' }),
      }),
      env,
    );
    assert.equal(loginRes.status, 200);
    const cookie2 = cookiePairHeader(loginRes);

    // Settings GET/PATCH.
    const settingsGet = await worker.fetch(new Request(`${ORIGIN}/api/account/settings`, { headers: { cookie: cookie1 } }), env);
    assert.equal(settingsGet.status, 200);
    const settingsBody = await settingsGet.json() as { settings: { has_password: boolean; email_verified: boolean } };
    assert.equal(settingsBody.settings.has_password, true);
    assert.equal(settingsBody.settings.email_verified, true);

    const settingsPatch = await worker.fetch(
      new Request(`${ORIGIN}/api/account/settings`, {
        method: 'PATCH',
        headers: sameOriginHeaders({ cookie: cookie1 }),
        body: JSON.stringify({ display_name: 'Alice Updated', profile_visibility: 'community' }),
      }),
      env,
    );
    assert.equal(settingsPatch.status, 200);

    // Profile PATCH rejects javascript: URL and accepts https://.
    assert.equal(
      (
        await worker.fetch(
          new Request(`${ORIGIN}/api/account/profile`, {
            method: 'PATCH',
            headers: sameOriginHeaders({ cookie: cookie1 }),
            body: JSON.stringify({ website_url: 'javascript:alert(1)' }),
          }),
          env,
        )
      ).status,
      400,
    );
    const profilePatch = await worker.fetch(
      new Request(`${ORIGIN}/api/account/profile`, {
        method: 'PATCH',
        headers: sameOriginHeaders({ cookie: cookie1 }),
        body: JSON.stringify({
          company: 'Example Labs',
          role: 'Founder',
          region: 'Front Range',
          bio: 'Building clean sites.',
          website_url: 'https://example.org',
        }),
      }),
      env,
    );
    assert.equal(profilePatch.status, 200);

    // Preferences PATCH.
    const prefsPatch = await worker.fetch(
      new Request(`${ORIGIN}/api/account/preferences`, {
        method: 'PATCH',
        headers: sameOriginHeaders({ cookie: cookie1 }),
        body: JSON.stringify({ product_updates_opt_in: true }),
      }),
      env,
    );
    assert.equal(prefsPatch.status, 200);
    assert.equal((await prefsPatch.json() as { preferences: { product_updates_opt_in: boolean } }).preferences.product_updates_opt_in, true);

    // Quests GET.
    const questsRes = await worker.fetch(new Request(`${ORIGIN}/api/account/quests`, { headers: { cookie: cookie1 } }), env);
    assert.equal(questsRes.status, 200);
    assert.equal((await questsRes.json() as { quests: { quest_id: string }[] }).quests[0].quest_id, 'first_steps');

    // Sessions list exposes opaque derived IDs (never raw token_hash) and supports revoke_others + revoke.
    const sessionsRes = await worker.fetch(new Request(`${ORIGIN}/api/account/sessions`, { headers: { cookie: cookie1 } }), env);
    assert.equal(sessionsRes.status, 200);
    const sessionsData = await sessionsRes.json() as { sessions: { session_id: string; is_current: boolean }[] };
    assert.equal(sessionsData.sessions.length, 2);
    const rawHashes = (sqlite.prepare('SELECT token_hash FROM member_sessions').all() as { token_hash: string }[]).map((r) => r.token_hash);
    for (const h of rawHashes) {
      assert.ok(!JSON.stringify(sessionsData).includes(h));
    }
    const revokeOthers = await worker.fetch(
      new Request(`${ORIGIN}/api/account/sessions`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: cookie1 }),
        body: JSON.stringify({ action: 'revoke_others' }),
      }),
      env,
    );
    assert.equal(revokeOthers.status, 200);
    assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/auth/me`, { headers: { cookie: cookie2 } }), env)).status, 401);

    // Password reset request + confirm revokes all sessions and rejects old password.
    const resetReq = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/reset`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ email: 'alice@example.org' }),
      }),
      env,
    );
    assert.equal(resetReq.status, 202);
    const resetToken = sent[sent.length - 1].token;
    const resetConfirm = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/reset`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: resetToken, password: 'new-strong-password-99' }),
      }),
      env,
    );
    assert.equal(resetConfirm.status, 200);
    assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/auth/me`, { headers: { cookie: cookie1 } }), env)).status, 401);

    const relogin = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ mode: 'password', email: 'alice@example.org', password: 'new-strong-password-99' }),
      }),
      env,
    );
    assert.equal(relogin.status, 200);
    const cookie3 = cookiePairHeader(relogin);

    // Data export omits password_hash and token_hash.
    const exportRes = await worker.fetch(new Request(`${ORIGIN}/api/account/export`, { headers: { cookie: cookie3 } }), env);
    assert.equal(exportRes.status, 200);
    assert.match(exportRes.headers.get('content-disposition') ?? '', /account-export\.json/);
    const exportText = await exportRes.text();
    assert.doesNotMatch(exportText, /password_hash|token_hash/);

    // Account delete rejects prototype pollution keys cleanly.
    const protoDel = await worker.fetch(
      new Request(`${ORIGIN}/api/account/delete`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: cookie3 }),
        body: '{"__proto__":{"polluted":true}}',
      }),
      env,
    );
    assert.equal(protoDel.status, 400);

    // Account delete preserves suppression hash (newsletter_opt_in was false) and cascades child rows.
    const delRes = await worker.fetch(
      new Request(`${ORIGIN}/api/account/delete`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: cookie3 }),
        body: JSON.stringify({}),
      }),
      env,
    );
    assert.equal(delRes.status, 200);
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM community_members').get() as { n: number }).n, 0);
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM member_sessions').get() as { n: number }).n, 0);
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM member_quests').get() as { n: number }).n, 0);
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM email_suppressions').get() as { n: number }).n, 1);

    // Logout clears both host-only cookies.
    const logoutRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/logout`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: cookie3 }),
      }),
      env,
    );
    assert.equal(logoutRes.status, 200);
    assert.match(logoutRes.headers.getSetCookie().join('\n'), /Max-Age=0/);
  } finally {
    sqlite.close();
  }
});

test('email delivery fails closed with 503 when unconfigured, sends via Resend when configured, and respects explicit suppress_email: false', async () => {
  const { db, sqlite } = createSqliteD1();
  let capturedVerifyToken = '';
  const worker = createStarterAuthWorker(
    harbor,
    { siteName: 'demo-site', workersUrl: ORIGIN, completedNodes: [] },
    createMcpWorker,
    {
      fetchImpl: async (url, init) => {
        assert.equal(String(url), 'https://api.resend.com/emails');
        const body = JSON.parse(String(init?.body ?? '{}')) as { to: string[]; text: string };
        assert.deepEqual(body.to, ['bob@example.org']);
        const match = body.text.match(/\?verify=([^&\s]+)/);
        assert.ok(match);
        capturedVerifyToken = decodeURIComponent(match[1]);
        return new Response(JSON.stringify({ id: 'em_1' }), { status: 200 });
      },
    },
  );
  const noEmailEnv = { DB: db, PASSWORD_PEPPER: PEPPER };
  const resendEnv = {
    DB: db,
    PASSWORD_PEPPER: PEPPER,
    RESEND_API_KEY: 're_test_123',
    AUTH_FROM_EMAIL: 'auth@example.org',
  };

  try {
    // Join, magic login, and password reset all return 503 when email transport is missing.
    assert.equal(
      (
        await worker.fetch(
          new Request(`${ORIGIN}/api/auth/join`, {
            method: 'POST',
            headers: sameOriginHeaders(),
            body: JSON.stringify({ email: 'bob@example.org', consent_terms: true, consent_privacy: true }),
          }),
          noEmailEnv,
        )
      ).status,
      503,
    );
    assert.equal(
      (
        await worker.fetch(
          new Request(`${ORIGIN}/api/auth/login`, {
            method: 'POST',
            headers: sameOriginHeaders(),
            body: JSON.stringify({ mode: 'magic', email: 'bob@example.org' }),
          }),
          noEmailEnv,
        )
      ).status,
      503,
    );
    assert.equal(
      (
        await worker.fetch(
          new Request(`${ORIGIN}/api/auth/reset`, {
            method: 'POST',
            headers: sameOriginHeaders(),
            body: JSON.stringify({ email: 'bob@example.org' }),
          }),
          noEmailEnv,
        )
      ).status,
      503,
    );

    // Join via Resend, redeem token from email body, then delete with explicit suppress_email: false.
    const joinRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'bob@example.org',
          password: 'bob-strong-password-123',
          newsletter_opt_in: false,
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      resendEnv,
    );
    assert.equal(joinRes.status, 200);
    assert.ok(capturedVerifyToken.length >= 16);

    const verifyRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: capturedVerifyToken, purpose: 'verify_email' }),
      }),
      resendEnv,
    );
    assert.equal(verifyRes.status, 200);
    const cookie = cookiePairHeader(verifyRes);

    const delRes = await worker.fetch(
      new Request(`${ORIGIN}/api/account/delete`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie }),
        body: JSON.stringify({ suppress_email: false }),
      }),
      resendEnv,
    );
    assert.equal(delRes.status, 200);
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM community_members').get() as { n: number }).n, 0);
    assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM email_suppressions').get() as { n: number }).n, 0);
  } finally {
    sqlite.close();
  }
});

test('sanitizeReturnPath allows safe same-origin paths and blocks open redirects', () => {
  assert.equal(sanitizeReturnPath('/account/'), '/account/');
  assert.equal(sanitizeReturnPath('/account/#privacy'), '/account/#privacy');
  assert.equal(sanitizeReturnPath('/posts/?page=2#top'), '/posts/?page=2#top');
  assert.equal(sanitizeReturnPath('//evil.com'), null);
  assert.equal(sanitizeReturnPath('/\\/evil.com'), null);
  assert.equal(sanitizeReturnPath('/\\\\evil.com'), null);
  assert.equal(sanitizeReturnPath('/\t/evil.com'), null);
  assert.equal(sanitizeReturnPath('https://evil.com/account/'), null);
  assert.equal(sanitizeReturnPath('/login/'), null);
  assert.equal(sanitizeReturnPath('/login'), null);
});
