import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import starterWorker from './worker.mjs';

function createMemoryD1(sqlFileUrl) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(readFileSync(sqlFileUrl, 'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0002_webauthn_totp.sql', import.meta.url), 'utf8'));

  const makeStatement = (query, params = []) => ({
    query,
    params,
    bind(...values) {
      return makeStatement(query, values.map((v) => (v === undefined ? null : v)));
    },
    async first(colName) {
      const stmt = sqlite.prepare(query);
      const row = stmt.get(...params);
      if (!row) return null;
      return colName ? (row[colName] ?? null) : { ...row };
    },
    async all() {
      const stmt = sqlite.prepare(query);
      const rows = stmt.all(...params).map((r) => ({ ...r }));
      return { success: true, results: rows, meta: { changes: 0 } };
    },
    async run() {
      const stmt = sqlite.prepare(query);
      if (/^\s*(UPDATE|INSERT|DELETE)\b[\s\S]*\bRETURNING\b/i.test(query)) {
        const rows = stmt.all(...params).map((r) => ({ ...r }));
        return { success: true, results: rows, meta: { changes: rows.length } };
      }
      const res = stmt.run(...params);
      return { success: true, results: [], meta: { changes: Number(res.changes ?? 0) } };
    },
  });

  return {
    sqlite,
    prepare(query) {
      return makeStatement(query);
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const out = [];
        for (const s of statements) {
          out.push(await s.run());
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

function cookieHeaderFrom(response) {
  const raw = response.headers.getSetCookie?.() ?? [];
  return raw.map((line) => line.split(';')[0]).join('; ');
}

test('starter /api/blueprint and /mcp reject non-object JSON payloads cleanly', async () => {
  for (const badBody of ['null', '[]', '"str"', '42']) {
    const bp = await starterWorker.fetch(new Request('https://example.org/api/blueprint', {
      method: 'POST',
      body: badBody,
    }));
    assert.equal(bp.status, 400);

    const mcpCall = await starterWorker.fetch(new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'audit_harbor', arguments: JSON.parse(badBody) } }),
    }));
    assert.equal(mcpCall.status, 400);
    const err = await mcpCall.json();
    assert.equal(err.error.code, -32602);
  }
});

test('starter auth routes fail closed without D1 while /mcp stays available', async () => {
  const me = await starterWorker.fetch(new Request('https://example.org/api/auth/me'));
  assert.equal(me.status, 503);

  const health = await starterWorker.fetch(new Request('https://example.org/api/health'));
  assert.equal(health.status, 200);
});

test('starter auth worker fails closed without email delivery and delivers verify links via Resend', async () => {
  const db = createMemoryD1(new URL('../migrations/0001_core_auth.sql', import.meta.url));
  const origin = 'https://example.org';
  const sameOriginHeaders = {
    'content-type': 'application/json',
    origin,
    'sec-fetch-site': 'same-origin',
  };

  // Without RESEND_API_KEY + AUTH_FROM_EMAIL, join fails closed with 503.
  const noEmailRes = await starterWorker.fetch(
    new Request(`${origin}/api/auth/join`, {
      method: 'POST',
      headers: sameOriginHeaders,
      body: JSON.stringify({
        email: 'member@example.org',
        password: 'correct-horse-battery-staple',
        consent_terms: true,
        consent_privacy: true,
      }),
    }),
    { DB: db, PASSWORD_PEPPER: 'test-pepper-value-for-local-verification-012345' },
  );
  assert.equal(noEmailRes.status, 503);

  const env = {
    DB: db,
    PASSWORD_PEPPER: 'test-pepper-value-for-local-verification-012345',
    RESEND_API_KEY: 're_test_key',
    AUTH_FROM_EMAIL: 'auth@example.org',
  };

  // Cross-origin CSRF rejected.
  const csrf = await starterWorker.fetch(
    new Request(`${origin}/api/auth/join`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      body: JSON.stringify({ email: 'member@example.org', consent_terms: true, consent_privacy: true }),
    }),
    env,
  );
  assert.equal(csrf.status, 403);

  // Stub fetch to capture the real outbound Resend email instead of inserting a token into D1.
  const realFetch = globalThis.fetch;
  let capturedVerifyToken = '';
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.resend.com/emails');
    const payload = JSON.parse(String(init?.body ?? '{}'));
    assert.equal(payload.from, 'auth@example.org');
    assert.deepEqual(payload.to, ['member@example.org']);
    const match = String(payload.text).match(/\?verify=([^&\s]+)/);
    assert.ok(match, 'verification email missing ?verify= link');
    capturedVerifyToken = decodeURIComponent(match[1]);
    return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
  };

  try {
    const joinRes = await starterWorker.fetch(
      new Request(`${origin}/api/auth/join`, {
        method: 'POST',
        headers: sameOriginHeaders,
        body: JSON.stringify({
          email: 'member@example.org',
          password: 'correct-horse-battery-staple',
          display_name: 'Starter Member',
          newsletter_opt_in: false,
          consent_terms: true,
          consent_privacy: true,
        }),
      }),
      env,
    );
    assert.equal(joinRes.status, 200);
    const joinBody = await joinRes.json();
    assert.equal(joinBody.ok, true);
    assert.equal(joinBody.token, undefined);
    assert.ok(capturedVerifyToken.length >= 16);
  } finally {
    globalThis.fetch = realFetch;
  }

  // Unverified password login returns 401.
  const blockedLogin = await starterWorker.fetch(
    new Request(`${origin}/api/auth/login`, {
      method: 'POST',
      headers: sameOriginHeaders,
      body: JSON.stringify({ mode: 'password', email: 'member@example.org', password: 'correct-horse-battery-staple' }),
    }),
    env,
  );
  assert.equal(blockedLogin.status, 401);

  // Redeem the exact token delivered via the captured Resend email.
  const verifyRes = await starterWorker.fetch(
    new Request(`${origin}/api/auth/verify`, {
      method: 'POST',
      headers: sameOriginHeaders,
      body: JSON.stringify({ token: capturedVerifyToken, purpose: 'verify_email' }),
    }),
    env,
  );
  assert.equal(verifyRes.status, 200);
  const cookies = verifyRes.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /^cs_session=/);
  assert.match(cookies[0], /HttpOnly/);
  assert.match(cookies[0], /Secure/);
  assert.match(cookies[0], /SameSite=Lax/);
  assert.doesNotMatch(cookies[0], /Domain=/i);
  assert.match(cookies[1], /^cs_logged_in=1/);
  assert.doesNotMatch(cookies[1], /HttpOnly/i);
  assert.doesNotMatch(cookies[1], /Domain=/i);

  const cookie = cookieHeaderFrom(verifyRes);
  const meRes = await starterWorker.fetch(
    new Request(`${origin}/api/auth/me`, { headers: { cookie } }),
    env,
  );
  assert.equal(meRes.status, 200);
  const meJson = await meRes.json();
  assert.equal(meJson.member.email, 'member@example.org');
  assert.equal(meJson.member.email_verified, true);
  assert.match(meRes.headers.get('strict-transport-security') ?? '', /max-age=63072000;\s*includeSubDomains;\s*preload/i);
  assert.ok(meRes.headers.get('x-pq-tls-status'));

  const pkOptRes = await starterWorker.fetch(
    new Request(`${origin}/api/auth/passkey/register/options`, {
      method: 'POST',
      headers: { ...sameOriginHeaders, cookie },
      body: JSON.stringify({}),
    }),
    env,
  );
  assert.equal(pkOptRes.status, 200);
  const pkOpts = (await pkOptRes.json()).options;
  assert.deepEqual(
    pkOpts.pubKeyCredParams.map((p) => p.alg),
    [-49, -48, -50, -8, -7],
  );

  const totpStatusRes = await starterWorker.fetch(
    new Request(`${origin}/api/auth/totp/status`, { headers: { cookie } }),
    env,
  );
  assert.equal(totpStatusRes.status, 200);
  assert.equal((await totpStatusRes.json()).configured, false);

  const exportRes = await starterWorker.fetch(
    new Request(`${origin}/api/account/export`, { headers: { cookie } }),
    env,
  );
  assert.equal(exportRes.status, 200);
  const exportText = await exportRes.text();
  assert.doesNotMatch(exportText, /password_hash|token_hash/);

  const delRes = await starterWorker.fetch(
    new Request(`${origin}/api/account/delete`, {
      method: 'POST',
      headers: { ...sameOriginHeaders, cookie },
      body: JSON.stringify({ suppress_email: true }),
    }),
    env,
  );
  assert.equal(delRes.status, 200);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM community_members').get().n, 0);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM email_suppressions').get().n, 1);
  db.sqlite.close();
});
