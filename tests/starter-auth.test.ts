import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  bytesToBase64Url,
  exportMlDsa65PrivateSeed,
  exportMlKem768PrivateSeed,
  generateMlDsa65KeyPair,
  generateMlKem768KeyPair,
} from '@colorado-startups/post-quantum-encrypted-logins/core';
import { generateTotpCode } from '@colorado-startups/post-quantum-encrypted-logins/totp';
import {
  COSE_ALG_EDDSA,
  COSE_ALG_ES256,
  COSE_ALG_ML_DSA_65,
  COSE_CRV_ED25519,
  COSE_CRV_P256,
  COSE_KTY_AKP,
  COSE_KTY_EC2,
  COSE_KTY_OKP,
  encodeCbor,
  encodeCosePublicKey,
} from '@colorado-startups/post-quantum-encrypted-logins/webauthn';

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
const MIGRATION_0002_PATH = join(ROOT, 'starter/auth/migrations/0002_webauthn_totp.sql');
const ORIGIN = 'https://customer.example.org';
const PEPPER = 'unit-test-pepper-0123456789abcdef0123456789abcdef';

function createSqliteD1(): { db: D1LikeDatabase; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(readFileSync(MIGRATION_PATH, 'utf8'));
  sqlite.exec(readFileSync(MIGRATION_0002_PATH, 'utf8'));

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

test('schema matches 8 core PQ-3 auth tables + 4 WebAuthn/TOTP tables and excludes isolated tenant tables', () => {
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
      'member_passkeys',
      'member_preferences',
      'member_quests',
      'member_recovery_codes',
      'member_sessions',
      'member_sources',
      'member_totp_factors',
      'member_webauthn_challenges',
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

    // Duplicate unverified email returns neutral 200, invalidates the earlier token, and dispatches a fresh verification token.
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
    assert.equal(sent.length, 2);
    assert.equal(sent[1].purpose, 'verify_email');
    assert.notEqual(sent[1].token, sent[0].token);

    // Earlier unconsumed verify_email token is invalidated by the retry.
    const staleFounder = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: sent[0].token, purpose: 'verify_email' }),
      }),
      turnstileEnv,
    );
    assert.equal(staleFounder?.status, 400);

    // Duplicate verified email returns neutral 200 and sends no additional email.
    const verifyFounder = await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: sent[1].token, purpose: 'verify_email' }),
      }),
      turnstileEnv,
    );
    assert.equal(verifyFounder?.status, 200);
    const dupVerifiedJoin = await auth.handleRequest(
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
    assert.equal(dupVerifiedJoin?.status, 200);
    assert.equal(sent.length, 2);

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
  assert.equal(sanitizeReturnPath('/a/../..//evil.com'), null);
  assert.equal(sanitizeReturnPath('https://evil.com/account/'), null);
  assert.equal(sanitizeReturnPath('/login/'), null);
  assert.equal(sanitizeReturnPath('/login'), null);
});

async function buildAuthData(
  rpId: string,
  flags: number,
  signCount: number,
  attested?: { credentialId: Uint8Array; coseKey: Uint8Array },
): Promise<Uint8Array> {
  const rpIdHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rpId)));
  const countBytes = new Uint8Array(4);
  new DataView(countBytes.buffer).setUint32(0, signCount, false);
  if (!attested) {
    const out = new Uint8Array(37);
    out.set(rpIdHash, 0);
    out[32] = flags;
    out.set(countBytes, 33);
    return out;
  }
  const aaguid = new Uint8Array(16);
  const lenBytes = new Uint8Array(2);
  new DataView(lenBytes.buffer).setUint16(0, attested.credentialId.byteLength, false);
  const out = new Uint8Array(37 + 16 + 2 + attested.credentialId.byteLength + attested.coseKey.byteLength);
  let offset = 0;
  out.set(rpIdHash, offset); offset += 32;
  out[offset++] = flags;
  out.set(countBytes, offset); offset += 4;
  out.set(aaguid, offset); offset += 16;
  out.set(lenBytes, offset); offset += 2;
  out.set(attested.credentialId, offset); offset += attested.credentialId.byteLength;
  out.set(attested.coseKey, offset);
  return out;
}

async function buildSoftwareAuthenticator(alg: number) {
  const credentialId = crypto.getRandomValues(new Uint8Array(16));
  const credentialIdB64 = bytesToBase64Url(credentialId);
  let keyPair: CryptoKeyPair;
  let coseKey: Uint8Array;
  let signFn: (data: Uint8Array<ArrayBuffer>) => Promise<Uint8Array>;

  if (alg === COSE_ALG_ML_DSA_65) {
    keyPair = (await crypto.subtle.generateKey('ML-DSA-65' as AlgorithmIdentifier, true, ['sign', 'verify'])) as CryptoKeyPair;
    const rawPub = new Uint8Array(await (crypto.subtle as unknown as { exportKey: (f: string, k: CryptoKey) => Promise<ArrayBuffer> }).exportKey('raw-public', keyPair.publicKey));
    coseKey = encodeCosePublicKey({ kty: COSE_KTY_AKP, alg: COSE_ALG_ML_DSA_65, pub: rawPub });
    signFn = async (data) => new Uint8Array(await crypto.subtle.sign('ML-DSA-65' as AlgorithmIdentifier, keyPair.privateKey, data));
  } else if (alg === COSE_ALG_EDDSA) {
    keyPair = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
    coseKey = encodeCosePublicKey({ kty: COSE_KTY_OKP, alg: COSE_ALG_EDDSA, crv: COSE_CRV_ED25519, x: rawPub });
    signFn = async (data) => new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, keyPair.privateKey, data));
  } else {
    keyPair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
    const decodeB64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'));
    coseKey = encodeCosePublicKey({
      kty: COSE_KTY_EC2,
      alg: COSE_ALG_ES256,
      crv: COSE_CRV_P256,
      x: decodeB64(jwk.x!),
      y: decodeB64(jwk.y!),
    });
    signFn = async (data) => new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keyPair.privateKey, data));
  }

  return {
    credentialIdB64,
    async register(challenge: string, origin: string, rpId: string) {
      const clientData = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.create', challenge, origin, crossOrigin: false }));
      const authData = await buildAuthData(rpId, 0x45, 0, { credentialId, coseKey });
      const attMap = new Map<string, unknown>([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]);
      const attestationObject = encodeCbor(attMap as Parameters<typeof encodeCbor>[0]);
      return {
        id: credentialIdB64,
        rawId: credentialIdB64,
        type: 'public-key' as const,
        response: {
          clientDataJSON: bytesToBase64Url(clientData),
          attestationObject: bytesToBase64Url(attestationObject),
          transports: ['internal'],
        },
      };
    },
    async authenticate(challenge: string, origin: string, rpId: string, signCount: number) {
      const clientData = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.get', challenge, origin, crossOrigin: false }));
      const clientHash = new Uint8Array(await crypto.subtle.digest('SHA-256', clientData));
      const authData = await buildAuthData(rpId, 0x05, signCount);
      const signedInput = new Uint8Array(authData.byteLength + clientHash.byteLength);
      signedInput.set(authData, 0);
      signedInput.set(clientHash, authData.byteLength);
      const signature = await signFn(signedInput);
      return {
        id: credentialIdB64,
        rawId: credentialIdB64,
        type: 'public-key' as const,
        response: {
          clientDataJSON: bytesToBase64Url(clientData),
          authenticatorData: bytesToBase64Url(authData),
          signature: bytesToBase64Url(signature),
          userHandle: null,
        },
      };
    },
  };
}

test('passkeys support ML-DSA-65 (-49), EdDSA (-8), and ES256 (-7) with replay, rename, and lockout guards', async () => {
  const { db, sqlite } = createSqliteD1();
  const sent: AuthEmailDispatch[] = [];
  const dsaKeys = await generateMlDsa65KeyPair(true);
  const sigSeed = await exportMlDsa65PrivateSeed(dsaKeys.privateKey);
  const env = { DB: db, PASSWORD_PEPPER: PEPPER, PQ_SIGNING_PRIVATE_SEED: sigSeed };
  let fakeNowMs = Date.parse('2026-12-28T18:00:00.000Z');
  const worker = createStarterAuthWorker(harbor, { siteName: 'Demo', workersUrl: ORIGIN }, createMcpWorker, {
    onSendAuthEmail: (d) => { sent.push(d); },
    siteOrigin: ORIGIN,
    siteName: 'Demo',
    now: () => new Date(fakeNowMs),
  });

  try {
    // Join passwordless member (so removing the only passkey triggers lockout guard ONLY when magic fallback is off, or succeeds with fallback).
    await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'pq@example.org',
          password: 'strong-passkey-password-99',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      env,
    );
    const verifyRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: sent[0]!.token, purpose: 'verify_email' }),
      }),
      env,
    );
    const cookie = cookiePairHeader(verifyRes);

    const registered: { alg: number; auth: Awaited<ReturnType<typeof buildSoftwareAuthenticator>> }[] = [];
    for (const [alg, label] of [
      [COSE_ALG_ML_DSA_65, 'PQ Hardware Key'],
      [COSE_ALG_EDDSA, 'Ed25519 Key'],
      [COSE_ALG_ES256, 'ES256 Key'],
    ] as const) {
      const optRes = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/passkey/register/options`, {
          method: 'POST',
          headers: sameOriginHeaders({ cookie }),
          body: JSON.stringify({}),
        }),
        env,
      );
      assert.equal(optRes.status, 200);
      const { options } = (await optRes.json()) as { options: { challenge: string; pubKeyCredParams: { alg: number }[] } };
      assert.deepEqual(options.pubKeyCredParams.map((p) => p.alg), [-49, -48, -50, -8, -7]);

      const auth = await buildSoftwareAuthenticator(alg);
      const regPayload = await auth.register(options.challenge, ORIGIN, 'customer.example.org');
      const regRes = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/passkey/register/verify`, {
          method: 'POST',
          headers: sameOriginHeaders({ cookie }),
          body: JSON.stringify({ challenge: options.challenge, response: regPayload, nickname: label }),
        }),
        env,
      );
      assert.equal(regRes.status, 201);
      const regBody = (await regRes.json()) as { cose_alg: number; post_quantum: boolean };
      assert.equal(regBody.cose_alg, alg);
      assert.equal(regBody.post_quantum, alg === COSE_ALG_ML_DSA_65);
      registered.push({ alg, auth });
    }

    // List all 3 passkeys with zero raw COSE public key leakage.
    const listRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/passkey/list`, { headers: { cookie } }),
      env,
    );
    const listText = await listRes.text();
    assert.doesNotMatch(listText, /public_key_cose/);
    const listJson = JSON.parse(listText) as { passkeys: { credential_id: string; cose_alg: number; post_quantum: boolean }[] };
    assert.equal(listJson.passkeys.length, 3);

    // Rename ML-DSA-65 passkey.
    const pqCredId = registered[0]!.auth.credentialIdB64;
    const renameRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/passkey/rename`, {
        method: 'PATCH',
        headers: sameOriginHeaders({ cookie }),
        body: JSON.stringify({ credential_id: pqCredId, nickname: 'Renamed PQ Key' }),
      }),
      env,
    );
    assert.equal(renameRes.status, 200);

    // Authenticate with all 3 passkeys + assert sign_count replay protection.
    for (const { alg, auth } of registered) {
      const aOptRes = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/passkey/authenticate/options`, {
          method: 'POST',
          headers: sameOriginHeaders(),
          body: JSON.stringify({}),
        }),
        env,
      );
      const { options } = (await aOptRes.json()) as { options: { challenge: string } };
      const assertion = await auth.authenticate(options.challenge, ORIGIN, 'customer.example.org', 5);
      const aVerify = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/passkey/authenticate/verify`, {
          method: 'POST',
          headers: sameOriginHeaders(),
          body: JSON.stringify({ challenge: options.challenge, response: assertion }),
        }),
        env,
      );
      assert.equal(aVerify.status, 200);
      const aBody = (await aVerify.json()) as { cose_alg: number; post_quantum: boolean; step_up_token?: string };
      assert.equal(aBody.cose_alg, alg);
      assert.equal(aBody.post_quantum, alg === COSE_ALG_ML_DSA_65);
      assert.ok(aBody.step_up_token?.startsWith('v2.'));

      // Replay with lower sign count (3 < 5) must be rejected.
      const rOptRes = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/passkey/authenticate/options`, {
          method: 'POST',
          headers: sameOriginHeaders(),
          body: JSON.stringify({}),
        }),
        env,
      );
      const rOpts = (await rOptRes.json()) as { options: { challenge: string } };
      const replayed = await auth.authenticate(rOpts.options.challenge, ORIGIN, 'customer.example.org', 3);
      const replayRes = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/passkey/authenticate/verify`, {
          method: 'POST',
          headers: sameOriginHeaders(),
          body: JSON.stringify({ challenge: rOpts.options.challenge, response: replayed }),
        }),
        env,
      );
      assert.equal(replayRes.status, 401);
      assert.equal(((await replayRes.json()) as { error: string }).error, 'SIGN_COUNT_REPLAY');
    }

    // Delete 1 passkey cleanly.
    const delRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/passkey/delete`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie }),
        body: JSON.stringify({ credential_id: registered[2]!.auth.credentialIdB64 }),
      }),
      env,
    );
    assert.equal(delRes.status, 200);
  } finally {
    sqlite.close();
  }
});

test('ML-KEM-768 encrypted TOTP, ML-DSA-65 v2 MFA pending login, recovery codes, and rotation work end-to-end', async () => {
  const { db, sqlite } = createSqliteD1();
  const sent: AuthEmailDispatch[] = [];
  const kemKeys = await generateMlKem768KeyPair(true);
  const kemSeed = await exportMlKem768PrivateSeed(kemKeys.privateKey);
  const dsaKeys = await generateMlDsa65KeyPair(true);
  const sigSeed = await exportMlDsa65PrivateSeed(dsaKeys.privateKey);
  const unconfiguredEnv = { DB: db, PASSWORD_PEPPER: PEPPER };
  const env = { DB: db, PASSWORD_PEPPER: PEPPER, PQ_KEM_PRIVATE_SEED: kemSeed, PQ_SIGNING_PRIVATE_SEED: sigSeed };
  let fakeNowMs = Date.parse('2026-12-28T18:00:00.000Z');
  const worker = createStarterAuthWorker(harbor, { siteName: 'Demo', workersUrl: ORIGIN }, createMcpWorker, {
    onSendAuthEmail: (d) => { sent.push(d); },
    siteOrigin: ORIGIN,
    siteName: 'Demo',
    now: () => new Date(fakeNowMs),
  });

  try {
    await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'totp@example.org',
          password: 'totp-member-password-123',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      env,
    );
    const verifyRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: sent[0]!.token, purpose: 'verify_email' }),
      }),
      env,
    );
    const cookie = cookiePairHeader(verifyRes);

    // Without PQ_KEM_PRIVATE_SEED, TOTP reports configured: false and enroll fails closed with 503.
    const stOff = await worker.fetch(new Request(`${ORIGIN}/api/auth/totp/status`, { headers: { cookie } }), unconfiguredEnv);
    assert.equal(((await stOff.json()) as { configured: boolean }).configured, false);
    const enrollOff = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/enroll`, { method: 'POST', headers: sameOriginHeaders({ cookie }), body: '{}' }),
      unconfiguredEnv,
    );
    assert.equal(enrollOff.status, 503);

    // Enroll with ML-KEM-768 seed and confirm secret is sealed as pqe1.* envelope in D1.
    const enrollRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/enroll`, { method: 'POST', headers: sameOriginHeaders({ cookie }), body: '{}' }),
      env,
    );
    assert.equal(enrollRes.status, 201);
    const enrolled = (await enrollRes.json()) as { secret: string; otpauth_uri: string };
    assert.ok(enrolled.otpauth_uri.startsWith('otpauth://totp/'));
    const stored = sqlite.prepare('SELECT encrypted_secret FROM member_totp_factors').get() as { encrypted_secret: string };
    assert.ok(stored.encrypted_secret.startsWith('pqe1.'));
    assert.ok(!stored.encrypted_secret.includes(enrolled.secret));

    const nowSec = Math.floor(fakeNowMs / 1000);
    const { code: confirmCode } = await generateTotpCode(enrolled.secret, { timestampSeconds: nowSec });
    const confirmRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/confirm`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie }),
        body: JSON.stringify({ code: confirmCode }),
      }),
      env,
    );
    assert.equal(confirmRes.status, 200);
    const confirmed = (await confirmRes.json()) as { verified: boolean; recovery_codes: string[] };
    assert.equal(confirmed.verified, true);
    assert.equal(confirmed.recovery_codes.length, 10);

    // Sign out, then password login must return mfa_required with v2. ML-DSA-65 cs_mfa_pending and NO cs_session.
    await worker.fetch(new Request(`${ORIGIN}/api/auth/logout`, { method: 'POST', headers: sameOriginHeaders({ cookie }) }), env);
    const loginRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ mode: 'password', email: 'totp@example.org', password: 'totp-member-password-123' }),
      }),
      env,
    );
    assert.equal(loginRes.status, 200);
    const loginBody = (await loginRes.json()) as {
      mode: string;
      mfa_token: string;
      mfa_token_version: string;
      mfa_token_algorithm: string;
    };
    assert.equal(loginBody.mode, 'mfa_required');
    assert.equal(loginBody.mfa_token_version, 'v2');
    assert.equal(loginBody.mfa_token_algorithm, 'ML-DSA-65');
    assert.match(loginBody.mfa_token, /^v2\./);
    const setCookies = loginRes.headers.getSetCookie();
    assert.equal(setCookies.length, 1);
    assert.match(setCookies[0]!, /^cs_mfa_pending=/);
    assert.ok(setCookies[0]!.length < 256, 'cs_mfa_pending cookie must stay well under 4 KB browser limit');
    assert.doesNotMatch(setCookies.join(';'), /cs_session=/);
    const pendingCookie = setCookies[0]!.split(';')[0]!;

    // Mismatched or missing X-MFA-Token must fail closed with 401.
    const missingHdrRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/verify`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: pendingCookie }),
        body: JSON.stringify({ recovery_code: confirmed.recovery_codes[0]! }),
      }),
      env,
    );
    assert.equal(missingHdrRes.status, 401);

    // Complete MFA login using a single-use recovery code + nonce-bound ML-DSA-65 v2 token; reuse must fail with 401.
    const firstRecovery = confirmed.recovery_codes[0]!;
    const mfaRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/verify`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: pendingCookie, 'x-mfa-token': loginBody.mfa_token }),
        body: JSON.stringify({ recovery_code: firstRecovery }),
      }),
      env,
    );
    assert.equal(mfaRes.status, 200);
    const mfaBody = (await mfaRes.json()) as { method: string; remaining_recovery_codes: number };
    assert.equal(mfaBody.method, 'recovery_code');
    assert.equal(mfaBody.remaining_recovery_codes, 9);
    const mfaSessionCookie = cookiePairHeader(mfaRes);

    const reuseRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/verify`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: mfaSessionCookie }),
        body: JSON.stringify({ recovery_code: firstRecovery }),
      }),
      env,
    );
    assert.equal(reuseRes.status, 401);

    // Advance 60s and rotate recovery codes using a fresh deterministic TOTP code.
    fakeNowMs += 60_000;
    const { code: nextCode } = await generateTotpCode(enrolled.secret, { timestampSeconds: Math.floor(fakeNowMs / 1000) });
    const rotateRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/recovery-codes/rotate`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: mfaSessionCookie }),
        body: JSON.stringify({ code: nextCode }),
      }),
      env,
    );
    assert.equal(rotateRes.status, 200);
    const rotBody = (await rotateRes.json()) as { recovery_codes: string[] };
    assert.equal(rotBody.recovery_codes.length, 10);

    // Old recovery codes stopped working after rotation.
    const oldRecRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/verify`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: mfaSessionCookie }),
        body: JSON.stringify({ recovery_code: confirmed.recovery_codes[1]! }),
      }),
      env,
    );
    assert.equal(oldRecRes.status, 401);

    // Disable TOTP using a newly rotated recovery code.
    const disableRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/disable`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie: mfaSessionCookie }),
        body: JSON.stringify({ recovery_code: rotBody.recovery_codes[0]! }),
      }),
      env,
    );
    assert.equal(disableRes.status, 200);

    // Export never leaks encrypted_secret or code_hash.
    const exportRes = await worker.fetch(
      new Request(`${ORIGIN}/api/account/export`, { headers: { cookie: mfaSessionCookie } }),
      env,
    );
    const exportText = await exportRes.text();
    assert.doesNotMatch(exportText, /encrypted_secret|code_hash|pqe1\./);
  } finally {
    sqlite.close();
  }
});

test('handleTotpVerify enforces per-member rate limiting across rotating client IPs', async () => {
  const { db, sqlite } = createSqliteD1();
  const sent: AuthEmailDispatch[] = [];
  const kemKeys = await generateMlKem768KeyPair(true);
  const kemSeed = await exportMlKem768PrivateSeed(kemKeys.privateKey);
  const limiter = createMemoryRateLimiter({ limit: 3, windowMs: 60_000 });
  const env = { DB: db, PASSWORD_PEPPER: PEPPER, PQ_KEM_PRIVATE_SEED: kemSeed, AUTH_RATE_LIMIT: limiter };
  const worker = createStarterAuthWorker(harbor, { siteName: 'Demo', workersUrl: ORIGIN }, createMcpWorker, {
    onSendAuthEmail: (d) => { sent.push(d); },
    siteOrigin: ORIGIN,
    siteName: 'Demo',
  });
  try {
    await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders({ 'cf-connecting-ip': '203.0.113.1' }),
        body: JSON.stringify({ email: 'rl@example.org', password: 'rl-member-password-123', consent_terms: true, consent_privacy: true }),
      }),
      env,
    );
    const ver = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders({ 'cf-connecting-ip': '203.0.113.2' }),
        body: JSON.stringify({ token: sent[0]!.token, purpose: 'verify_email' }),
      }),
      env,
    );
    const cookie = cookiePairHeader(ver);

    // Rotating CF-Connecting-IP bypasses IP bucket, so 4th attempt MUST hit member-scoped 429.
    const statuses: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const res = await worker.fetch(
        new Request(`${ORIGIN}/api/auth/totp/verify`, {
          method: 'POST',
          headers: sameOriginHeaders({ cookie, 'cf-connecting-ip': `203.0.113.${20 + i}` }),
          body: JSON.stringify({ code: '000000' }),
        }),
        env,
      );
      statuses.push(res.status);
    }
    assert.deepEqual(statuses, [401, 401, 401, 429]);

    // When X-MFA-Token is present alongside an active session cookie, it MUST fail closed instead of falling back to the session member.
    const badMfaHeader = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/totp/verify`, {
        method: 'POST',
        headers: sameOriginHeaders({ cookie, 'x-mfa-token': 'v2.bad.bad.bad', 'cf-connecting-ip': '203.0.113.99' }),
        body: JSON.stringify({ code: '000000' }),
      }),
      env,
    );
    assert.equal(badMfaHeader.status, 401);
  } finally {
    sqlite.close();
  }
});

test('rejected Resend logs sanitized error and retry join for unverified email delivers redeemable token without leaking existence', async () => {
  const { db, sqlite } = createSqliteD1();
  const warnings: unknown[][] = [];
  const deliveryErrors: { purpose: string; reason: string; status?: number }[] = [];
  const originalWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args);
  };

  let attempt = 0;
  let deliveredToken = '';
  const apiKey = 're_secret_should_never_be_logged_987';
  const email = 'retry-user@example.org';
  const resendStatuses = [502, 429, 200];

  const worker = createStarterAuthWorker(
    harbor,
    { siteName: 'demo-site', workersUrl: ORIGIN, completedNodes: [] },
    createMcpWorker,
    {
      onEmailDeliveryError: (info) => {
        deliveryErrors.push(info);
      },
      fetchImpl: async (_url, init) => {
        const status = resendStatuses[attempt++] ?? 200;
        const body = JSON.parse(String(init?.body ?? '{}')) as { text: string };
        const match = body.text.match(/\?verify=([^&\s]+)/);
        assert.ok(match);
        if (status >= 200 && status < 300) {
          deliveredToken = decodeURIComponent(match[1]);
          return new Response(JSON.stringify({ id: 'em_retry_ok' }), { status: 200 });
        }
        return new Response(
          JSON.stringify({ message: `upstream failure for ${email} key=${apiKey}` }),
          { status },
        );
      },
    },
  );

  const env = {
    DB: db,
    PASSWORD_PEPPER: PEPPER,
    RESEND_API_KEY: apiKey,
    AUTH_FROM_EMAIL: 'auth@example.org',
  };

  try {
    // First join hits 502 from Resend; response stays neutral and logs are sanitized.
    const j1 = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email,
          password: 'original-strong-password-123',
          display_name: 'Original Name',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      env,
    );
    assert.equal(j1.status, 200);
    const j1Body = await j1.json();
    assert.deepEqual(j1Body, { ok: true, status: 'accepted' });

    // Second join retries unverified email, hits 429, keeps neutral response and does not overwrite profile/password.
    const j2 = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email,
          password: 'attacker-password-override-456',
          display_name: 'Overwritten Name',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      env,
    );
    assert.equal(j2.status, 200);
    assert.deepEqual(await j2.json(), j1Body);

    // Third join retries unverified email and succeeds (200 from Resend).
    const j3 = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email,
          password: 'another-override-attempt-789',
          display_name: 'Another Name',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      env,
    );
    assert.equal(j3.status, 200);
    assert.deepEqual(await j3.json(), j1Body);
    assert.ok(deliveredToken.length >= 16);

    // Verify sanitized logs and callback payloads.
    assert.equal(deliveryErrors.length, 2);
    assert.deepEqual(deliveryErrors[0], { purpose: 'verify_email', reason: 'http_error', status: 502 });
    assert.deepEqual(deliveryErrors[1], { purpose: 'verify_email', reason: 'http_error', status: 429 });
    assert.equal(warnings.length, 2);
    const serializedWarnings = JSON.stringify(warnings);
    assert.ok(serializedWarnings.includes('502'));
    assert.ok(serializedWarnings.includes('429'));
    assert.ok(!serializedWarnings.includes(apiKey));
    assert.ok(!serializedWarnings.includes(email));
    assert.ok(!serializedWarnings.includes('auth@example.org'));
    assert.ok(!serializedWarnings.includes(deliveredToken));
    assert.ok(!serializedWarnings.includes('upstream failure'));

    // Delivered retry token is redeemable and original display name/password remained intact.
    const verifyRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/verify`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ token: deliveredToken, purpose: 'verify_email' }),
      }),
      env,
    );
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as { member: { display_name: string } };
    assert.equal(verifyJson.member.display_name, 'Original Name');

    const loginOrig = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ mode: 'password', email, password: 'original-strong-password-123' }),
      }),
      env,
    );
    assert.equal(loginOrig.status, 200);
    const loginOverride = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({ mode: 'password', email, password: 'attacker-password-override-456' }),
      }),
      env,
    );
    assert.equal(loginOverride.status, 401);
  } finally {
    console.warn = originalWarn;
    sqlite.close();
  }
});

test('PATCH /api/account/settings guards resend_verification before DB writes when email delivery is unconfigured', async () => {
  const { db, sqlite } = createSqliteD1();
  const sent: AuthEmailDispatch[] = [];
  const auth = createAuthHandlers({
    siteOrigin: ORIGIN,
    onSendAuthEmail: (d) => {
      sent.push(d);
    },
  });
  const authNoEmail = createAuthHandlers({ siteOrigin: ORIGIN });
  const env = { DB: db, PASSWORD_PEPPER: PEPPER };

  try {
    // Seed an unverified account and an active session directly.
    await auth.handleRequest(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'unverified@example.org',
          display_name: 'Original',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      env,
    );
    const memberRow = sqlite
      .prepare('SELECT id FROM community_members WHERE email = ?')
      .get('unverified@example.org') as { id: string };
    const sessionToken = 'session-token-for-unverified-member-123456';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sessionToken));
    const tokenHash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const nowIso = new Date().toISOString();
    const expIso = new Date(Date.now() + 3_600_000).toISOString();
    sqlite
      .prepare(
        'INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(tokenHash, memberRow.id, nowIso, expIso, nowIso);

    const patchRes = await authNoEmail.handleRequest(
      new Request(`${ORIGIN}/api/account/settings`, {
        method: 'PATCH',
        headers: sameOriginHeaders({ cookie: `cs_session=${sessionToken}` }),
        body: JSON.stringify({
          display_name: 'Changed',
          profile_visibility: 'community',
          resend_verification: true,
        }),
      }),
      env,
    );
    assert.equal(patchRes?.status, 503);

    const afterMember = sqlite
      .prepare('SELECT display_name, email_verified_at FROM community_members WHERE id = ?')
      .get(memberRow.id) as { display_name: string | null; email_verified_at: string | null };
    const afterPrefs = sqlite
      .prepare('SELECT profile_visibility FROM member_preferences WHERE member_id = ?')
      .get(memberRow.id) as { profile_visibility: string };
    assert.equal(afterMember.display_name, 'Original');
    assert.equal(afterMember.email_verified_at, null);
    assert.equal(afterPrefs.profile_visibility, 'private');
  } finally {
    sqlite.close();
  }
});

test('email link origin honors AUTH_PREVIEW_ORIGIN only for exact loopback http origins on loopback requests', async () => {
  const { db, sqlite } = createSqliteD1();
  const capturedLinks: string[] = [];
  const worker = createStarterAuthWorker(
    harbor,
    { siteName: 'preview-site', workersUrl: ORIGIN, completedNodes: [] },
    createMcpWorker,
    {
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { text: string };
        const match = body.text.match(/https?:\/\/[^\s]+\/account\/\?verify=[^&\s]+/);
        assert.ok(match, `expected verification link in email body: ${body.text}`);
        capturedLinks.push(match[0]);
        return new Response(JSON.stringify({ id: 'em_origin' }), { status: 200 });
      },
    },
  );
  const baseEnv = {
    DB: db,
    PASSWORD_PEPPER: PEPPER,
    RESEND_API_KEY: 're_test_origin',
    AUTH_FROM_EMAIL: 'auth@example.org',
  };

  try {
    // Prod HTTPS request ignores AUTH_PREVIEW_ORIGIN and uses harbor siteOrigin.
    const prodRes = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders(),
        body: JSON.stringify({
          email: 'prod-origin@example.org',
          password: 'origin-test-password-123',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      { ...baseEnv, AUTH_PREVIEW_ORIGIN: 'http://127.0.0.1:8787' },
    );
    assert.equal(prodRes.status, 200);
    assert.ok(capturedLinks[0]?.startsWith(`${ORIGIN}/account/?verify=`));

    // Loopback request with valid AUTH_PREVIEW_ORIGIN emits loopback link.
    const localOrigin = 'http://127.0.0.1:8787';
    const localRes = await worker.fetch(
      new Request(`${localOrigin}/api/auth/join`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: localOrigin,
          'sec-fetch-site': 'same-origin',
        },
        body: JSON.stringify({
          email: 'local-origin@example.org',
          password: 'origin-test-password-123',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      { ...baseEnv, AUTH_PREVIEW_ORIGIN: localOrigin },
    );
    assert.equal(localRes.status, 200);
    assert.ok(capturedLinks[1]?.startsWith(`${localOrigin}/account/?verify=`));

    // Non-loopback AUTH_PREVIEW_ORIGIN is rejected even on loopback requests and falls back to siteOrigin.
    const evilRes = await worker.fetch(
      new Request(`${localOrigin}/api/auth/join`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: localOrigin,
          'sec-fetch-site': 'same-origin',
        },
        body: JSON.stringify({
          email: 'evil-origin@example.org',
          password: 'origin-test-password-123',
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      { ...baseEnv, AUTH_PREVIEW_ORIGIN: 'https://evil.example' },
    );
    assert.equal(evilRes.status, 200);
    assert.ok(capturedLinks[2]?.startsWith(`${ORIGIN}/account/?verify=`));

    // Loopback URL with path/query/credentials is also rejected.
    for (const badPreview of [
      'http://127.0.0.1:8787/extra',
      'http://127.0.0.1:8787/a/..',
      'http://127.1:8787',
      'http://127.0.0.1:8787?',
      'http://127.0.0.1:8787?x=1',
      'http://127.0.0.1:8787#',
      'http://127.0.0.1:8787#frag',
      'http://user:pass@127.0.0.1:8787',
      'https://127.0.0.1:8787',
    ]) {
      const idxBefore = capturedLinks.length;
      const res = await worker.fetch(
        new Request(`${localOrigin}/api/auth/join`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: localOrigin,
            'sec-fetch-site': 'same-origin',
          },
          body: JSON.stringify({
            email: `bad-${idxBefore}@example.org`,
            password: 'origin-test-password-123',
            consent_terms: true,
            consent_privacy: true,
          }),
        }),
        { ...baseEnv, AUTH_PREVIEW_ORIGIN: badPreview },
      );
      assert.equal(res.status, 200);
      assert.ok(
        capturedLinks[idxBefore]?.startsWith(`${ORIGIN}/account/?verify=`),
        `expected ${badPreview} to fall back to ${ORIGIN}, got ${capturedLinks[idxBefore]}`,
      );
    }
  } finally {
    sqlite.close();
  }
});
