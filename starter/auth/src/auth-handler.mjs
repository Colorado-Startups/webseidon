// GENERATED FROM packages/starter-auth/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.
// packages/starter-auth/password.ts
var PBKDF2_ITERATIONS = 1e5;
var PBKDF2_SALT_BYTES = 16;
var PBKDF2_HASH_BITS = 256;
var PBKDF2_HASH_BYTES = PBKDF2_HASH_BITS / 8;
var PASSWORD_HASH_VERSION = "v1";
var PASSWORD_HASH_ALG = "pbkdf2-sha256";
var MIN_PASSWORD_LENGTH = 10;
var MAX_PASSWORD_LENGTH = 256;
var BASE64URL_PATTERN = /^[A-Za-z0-9_-]*$/;
var textEncoder = new TextEncoder();
var DUMMY_PASSWORD_HASH = `${PASSWORD_HASH_VERSION}$${PASSWORD_HASH_ALG}$${PBKDF2_ITERATIONS}$${"A".repeat(22)}$${"A".repeat(43)}`;
function bytesToBase64Url(bytes) {
  let binary = "";
  const chunkSize = 32768;
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function base64UrlToBytes(input) {
  if (!BASE64URL_PATTERN.test(input) || input.length % 4 === 1) return null;
  const padded = input.replaceAll("-", "+").replaceAll("_", "/");
  const padLen = (4 - padded.length % 4) % 4;
  try {
    const binary = atob(padded + "=".repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytesToBase64Url(bytes) === input ? bytes : null;
  } catch {
    return null;
  }
}
function constantTimeEqual(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}
function isValidPassword(raw) {
  return typeof raw === "string" && raw.length >= MIN_PASSWORD_LENGTH && raw.length <= MAX_PASSWORD_LENGTH;
}
async function hmacPepperPassword(password, pepper) {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(password));
  return new Uint8Array(sig);
}
async function derivePbkdf2(prehash, salt, iterations) {
  const keyMaterial = await crypto.subtle.importKey("raw", prehash, { name: "PBKDF2" }, false, [
    "deriveBits"
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    keyMaterial,
    PBKDF2_HASH_BITS
  );
  return new Uint8Array(bits);
}
async function hashPassword(password, pepper, iterations = PBKDF2_ITERATIONS) {
  if (!pepper) {
    throw new Error("PASSWORD_PEPPER is required");
  }
  if (!Number.isInteger(iterations) || iterations !== PBKDF2_ITERATIONS) {
    throw new Error(`PBKDF2 iterations must equal ${PBKDF2_ITERATIONS}`);
  }
  const salt = new Uint8Array(PBKDF2_SALT_BYTES);
  crypto.getRandomValues(salt);
  const prehash = await hmacPepperPassword(password, pepper);
  const derived = await derivePbkdf2(prehash, salt, iterations);
  return `${PASSWORD_HASH_VERSION}$${PASSWORD_HASH_ALG}$${iterations}$${bytesToBase64Url(salt)}$${bytesToBase64Url(derived)}`;
}
async function verifyPassword(password, storedHash, pepper) {
  if (!pepper || typeof password !== "string" || typeof storedHash !== "string") {
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 5) return false;
  const [version, alg, iterStr, saltB64, hashB64] = parts;
  if (version !== PASSWORD_HASH_VERSION || alg !== PASSWORD_HASH_ALG) return false;
  if (iterStr !== String(PBKDF2_ITERATIONS)) return false;
  const salt = base64UrlToBytes(saltB64);
  const expected = base64UrlToBytes(hashB64);
  if (!salt || !expected) return false;
  if (salt.byteLength !== PBKDF2_SALT_BYTES || expected.byteLength !== PBKDF2_HASH_BYTES) {
    return false;
  }
  const prehash = await hmacPepperPassword(password, pepper);
  const actual = await derivePbkdf2(prehash, salt, PBKDF2_ITERATIONS);
  return constantTimeEqual(actual, expected);
}

// packages/starter-auth/security.ts
var HOST_ONLY_COOKIES = {
  session: "cs_session",
  loggedInHint: "cs_logged_in"
};
var SESSION_TTL_SECONDS = 2592e3;
var AUTH_TOKEN_TTL_SECONDS = 3600;
var MAX_AUTH_JSON_BYTES = 16 * 1024;
var DEFAULT_CONSENT_VERSION = "2026-12-27";
var RESEND_EMAILS_URL = "https://api.resend.com/emails";
var RESEND_TIMEOUT_MS = 8e3;
var TURNSTILE_SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
var DANGEROUS_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var COOKIE_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
var EMAIL_PATTERN = /^[^\s@<>(),;:\\"[\]]+@[^\s@<>(),;:\\"[\]]+\.[^\s@<>(),;:\\"[\]]{2,}$/;
var SECURITY_RESPONSE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cache-Control": "no-store"
};
var textEncoder2 = new TextEncoder();
var textDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function singleLine(raw) {
  return raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}
function normalizeEmail(raw) {
  return singleLine(raw).toLowerCase();
}
function isValidEmail(email) {
  if (email.length === 0 || email.length > 254) return false;
  if (/[\s\u0000-\u001f\u007f]/.test(email)) return false;
  return EMAIL_PATTERN.test(email);
}
function isSafeHttpUrl(raw) {
  if (!raw || raw.length > 300 || /[\s\u0000-\u001f\u007f]/.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder2.encode(text));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, "0");
  }
  return hex;
}
function generateOpaqueToken(byteLength = 32) {
  if (!Number.isInteger(byteLength) || byteLength < 16 || byteLength > 128) {
    throw new Error("Token byteLength must be an integer between 16 and 128");
  }
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}
function hasDangerousKeys(root) {
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== "object") continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
      continue;
    }
    for (const key of Object.keys(current)) {
      if (DANGEROUS_KEYS.has(key)) return true;
      stack.push(current[key]);
    }
  }
  return false;
}
async function readBodyCapped(request, maxBytes = MAX_AUTH_JSON_BYTES) {
  if (!Number.isInteger(maxBytes) || maxBytes <= 0) return null;
  const contentLengthHeader = request.headers.get("Content-Length");
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) return null;
  }
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {
        });
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
async function readJsonBodyCapped(request, maxBytes = MAX_AUTH_JSON_BYTES, options) {
  const bytes = await readBodyCapped(request, maxBytes);
  if (!bytes) return { ok: false };
  try {
    const rawText = textDecoder.decode(bytes);
    if (options?.allowEmpty && rawText.trim().length === 0) {
      return { ok: true, data: {} };
    }
    const data = JSON.parse(rawText);
    if (hasDangerousKeys(data)) return { ok: false };
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}
function checkSameOriginCsrf(request) {
  let reqOrigin;
  try {
    reqOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }
  const secFetchSite = request.headers.get("Sec-Fetch-Site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") {
    return false;
  }
  const origin = request.headers.get("Origin")?.trim();
  if (origin) {
    try {
      return new URL(origin).origin === reqOrigin;
    } catch {
      return false;
    }
  }
  return secFetchSite === "same-origin";
}
function assertSafeCookieName(name) {
  if (!COOKIE_NAME_PATTERN.test(name)) {
    throw new Error("Invalid cookie name");
  }
  return name;
}
function buildSessionCookieHeaders(token, options) {
  if (!token || /[\s;\u0000-\u001f\u007f]/.test(token)) {
    throw new Error("Invalid session cookie token");
  }
  const sessionName = assertSafeCookieName(options?.sessionCookieName ?? HOST_ONLY_COOKIES.session);
  const hintName = assertSafeCookieName(options?.loggedInCookieName ?? HOST_ONLY_COOKIES.loggedInHint);
  const maxAge = options?.maxAgeSeconds ?? SESSION_TTL_SECONDS;
  if (!Number.isInteger(maxAge) || maxAge < 0) {
    throw new Error("maxAgeSeconds must be a non-negative integer");
  }
  const secureFlag = options?.secure === false ? "" : "; Secure";
  return [
    `${sessionName}=${token}; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=${maxAge}`,
    `${hintName}=1; Path=/${secureFlag}; SameSite=Lax; Max-Age=${maxAge}`
  ];
}
function buildClearSessionCookieHeaders(options) {
  const sessionName = assertSafeCookieName(options?.sessionCookieName ?? HOST_ONLY_COOKIES.session);
  const hintName = assertSafeCookieName(options?.loggedInCookieName ?? HOST_ONLY_COOKIES.loggedInHint);
  const secureFlag = options?.secure === false ? "" : "; Secure";
  return [
    `${sessionName}=; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=0`,
    `${hintName}=; Path=/${secureFlag}; SameSite=Lax; Max-Age=0`
  ];
}
function readCookie(request, name) {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      const value = part.slice(eq + 1).trim();
      return value.length > 0 ? value : null;
    }
  }
  return null;
}
function jsonResponse(body, status, extra) {
  const headers = new Headers(extra);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function jsonWithCookies(body, status, cookies, extra) {
  const headers = new Headers(extra);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    headers.set(k, v);
  }
  for (const cookie of cookies) {
    headers.append("Set-Cookie", cookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function buildRateLimitKey(request, routePath) {
  const ip = request.headers.get("CF-Connecting-IP")?.trim() || "unknown";
  return `${ip}:${routePath}`;
}
async function isRateLimited(limiter, key, options) {
  if (!limiter) return false;
  try {
    const { success } = await limiter.limit({ key });
    return !success;
  } catch {
    return options?.failClosed === true;
  }
}
function createMemoryRateLimiter(options) {
  const now = options.now ?? (() => Date.now());
  const buckets = /* @__PURE__ */ new Map();
  return {
    async limit({ key }) {
      const ts = now();
      const existing = buckets.get(key);
      if (!existing || ts >= existing.resetAt) {
        buckets.set(key, { count: 1, resetAt: ts + options.windowMs });
        return { success: options.limit >= 1 };
      }
      if (existing.count >= options.limit) {
        return { success: false };
      }
      existing.count += 1;
      return { success: true };
    }
  };
}
async function verifyTurnstile(token, secret, ip, fetchImpl = fetch) {
  if (!token || !secret) return false;
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetchImpl(TURNSTILE_SITEVERIFY, { method: "POST", body });
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}
async function sendAuthEmailViaResend(dispatch, config) {
  const apiKey = config.apiKey.trim();
  const from = config.from.trim();
  if (!apiKey || !from) return false;
  const cleanOrigin = config.siteOrigin.replace(/\/+$/, "");
  const param = dispatch.purpose === "verify_email" ? "verify" : dispatch.purpose === "magic_login" ? "magic" : "reset";
  const link = `${cleanOrigin}/account/?${param}=${encodeURIComponent(dispatch.token)}`;
  const siteLabel = singleLine(config.siteName || "Account").slice(0, 80) || "Account";
  const subject = dispatch.purpose === "verify_email" ? `Verify your email for ${siteLabel}` : dispatch.purpose === "magic_login" ? `Your one-time sign-in link for ${siteLabel}` : `Reset your password for ${siteLabel}`;
  const greeting = dispatch.displayName ? `Hi ${singleLine(dispatch.displayName)},` : "Hello,";
  const actionLine = dispatch.purpose === "verify_email" ? "Confirm your email address to activate your account:" : dispatch.purpose === "magic_login" ? "Use this one-time link to sign in:" : "Use this one-time link to set a new password:";
  const text = `${greeting}

${actionLine}
${link}

This link expires at ${dispatch.expiresAt}. If you did not request it, you can ignore this email.
`;
  try {
    const fetchFn = config.fetchImpl ?? fetch;
    const res = await fetchFn(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        from,
        to: [dispatch.email],
        subject,
        text
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS)
    });
    return res.ok;
  } catch {
    return false;
  }
}

// packages/starter-auth/store.ts
var SOURCE_CHANNEL_PATTERN = /[^a-z0-9_-]/gi;
var QUEST_ID_PATTERN = /^[a-z0-9_-]{1,64}$/;
var MAX_JOIN_QUESTS = 32;
function toSafeMember(row) {
  return {
    id: row.id,
    email: row.email,
    display_name: row.display_name,
    company: row.company,
    role: row.role,
    region: row.region,
    bio: row.bio,
    website_url: row.website_url,
    linkedin_url: row.linkedin_url,
    email_verified: row.email_verified_at !== null,
    email_verified_at: row.email_verified_at,
    has_password: row.password_hash !== null,
    created_at: row.created_at,
    last_login_at: row.last_login_at
  };
}
async function hashEmailForSuppression(email) {
  return await sha256Hex(normalizeEmail(email));
}
async function isEmailSuppressed(db, email) {
  const hash = await hashEmailForSuppression(email);
  const row = await db.prepare("SELECT 1 AS hit FROM email_suppressions WHERE email_sha256 = ?").bind(hash).first();
  return row !== null;
}
async function recordEmailSuppression(db, email, reason, now = /* @__PURE__ */ new Date()) {
  const hash = await hashEmailForSuppression(email);
  const safeReason = singleLine(reason).slice(0, 64) || "opt_out";
  const res = await db.prepare("INSERT OR IGNORE INTO email_suppressions (email_sha256, reason, created_at) VALUES (?, ?, ?)").bind(hash, safeReason, now.toISOString()).run();
  return (res.meta.changes ?? 0) > 0;
}
async function deriveSessionId(tokenHash) {
  return (await sha256Hex(`session-ui:${tokenHash}`)).slice(0, 16);
}
async function createMemberSession(db, memberId, now = /* @__PURE__ */ new Date(), ttlSeconds = SESSION_TTL_SECONDS) {
  const token = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(token);
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1e3).toISOString();
  await db.prepare(
    "INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(tokenHash, memberId, nowIso, expiresAt, nowIso).run();
  return { token, tokenHash, expiresAt };
}
async function readSessionMember(db, request, options) {
  const cookieName = options?.cookieName ?? HOST_ONLY_COOKIES.session;
  const rawToken = readCookie(request, cookieName);
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) return null;
  const tokenHash = await sha256Hex(rawToken);
  const nowIso = (options?.now ?? /* @__PURE__ */ new Date()).toISOString();
  const row = await db.prepare(
    `SELECT m.*, s.token_hash AS token_hash, s.expires_at AS session_expires_at
       FROM member_sessions s
       INNER JOIN community_members m ON m.id = s.member_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(tokenHash, nowIso).first();
  return row ?? null;
}
async function revokeMemberSession(db, tokenHash) {
  const res = await db.prepare("DELETE FROM member_sessions WHERE token_hash = ?").bind(tokenHash).run();
  return res.meta.changes ?? 0;
}
async function revokeAllMemberSessions(db, memberId) {
  const res = await db.prepare("DELETE FROM member_sessions WHERE member_id = ?").bind(memberId).run();
  return res.meta.changes ?? 0;
}
async function revokeOtherMemberSessions(db, memberId, keepTokenHash) {
  const res = await db.prepare("DELETE FROM member_sessions WHERE member_id = ? AND token_hash != ?").bind(memberId, keepTokenHash).run();
  return res.meta.changes ?? 0;
}
async function listMemberSessions(db, memberId, currentTokenHash, now = /* @__PURE__ */ new Date()) {
  const rows = await db.prepare(
    `SELECT token_hash, created_at, expires_at, last_seen_at
       FROM member_sessions
       WHERE member_id = ? AND expires_at > ?
       ORDER BY last_seen_at DESC`
  ).bind(memberId, now.toISOString()).all();
  return await Promise.all(
    (rows.results ?? []).map(async (row) => ({
      session_id: await deriveSessionId(row.token_hash),
      is_current: row.token_hash === currentTokenHash,
      created_at: row.created_at,
      expires_at: row.expires_at,
      last_seen_at: row.last_seen_at
    }))
  );
}
async function revokeMemberSessionByDerivedId(db, memberId, derivedId, currentTokenHash, now = /* @__PURE__ */ new Date()) {
  const rows = await db.prepare("SELECT token_hash FROM member_sessions WHERE member_id = ? AND expires_at > ?").bind(memberId, now.toISOString()).all();
  let matchedHash = null;
  for (const row of rows.results ?? []) {
    if (await deriveSessionId(row.token_hash) === derivedId) {
      matchedHash = row.token_hash;
      break;
    }
  }
  if (!matchedHash) return { found: false, signedOut: false };
  await revokeMemberSession(db, matchedHash);
  return { found: true, signedOut: matchedHash === currentTokenHash };
}
async function createAuthToken(db, memberId, purpose, ttlSeconds = AUTH_TOKEN_TTL_SECONDS, now = /* @__PURE__ */ new Date()) {
  const token = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(token);
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1e3).toISOString();
  await db.prepare(
    "INSERT INTO member_auth_tokens (token_hash, member_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(tokenHash, memberId, purpose, expiresAt, nowIso).run();
  return { token, tokenHash, expiresAt };
}
function sanitizeOptionalText(value, maxLen) {
  if (!value) return null;
  const cleaned = singleLine(value).slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}
function sanitizeOptionalUrl(value) {
  if (!value) return null;
  const cleaned = singleLine(value);
  return isSafeHttpUrl(cleaned) ? cleaned : null;
}
async function joinMember(db, input, options) {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) {
    throw new Error("Invalid email address");
  }
  const hasPassword = typeof input.password === "string" && input.password.length > 0;
  if (hasPassword) {
    if (!isValidPassword(input.password)) {
      throw new Error("Password length out of allowed range");
    }
    if (!options?.pepper) {
      throw new Error("PASSWORD_PEPPER is required when joining with a password");
    }
  }
  const existing = await db.prepare("SELECT id FROM community_members WHERE email = ?").bind(email).first();
  if (existing) {
    if (hasPassword && options?.pepper) {
      await verifyPassword(input.password, DUMMY_PASSWORD_HASH, options.pepper);
    }
    return { created: false, neutral: true };
  }
  let passwordHash = null;
  if (hasPassword && options?.pepper) {
    passwordHash = await hashPassword(input.password, options.pepper);
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const suppressed = await isEmailSuppressed(db, email);
  const newsletterOptIn = input.newsletterOptIn === true && !suppressed;
  const syncStatus = suppressed ? "suppressed" : "pending";
  const displayName = sanitizeOptionalText(input.displayName, 120);
  const company = sanitizeOptionalText(input.company, 120);
  const role = sanitizeOptionalText(input.role, 80);
  const region = sanitizeOptionalText(input.region, 80);
  const websiteUrl = sanitizeOptionalUrl(input.websiteUrl);
  const linkedinUrl = sanitizeOptionalUrl(input.linkedinUrl);
  const consentTermsAt = input.consentTerms === true ? nowIso : null;
  const consentPrivacyAt = input.consentPrivacy === true ? nowIso : null;
  const consentVersion = consentTermsAt || consentPrivacyAt ? input.consentVersion ?? DEFAULT_CONSENT_VERSION : null;
  const sourceChannel = input.sourceChannel ? singleLine(input.sourceChannel).replace(SOURCE_CHANNEL_PATTERN, "_").toLowerCase().slice(0, 64) || "site_join" : "site_join";
  const sourceDetail = sanitizeOptionalText(input.sourceDetail, 120);
  const memberId = crypto.randomUUID();
  const questIds = [
    ...new Set((input.completedQuests ?? []).filter((q) => QUEST_ID_PATTERN.test(q)))
  ].slice(0, MAX_JOIN_QUESTS);
  try {
    await db.batch([
      db.prepare(
        `INSERT INTO community_members
             (id, email, password_hash, display_name, company, role, region, website_url, linkedin_url,
              consent_terms_at, consent_privacy_at, consent_version, resend_sync_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        memberId,
        email,
        passwordHash,
        displayName,
        company,
        role,
        region,
        websiteUrl,
        linkedinUrl,
        consentTermsAt,
        consentPrivacyAt,
        consentVersion,
        syncStatus,
        nowIso,
        nowIso
      ),
      db.prepare(
        `INSERT INTO member_preferences
             (member_id, newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, updated_at)
           VALUES (?, ?, 0, 0, 'private', ?)`
      ).bind(memberId, newsletterOptIn ? 1 : 0, nowIso),
      db.prepare(
        `INSERT OR IGNORE INTO member_sources (member_id, source_channel, source_detail, recorded_at)
           VALUES (?, ?, ?, ?)`
      ).bind(memberId, sourceChannel, sourceDetail, nowIso),
      ...questIds.map(
        (questId) => db.prepare("INSERT OR IGNORE INTO member_quests (member_id, quest_id, completed_at) VALUES (?, ?, ?)").bind(memberId, questId, nowIso)
      )
    ]);
  } catch (err) {
    if (/UNIQUE constraint/i.test(err instanceof Error ? err.message : String(err))) {
      return { created: false, neutral: true };
    }
    throw err;
  }
  const tokenPurpose = hasPassword ? "verify_email" : "magic_login";
  const createdToken = await createAuthToken(
    db,
    memberId,
    tokenPurpose,
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS,
    now
  );
  return {
    created: true,
    neutral: false,
    memberId,
    email,
    displayName,
    suppressed,
    newsletterOptIn,
    tokenPurpose,
    token: createdToken.token,
    tokenExpiresAt: createdToken.expiresAt
  };
}
async function requestMagicLink(db, email, options) {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return { issued: false };
  const member = await db.prepare("SELECT id, display_name FROM community_members WHERE email = ?").bind(normalized).first();
  if (!member) return { issued: false };
  const created = await createAuthToken(
    db,
    member.id,
    "magic_login",
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS,
    options?.now ?? /* @__PURE__ */ new Date()
  );
  return {
    issued: true,
    memberId: member.id,
    email: normalized,
    displayName: member.display_name,
    token: created.token,
    expiresAt: created.expiresAt
  };
}
async function authenticateWithPassword(db, email, password, pepper, options) {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized) || !pepper || typeof password !== "string" || password.length === 0) {
    return { ok: false, code: "invalid_credentials" };
  }
  const member = await db.prepare("SELECT * FROM community_members WHERE email = ?").bind(normalized).first();
  if (!member || !member.password_hash || member.email_verified_at === null) {
    await verifyPassword(password, DUMMY_PASSWORD_HASH, pepper);
    return { ok: false, code: "invalid_credentials" };
  }
  const valid = await verifyPassword(password, member.password_hash, pepper);
  if (!valid) {
    return { ok: false, code: "invalid_credentials" };
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const sessionToken = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(sessionToken);
  const sessionExpiresAt = new Date(
    now.getTime() + (options?.sessionTtlSeconds ?? SESSION_TTL_SECONDS) * 1e3
  ).toISOString();
  const insert = await db.prepare(
    `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
       SELECT ?, id, ?, ?, ? FROM community_members
       WHERE id = ? AND password_hash = ? AND email_verified_at IS NOT NULL`
  ).bind(tokenHash, nowIso, sessionExpiresAt, nowIso, member.id, member.password_hash).run();
  if ((insert.meta.changes ?? 0) === 0) {
    return { ok: false, code: "invalid_credentials" };
  }
  await db.prepare("UPDATE community_members SET last_login_at = ?, updated_at = ? WHERE id = ?").bind(nowIso, nowIso, member.id).run();
  return {
    ok: true,
    member: toSafeMember({ ...member, last_login_at: nowIso, updated_at: nowIso }),
    sessionToken,
    sessionExpiresAt
  };
}
async function verifyAuthTokenAndCreateSession(db, rawToken, options) {
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
    return { ok: false, code: "invalid_token" };
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const tokenHash = await sha256Hex(rawToken);
  const sessionToken = generateOpaqueToken(32);
  const sessionTokenHash = await sha256Hex(sessionToken);
  const sessionExpiresAt = new Date(
    now.getTime() + (options?.sessionTtlSeconds ?? SESSION_TTL_SECONDS) * 1e3
  ).toISOString();
  const [p1, p2] = options?.purpose ? [options.purpose, options.purpose] : ["verify_email", "magic_login"];
  const results = await db.batch([
    db.prepare(
      `DELETE FROM member_sessions
         WHERE member_id IN (
           SELECT t.member_id
           FROM member_auth_tokens t
           INNER JOIN community_members m ON m.id = t.member_id
           WHERE t.token_hash = ?
             AND t.purpose IN (?, ?)
             AND t.consumed_at IS NULL
             AND t.expires_at > ?
             AND m.email_verified_at IS NULL
         )`
    ).bind(tokenHash, p1, p2, nowIso),
    db.prepare(
      `DELETE FROM member_oauth_identities
         WHERE email_verified = 0
           AND member_id IN (
             SELECT t.member_id
             FROM member_auth_tokens t
             INNER JOIN community_members m ON m.id = t.member_id
             WHERE t.token_hash = ?
               AND t.purpose = 'magic_login'
               AND t.purpose IN (?, ?)
               AND t.consumed_at IS NULL
               AND t.expires_at > ?
               AND m.email_verified_at IS NULL
           )`
    ).bind(tokenHash, p1, p2, nowIso),
    db.prepare(
      `DELETE FROM member_auth_tokens
         WHERE purpose = 'verify_email'
           AND consumed_at IS NULL
           AND token_hash != ?
           AND member_id IN (
             SELECT t.member_id
             FROM member_auth_tokens t
             INNER JOIN community_members m ON m.id = t.member_id
             WHERE t.token_hash = ?
               AND t.purpose = 'magic_login'
               AND t.purpose IN (?, ?)
               AND t.consumed_at IS NULL
               AND t.expires_at > ?
               AND m.email_verified_at IS NULL
           )`
    ).bind(tokenHash, tokenHash, p1, p2, nowIso),
    db.prepare(
      `UPDATE community_members
         SET password_hash = CASE
               WHEN email_verified_at IS NULL AND EXISTS (
                 SELECT 1 FROM member_auth_tokens t
                 WHERE t.token_hash = ?
                   AND t.member_id = community_members.id
                   AND t.purpose = 'magic_login'
                   AND t.purpose IN (?, ?)
                   AND t.consumed_at IS NULL
                   AND t.expires_at > ?
               ) THEN NULL
               ELSE password_hash
             END,
             email_verified_at = COALESCE(email_verified_at, ?),
             last_login_at = ?,
             updated_at = ?
         WHERE id IN (
           SELECT member_id FROM member_auth_tokens
           WHERE token_hash = ?
             AND purpose IN (?, ?)
             AND consumed_at IS NULL
             AND expires_at > ?
         )
         RETURNING *`
    ).bind(tokenHash, p1, p2, nowIso, nowIso, nowIso, nowIso, tokenHash, p1, p2, nowIso),
    db.prepare(
      `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
         SELECT ?, t.member_id, ?, ?, ?
         FROM member_auth_tokens t
         INNER JOIN community_members m ON m.id = t.member_id
         WHERE t.token_hash = ?
           AND t.purpose IN (?, ?)
           AND t.consumed_at IS NULL
           AND t.expires_at > ?`
    ).bind(sessionTokenHash, nowIso, sessionExpiresAt, nowIso, tokenHash, p1, p2, nowIso),
    db.prepare(
      `UPDATE member_auth_tokens
         SET consumed_at = ?
         WHERE token_hash = ?
           AND purpose IN (?, ?)
           AND consumed_at IS NULL
           AND expires_at > ?
         RETURNING member_id, purpose`
    ).bind(nowIso, tokenHash, p1, p2, nowIso)
  ]);
  const member = results[3]?.results?.[0] ?? null;
  const sessionInserted = (results[4]?.meta.changes ?? 0) > 0;
  const consumedRow = results[5]?.results?.[0] ?? null;
  if (!member || !sessionInserted || !consumedRow) {
    return { ok: false, code: "invalid_token" };
  }
  return {
    ok: true,
    purpose: consumedRow.purpose,
    member: toSafeMember(member),
    sessionToken,
    sessionExpiresAt
  };
}
async function requestPasswordReset(db, email, options) {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return { issued: false };
  const member = await db.prepare("SELECT id, display_name FROM community_members WHERE email = ?").bind(normalized).first();
  if (!member) return { issued: false };
  const created = await createAuthToken(
    db,
    member.id,
    "password_reset",
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS,
    options?.now ?? /* @__PURE__ */ new Date()
  );
  return {
    issued: true,
    memberId: member.id,
    email: normalized,
    displayName: member.display_name,
    token: created.token,
    expiresAt: created.expiresAt
  };
}
async function confirmPasswordReset(db, rawToken, newPassword, pepper, options) {
  if (!isValidPassword(newPassword)) {
    return { ok: false, code: "invalid_password" };
  }
  if (!pepper) {
    throw new Error("PASSWORD_PEPPER is required");
  }
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
    return { ok: false, code: "invalid_token" };
  }
  const now = options?.now ?? /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const passwordHash = await hashPassword(newPassword, pepper);
  const tokenHash = await sha256Hex(rawToken);
  const results = await db.batch([
    db.prepare(
      `DELETE FROM member_oauth_identities
         WHERE email_verified = 0
           AND member_id IN (
             SELECT m.id
             FROM community_members m
             INNER JOIN member_auth_tokens t ON t.member_id = m.id
             WHERE t.token_hash = ?
               AND t.purpose = 'password_reset'
               AND t.consumed_at IS NULL
               AND t.expires_at > ?
               AND m.email_verified_at IS NULL
           )`
    ).bind(tokenHash, nowIso),
    db.prepare(
      `UPDATE community_members
         SET password_hash = ?,
             email_verified_at = COALESCE(email_verified_at, ?),
             updated_at = ?
         WHERE id IN (
           SELECT member_id FROM member_auth_tokens
           WHERE token_hash = ?
             AND purpose = 'password_reset'
             AND consumed_at IS NULL
             AND expires_at > ?
         )`
    ).bind(passwordHash, nowIso, nowIso, tokenHash, nowIso),
    db.prepare(
      `DELETE FROM member_sessions
         WHERE member_id IN (
           SELECT member_id FROM member_auth_tokens
           WHERE token_hash = ?
             AND purpose = 'password_reset'
             AND consumed_at IS NULL
             AND expires_at > ?
         )`
    ).bind(tokenHash, nowIso),
    db.prepare(
      `DELETE FROM member_auth_tokens
         WHERE token_hash != ?
           AND consumed_at IS NULL
           AND member_id IN (
             SELECT member_id FROM member_auth_tokens
             WHERE token_hash = ?
               AND purpose = 'password_reset'
               AND consumed_at IS NULL
               AND expires_at > ?
           )`
    ).bind(tokenHash, tokenHash, nowIso),
    db.prepare(
      `UPDATE member_auth_tokens
         SET consumed_at = ?
         WHERE token_hash = ?
           AND purpose = 'password_reset'
           AND consumed_at IS NULL
           AND expires_at > ?
         RETURNING member_id`
    ).bind(nowIso, tokenHash, nowIso)
  ]);
  const updatedMember = (results[1]?.meta.changes ?? 0) > 0;
  const consumedRow = results[4]?.results?.[0] ?? null;
  if (!updatedMember || !consumedRow) {
    return { ok: false, code: "invalid_token" };
  }
  return { ok: true, memberId: consumedRow.member_id, sessionsRevoked: results[2]?.meta.changes ?? 0 };
}
async function getMemberPreferences(db, memberId, email, now = /* @__PURE__ */ new Date()) {
  const [row, suppressed] = await Promise.all([
    db.prepare(
      `SELECT newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at
         FROM member_preferences
         WHERE member_id = ?`
    ).bind(memberId).first(),
    isEmailSuppressed(db, email)
  ]);
  if (!row) {
    return {
      newsletter_opt_in: false,
      product_updates_opt_in: false,
      events_opt_in: false,
      profile_visibility: "private",
      reopted_in_at: null,
      suppressed,
      updated_at: now.toISOString()
    };
  }
  return {
    newsletter_opt_in: row.newsletter_opt_in === 1 && !suppressed,
    product_updates_opt_in: row.product_updates_opt_in === 1 && !suppressed,
    events_opt_in: row.events_opt_in === 1 && !suppressed,
    profile_visibility: row.profile_visibility === "community" ? "community" : "private",
    reopted_in_at: row.reopted_in_at,
    suppressed,
    updated_at: row.updated_at
  };
}
async function updateMemberPreferences(db, memberId, email, patch, now = /* @__PURE__ */ new Date()) {
  const current = await getMemberPreferences(db, memberId, email, now);
  const nowIso = now.toISOString();
  const nextNewsletter = current.suppressed ? false : patch.newsletter_opt_in ?? current.newsletter_opt_in;
  const nextProduct = current.suppressed ? false : patch.product_updates_opt_in ?? current.product_updates_opt_in;
  const nextEvents = current.suppressed ? false : patch.events_opt_in ?? current.events_opt_in;
  const nextVisibility = patch.profile_visibility ?? current.profile_visibility;
  const reoptedInAt = !current.newsletter_opt_in && nextNewsletter ? nowIso : current.reopted_in_at;
  await db.prepare(
    `INSERT INTO member_preferences
         (member_id, newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(member_id) DO UPDATE SET
         newsletter_opt_in = excluded.newsletter_opt_in,
         product_updates_opt_in = excluded.product_updates_opt_in,
         events_opt_in = excluded.events_opt_in,
         profile_visibility = excluded.profile_visibility,
         reopted_in_at = excluded.reopted_in_at,
         updated_at = excluded.updated_at`
  ).bind(
    memberId,
    nextNewsletter ? 1 : 0,
    nextProduct ? 1 : 0,
    nextEvents ? 1 : 0,
    nextVisibility,
    reoptedInAt,
    nowIso
  ).run();
  return {
    newsletter_opt_in: nextNewsletter,
    product_updates_opt_in: nextProduct,
    events_opt_in: nextEvents,
    profile_visibility: nextVisibility,
    reopted_in_at: reoptedInAt,
    suppressed: current.suppressed,
    updated_at: nowIso
  };
}
async function getMemberProfile(db, memberId) {
  const row = await db.prepare("SELECT * FROM community_members WHERE id = ?").bind(memberId).first();
  return row ? toSafeMember(row) : null;
}
async function updateMemberProfile(db, member, patch, now = /* @__PURE__ */ new Date()) {
  let websiteUrl = member.website_url;
  if (patch.website_url !== void 0) {
    const trimmed = patch.website_url === null ? "" : singleLine(patch.website_url);
    if (trimmed && !isSafeHttpUrl(trimmed)) return { ok: false, code: "invalid_url" };
    websiteUrl = trimmed || null;
  }
  let linkedinUrl = member.linkedin_url;
  if (patch.linkedin_url !== void 0) {
    const trimmed = patch.linkedin_url === null ? "" : singleLine(patch.linkedin_url);
    if (trimmed && !isSafeHttpUrl(trimmed)) return { ok: false, code: "invalid_url" };
    linkedinUrl = trimmed || null;
  }
  const displayName = patch.display_name !== void 0 ? sanitizeOptionalText(patch.display_name, 120) : member.display_name;
  const company = patch.company !== void 0 ? sanitizeOptionalText(patch.company, 120) : member.company;
  const role = patch.role !== void 0 ? sanitizeOptionalText(patch.role, 80) : member.role;
  const region = patch.region !== void 0 ? sanitizeOptionalText(patch.region, 80) : member.region;
  const bio = patch.bio !== void 0 ? patch.bio === null ? null : patch.bio.trim().slice(0, 500) || null : member.bio;
  const nowIso = now.toISOString();
  await db.prepare(
    `UPDATE community_members
       SET display_name = ?, company = ?, role = ?, region = ?, bio = ?, website_url = ?, linkedin_url = ?, updated_at = ?
       WHERE id = ?`
  ).bind(displayName, company, role, region, bio, websiteUrl, linkedinUrl, nowIso, member.id).run();
  const updated = await getMemberProfile(db, member.id);
  return {
    ok: true,
    profile: updated ?? toSafeMember({
      ...member,
      display_name: displayName,
      company,
      role,
      region,
      bio,
      website_url: websiteUrl,
      linkedin_url: linkedinUrl,
      updated_at: nowIso
    })
  };
}
async function listMemberOAuthIdentities(db, memberId) {
  const rows = await db.prepare(
    `SELECT id, provider, provider_username, provider_email, email_verified, ai_client_id, created_at, last_used_at
       FROM member_oauth_identities
       WHERE member_id = ?
       ORDER BY created_at ASC`
  ).bind(memberId).all();
  return (rows.results ?? []).map((row) => ({
    id: row.id,
    provider: row.provider,
    username: row.provider_username,
    email: row.provider_email,
    email_verified: row.email_verified === 1,
    ai_client_id: row.ai_client_id,
    created_at: row.created_at,
    last_used_at: row.last_used_at
  }));
}
async function listMemberQuests(db, memberId) {
  const rows = await db.prepare("SELECT quest_id, completed_at FROM member_quests WHERE member_id = ? ORDER BY completed_at ASC").bind(memberId).all();
  return rows.results ?? [];
}
async function exportMemberData(db, member, now = /* @__PURE__ */ new Date()) {
  const [preferences, sources, quests, sessions, authTokens, oauthIdentities, suppressed] = await Promise.all([
    db.prepare(
      `SELECT newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at
           FROM member_preferences WHERE member_id = ?`
    ).bind(member.id).first(),
    db.prepare("SELECT source_channel, source_detail, recorded_at FROM member_sources WHERE member_id = ? ORDER BY recorded_at ASC").bind(member.id).all(),
    db.prepare("SELECT quest_id, completed_at FROM member_quests WHERE member_id = ? ORDER BY completed_at ASC").bind(member.id).all(),
    db.prepare("SELECT created_at, expires_at, last_seen_at FROM member_sessions WHERE member_id = ? ORDER BY created_at DESC").bind(member.id).all(),
    db.prepare("SELECT purpose, created_at, expires_at, consumed_at FROM member_auth_tokens WHERE member_id = ? ORDER BY created_at DESC").bind(member.id).all(),
    db.prepare(
      `SELECT provider, provider_username, ai_client_id, email_verified, created_at, last_used_at
           FROM member_oauth_identities WHERE member_id = ? ORDER BY created_at ASC`
    ).bind(member.id).all(),
    isEmailSuppressed(db, member.email)
  ]);
  return {
    exported_at: now.toISOString(),
    member: toSafeMember(member),
    email_suppressed: suppressed,
    preferences: preferences ?? null,
    sources: sources.results ?? [],
    quests: quests.results ?? [],
    sessions: sessions.results ?? [],
    auth_tokens: authTokens.results ?? [],
    oauth_identities: oauthIdentities.results ?? []
  };
}
async function deleteMemberPreservingSuppression(db, memberId, options) {
  const member = await db.prepare("SELECT email FROM community_members WHERE id = ?").bind(memberId).first();
  if (!member) {
    return { deleted: false, suppressed: false };
  }
  const prefs = await db.prepare("SELECT newsletter_opt_in FROM member_preferences WHERE member_id = ?").bind(memberId).first();
  const wasOptedOut = prefs !== null && prefs.newsletter_opt_in === 0;
  const shouldSuppress = options?.suppressRequested === true ? true : options?.suppressRequested === false ? false : wasOptedOut;
  const nowIso = (options?.now ?? /* @__PURE__ */ new Date()).toISOString();
  if (shouldSuppress) {
    const emailHash = await hashEmailForSuppression(member.email);
    const safeReason = singleLine(options?.reason ?? "account_deleted").slice(0, 64) || "account_deleted";
    const results = await db.batch([
      db.prepare("INSERT OR IGNORE INTO email_suppressions (email_sha256, reason, created_at) VALUES (?, ?, ?)").bind(emailHash, safeReason, nowIso),
      db.prepare("DELETE FROM community_members WHERE id = ?").bind(memberId)
    ]);
    return {
      suppressed: (results[0]?.meta.changes ?? 0) > 0,
      deleted: (results[1]?.meta.changes ?? 0) > 0
    };
  }
  const del = await db.prepare("DELETE FROM community_members WHERE id = ?").bind(memberId).run();
  return {
    suppressed: false,
    deleted: (del.meta.changes ?? 0) > 0
  };
}

// packages/starter-auth/index.ts
var SESSION_UI_ID_PATTERN = /^[0-9a-f]{16}$/;
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function optionalString(obj, key, maxLen) {
  const val = obj[key];
  if (val === void 0 || val === null) return void 0;
  if (typeof val !== "string" || val.length > maxLen) return void 0;
  return val;
}
function optionalNullableString(obj, key, maxLen) {
  if (!(key in obj) || obj[key] === void 0) return { ok: true, value: void 0 };
  const val = obj[key];
  if (val === null) return { ok: true, value: null };
  if (typeof val !== "string" || val.length > maxLen) return { ok: false };
  return { ok: true, value: val };
}
function resolveSecureCookies(request, explicit) {
  if (explicit !== void 0) return explicit;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return true;
  }
}
function hasResendConfig(env) {
  return typeof env.RESEND_API_KEY === "string" && env.RESEND_API_KEY.trim().length > 0 && typeof env.AUTH_FROM_EMAIL === "string" && env.AUTH_FROM_EMAIL.trim().length > 0;
}
async function dispatchEmail(options, env, request, dispatch, ctx) {
  const send = async () => {
    if (options.onSendAuthEmail) {
      await options.onSendAuthEmail(dispatch);
      return;
    }
    if (!hasResendConfig(env)) return;
    let siteOrigin = options.siteOrigin;
    if (!siteOrigin) {
      try {
        siteOrigin = new URL(request.url).origin;
      } catch {
        return;
      }
    }
    await sendAuthEmailViaResend(dispatch, {
      apiKey: env.RESEND_API_KEY,
      from: env.AUTH_FROM_EMAIL,
      siteOrigin,
      siteName: options.siteName,
      fetchImpl: options.fetchImpl
    });
  };
  const task = Promise.resolve().then(send).catch(() => {
  });
  if (ctx) {
    ctx.waitUntil(task);
    return;
  }
  await task;
}
function formatSettings(email, displayName, visibility, hasPassword, emailVerifiedAt, resendSyncStatus, createdAt, lastLoginAt) {
  return {
    email,
    display_name: displayName,
    profile_visibility: visibility,
    has_password: hasPassword,
    email_verified: emailVerifiedAt !== null,
    email_verified_at: emailVerifiedAt,
    resend_sync_status: resendSyncStatus,
    created_at: createdAt,
    last_login_at: lastLoginAt
  };
}
function isAuthPath(pathname) {
  return pathname.startsWith("/api/auth/") || pathname.startsWith("/api/account/") || pathname === "/api/community/join";
}
function methodNotAllowed(allow) {
  return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: allow });
}
function createAuthHandlers(options = {}) {
  const prefix = (options.routePrefix ?? "/api/auth").replace(/\/+$/, "");
  const sessionTtl = options.sessionTtlSeconds ?? SESSION_TTL_SECONDS;
  const tokenTtl = options.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS;
  const consentVersion = options.consentVersion ?? DEFAULT_CONSENT_VERSION;
  const sessionCookieName = options.sessionCookieName ?? HOST_ONLY_COOKIES.session;
  const loggedInCookieName = options.loggedInCookieName ?? HOST_ONLY_COOKIES.loggedInHint;
  const maxJsonBytes = options.maxJsonBytes ?? MAX_AUTH_JSON_BYTES;
  const rateLimitFailClosed = options.rateLimitFailClosed ?? false;
  const getNow = options.now ?? (() => /* @__PURE__ */ new Date());
  const turnstileCheck = options.verifyTurnstile ?? verifyTurnstile;
  const cookieOptsFor = (request) => ({
    sessionCookieName,
    loggedInCookieName,
    maxAgeSeconds: sessionTtl,
    secure: resolveSecureCookies(request, options.secureCookies)
  });
  const hasEmailDelivery = (env) => Boolean(options.onSendAuthEmail) || hasResendConfig(env);
  function requireDb(env) {
    if (!env.DB) return jsonResponse({ error: "unavailable" }, 503);
    return env.DB;
  }
  async function guardMutation(request, env, routeKey) {
    if (!checkSameOriginCsrf(request)) {
      return jsonResponse({ error: "forbidden" }, 403);
    }
    const limited = await isRateLimited(
      env.AUTH_RATE_LIMIT,
      buildRateLimitKey(request, routeKey),
      { failClosed: rateLimitFailClosed }
    );
    if (limited) {
      return jsonResponse({ error: "rate-limit" }, 429, { "Retry-After": "60" });
    }
    return null;
  }
  async function handleJoin(request, env, ctx, routeKey = `${prefix}/join`) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, routeKey);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const hp = body.data["website_hp"];
    if (typeof hp === "string" && hp.length > 0) {
      return jsonResponse({ ok: true, status: "accepted" }, 200);
    }
    if (!hasEmailDelivery(env)) {
      return jsonResponse({ error: "unavailable" }, 503);
    }
    const siteKey = typeof env.TURNSTILE_SITE_KEY === "string" ? env.TURNSTILE_SITE_KEY.trim() : "";
    const secretKey = typeof env.TURNSTILE_SECRET_KEY === "string" ? env.TURNSTILE_SECRET_KEY.trim() : "";
    if (siteKey && !secretKey) {
      return jsonResponse({ error: "unavailable" }, 503);
    }
    if (secretKey) {
      const token = optionalString(body.data, "turnstile_token", 4096) ?? optionalString(body.data, "cf-turnstile-response", 4096) ?? "";
      const ip = request.headers.get("CF-Connecting-IP")?.trim() || null;
      const verified = await turnstileCheck(token, secretKey, ip);
      if (!verified) {
        return jsonResponse({ error: "verification" }, 403);
      }
    }
    if (body.data["consent_terms"] !== true || body.data["consent_privacy"] !== true) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const rawEmail = optionalString(body.data, "email", 254);
    if (!rawEmail) return jsonResponse({ error: "invalid" }, 400);
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) return jsonResponse({ error: "invalid" }, 400);
    const rawPassword = body.data["password"];
    let password;
    if (rawPassword !== void 0 && rawPassword !== null && rawPassword !== "") {
      if (!isValidPassword(rawPassword)) return jsonResponse({ error: "invalid" }, 400);
      if (!env.PASSWORD_PEPPER) return jsonResponse({ error: "unavailable" }, 503);
      password = rawPassword;
    }
    const rawQuests = body.data["completed_quests"];
    const completedQuests = Array.isArray(rawQuests) ? [
      ...new Set(
        rawQuests.filter((item) => typeof item === "string" && item.length <= 64)
      )
    ].slice(0, MAX_JOIN_QUESTS) : void 0;
    const result = await joinMember(
      db,
      {
        email,
        password,
        displayName: optionalString(body.data, "display_name", 120),
        company: optionalString(body.data, "company", 120),
        role: optionalString(body.data, "role", 80),
        region: optionalString(body.data, "region", 80),
        websiteUrl: optionalString(body.data, "website_url", 300),
        linkedinUrl: optionalString(body.data, "linkedin_url", 300),
        newsletterOptIn: body.data["newsletter_opt_in"] === true,
        consentTerms: true,
        consentPrivacy: true,
        consentVersion,
        sourceChannel: optionalString(body.data, "source_channel", 64),
        sourceDetail: optionalString(body.data, "source_detail", 120),
        completedQuests
      },
      {
        pepper: env.PASSWORD_PEPPER,
        now: getNow(),
        tokenTtlSeconds: tokenTtl,
        consentVersion
      }
    );
    if (result.created) {
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: result.tokenPurpose,
          email: result.email,
          memberId: result.memberId,
          displayName: result.displayName,
          token: result.token,
          expiresAt: result.tokenExpiresAt
        },
        ctx
      );
    }
    return jsonResponse({ ok: true, status: "accepted" }, 200);
  }
  async function handleLogin(request, env, ctx) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/login`);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const rawEmail = optionalString(body.data, "email", 254);
    if (!rawEmail) return jsonResponse({ error: "invalid" }, 400);
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) return jsonResponse({ error: "invalid" }, 400);
    const mode = body.data["mode"];
    const rawPassword = body.data["password"];
    if (mode !== void 0 && mode !== "password" && mode !== "magic") {
      return jsonResponse({ error: "invalid" }, 400);
    }
    if (rawPassword !== void 0 && typeof rawPassword !== "string") {
      return jsonResponse({ error: "invalid" }, 400);
    }
    if (typeof rawPassword === "string" && rawPassword.length > MAX_PASSWORD_LENGTH) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    if (mode === "password" && (!rawPassword || rawPassword.length === 0)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const useMagic = mode === "magic" || mode === void 0 && rawPassword === void 0;
    if (useMagic) {
      if (!hasEmailDelivery(env)) {
        return jsonResponse({ error: "unavailable" }, 503);
      }
      const issued = await requestMagicLink(db, email, {
        now: getNow(),
        tokenTtlSeconds: tokenTtl
      });
      if (issued.issued) {
        await dispatchEmail(
          options,
          env,
          request,
          {
            purpose: "magic_login",
            email: issued.email,
            memberId: issued.memberId,
            displayName: issued.displayName,
            token: issued.token,
            expiresAt: issued.expiresAt
          },
          ctx
        );
      }
      return jsonResponse(
        { ok: true, mode: "magic", message: "If an account exists, a sign-in link has been sent." },
        202
      );
    }
    if (!env.PASSWORD_PEPPER) {
      return jsonResponse({ error: "unavailable" }, 503);
    }
    const auth = await authenticateWithPassword(db, email, rawPassword, env.PASSWORD_PEPPER, {
      now: getNow(),
      sessionTtlSeconds: sessionTtl
    });
    if (!auth.ok) {
      return jsonResponse({ error: auth.code }, 401);
    }
    return jsonWithCookies(
      { ok: true, mode: "password", member: auth.member },
      200,
      buildSessionCookieHeaders(auth.sessionToken, cookieOptsFor(request))
    );
  }
  async function handleVerify(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/verify`);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const token = body.data["token"];
    if (typeof token !== "string" || token.length < 16 || token.length > 256) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const rawPurpose = body.data["purpose"];
    let purpose;
    if (rawPurpose !== void 0) {
      if (rawPurpose !== "verify_email" && rawPurpose !== "magic_login") {
        return jsonResponse({ error: "invalid" }, 400);
      }
      purpose = rawPurpose;
    }
    const result = await verifyAuthTokenAndCreateSession(db, token, {
      purpose,
      now: getNow(),
      sessionTtlSeconds: sessionTtl
    });
    if (!result.ok) {
      return jsonResponse({ error: result.code }, 400);
    }
    return jsonWithCookies(
      { ok: true, purpose: result.purpose, member: result.member },
      200,
      buildSessionCookieHeaders(result.sessionToken, cookieOptsFor(request))
    );
  }
  async function handleLogout(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/logout`);
    if (blocked) return blocked;
    const rawToken = readCookie(request, sessionCookieName);
    if (rawToken && rawToken.length >= 16 && rawToken.length <= 256) {
      const tokenHash = await sha256Hex(rawToken);
      await revokeMemberSession(db, tokenHash);
    }
    return jsonWithCookies({ ok: true }, 200, buildClearSessionCookieHeaders(cookieOptsFor(request)));
  }
  async function handleMe(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, {
      now: getNow(),
      cookieName: sessionCookieName
    });
    if (!member) {
      return jsonResponse({ error: "unauthorized" }, 401);
    }
    return jsonResponse({ member: toSafeMember(member) }, 200);
  }
  async function handleReset(request, env, ctx) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/reset`);
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    if (body.data["token"] !== void 0) {
      if (!env.PASSWORD_PEPPER) return jsonResponse({ error: "unavailable" }, 503);
      const token = body.data["token"];
      const password = body.data["password"];
      if (typeof token !== "string" || token.length < 16 || token.length > 256 || typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
        return jsonResponse({ error: "invalid" }, 400);
      }
      const result = await confirmPasswordReset(db, token, password, env.PASSWORD_PEPPER, {
        now: getNow()
      });
      if (!result.ok) {
        return jsonResponse({ error: result.code }, 400);
      }
      return jsonWithCookies(
        { ok: true, reset: true, sessions_revoked: result.sessionsRevoked },
        200,
        buildClearSessionCookieHeaders(cookieOptsFor(request))
      );
    }
    const rawEmail = optionalString(body.data, "email", 254);
    if (!rawEmail) return jsonResponse({ error: "invalid" }, 400);
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) return jsonResponse({ error: "invalid" }, 400);
    if (!hasEmailDelivery(env)) {
      return jsonResponse({ error: "unavailable" }, 503);
    }
    const issued = await requestPasswordReset(db, email, {
      now: getNow(),
      tokenTtlSeconds: tokenTtl
    });
    if (issued.issued) {
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: "password_reset",
          email: issued.email,
          memberId: issued.memberId,
          displayName: issued.displayName,
          token: issued.token,
          expiresAt: issued.expiresAt
        },
        ctx
      );
    }
    return jsonResponse(
      { ok: true, message: "If an account exists, a password reset link has been sent." },
      202
    );
  }
  async function handleAccountSettings(request, env, ctx) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: "unauthorized" }, 401);
    const readVisibility = async () => {
      const row = await db.prepare("SELECT profile_visibility FROM member_preferences WHERE member_id = ?").bind(member.id).first();
      return row?.profile_visibility === "community" ? "community" : "private";
    };
    if (request.method === "GET") {
      const [visibility, oauthIdentities] = await Promise.all([
        readVisibility(),
        listMemberOAuthIdentities(db, member.id)
      ]);
      return jsonResponse(
        {
          settings: formatSettings(
            member.email,
            member.display_name,
            visibility,
            member.password_hash !== null,
            member.email_verified_at,
            member.resend_sync_status,
            member.created_at,
            member.last_login_at
          ),
          oauth_identities: oauthIdentities
        },
        200
      );
    }
    if (request.method !== "PATCH") return methodNotAllowed("GET, PATCH");
    const blocked = await guardMutation(request, env, "/api/account/settings");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const visibilityRaw = body.data["profile_visibility"];
    let nextVisibility;
    if (visibilityRaw !== void 0) {
      if (visibilityRaw !== "private" && visibilityRaw !== "community") {
        return jsonResponse({ error: "invalid" }, 400);
      }
      nextVisibility = visibilityRaw;
    }
    const displayNameRes = optionalNullableString(body.data, "display_name", 120);
    if (!displayNameRes.ok) return jsonResponse({ error: "invalid" }, 400);
    const newPassword = body.data["new_password"];
    const currentPassword = body.data["current_password"];
    const resendVerification = body.data["resend_verification"] === true;
    if (nextVisibility === void 0 && displayNameRes.value === void 0 && newPassword === void 0 && !resendVerification) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const now = getNow();
    const nowIso = now.toISOString();
    let updatedDisplayName = member.display_name;
    let hasPassword = member.password_hash !== null;
    let verificationSent = false;
    if (newPassword !== void 0) {
      if (!isValidPassword(newPassword)) return jsonResponse({ error: "invalid" }, 400);
      if (!env.PASSWORD_PEPPER) return jsonResponse({ error: "unavailable" }, 503);
      if (member.password_hash !== null) {
        if (typeof currentPassword !== "string" || currentPassword.length === 0) {
          return jsonResponse({ error: "invalid_credentials" }, 401);
        }
        const ok = await verifyPassword(currentPassword, member.password_hash, env.PASSWORD_PEPPER);
        if (!ok) {
          return jsonResponse({ error: "invalid_credentials" }, 401);
        }
      } else {
        await verifyPassword(newPassword, DUMMY_PASSWORD_HASH, env.PASSWORD_PEPPER);
      }
      const nextHash = await hashPassword(newPassword, env.PASSWORD_PEPPER);
      await db.batch([
        db.prepare("UPDATE community_members SET password_hash = ?, updated_at = ? WHERE id = ?").bind(nextHash, nowIso, member.id),
        db.prepare("DELETE FROM member_sessions WHERE member_id = ? AND token_hash != ?").bind(member.id, member.token_hash),
        db.prepare("DELETE FROM member_auth_tokens WHERE member_id = ? AND consumed_at IS NULL").bind(member.id)
      ]);
      hasPassword = true;
    }
    if (displayNameRes.value !== void 0) {
      updatedDisplayName = displayNameRes.value ? singleLine(displayNameRes.value).slice(0, 120) || null : null;
      await db.prepare("UPDATE community_members SET display_name = ?, updated_at = ? WHERE id = ?").bind(updatedDisplayName, nowIso, member.id).run();
    }
    let finalVisibility = await readVisibility();
    if (nextVisibility !== void 0) {
      const updatedPrefs = await updateMemberPreferences(
        db,
        member.id,
        member.email,
        { profile_visibility: nextVisibility },
        now
      );
      finalVisibility = updatedPrefs.profile_visibility;
    }
    if (resendVerification && member.email_verified_at === null) {
      if (!hasEmailDelivery(env)) {
        return jsonResponse({ error: "unavailable" }, 503);
      }
      const created = await createAuthToken(db, member.id, "verify_email", tokenTtl, now);
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: "verify_email",
          email: member.email,
          memberId: member.id,
          displayName: updatedDisplayName,
          token: created.token,
          expiresAt: created.expiresAt
        },
        ctx
      );
      verificationSent = true;
    }
    return jsonResponse(
      {
        ok: true,
        ...verificationSent ? { verification_sent: true } : {},
        settings: formatSettings(
          member.email,
          updatedDisplayName,
          finalVisibility,
          hasPassword,
          member.email_verified_at,
          member.resend_sync_status,
          member.created_at,
          member.last_login_at
        )
      },
      200
    );
  }
  async function handleAccountProfile(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: "unauthorized" }, 401);
    if (request.method === "GET") {
      return jsonResponse({ profile: toSafeMember(member) }, 200);
    }
    if (request.method !== "PATCH") return methodNotAllowed("GET, PATCH");
    const blocked = await guardMutation(request, env, "/api/account/profile");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const fields = {
      display_name: optionalNullableString(body.data, "display_name", 120),
      company: optionalNullableString(body.data, "company", 120),
      role: optionalNullableString(body.data, "role", 80),
      region: optionalNullableString(body.data, "region", 80),
      bio: optionalNullableString(body.data, "bio", 500),
      website_url: optionalNullableString(body.data, "website_url", 300),
      linkedin_url: optionalNullableString(body.data, "linkedin_url", 300)
    };
    if (Object.values(fields).some((f) => !f.ok)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const result = await updateMemberProfile(
      db,
      member,
      {
        display_name: fields.display_name.ok ? fields.display_name.value : void 0,
        company: fields.company.ok ? fields.company.value : void 0,
        role: fields.role.ok ? fields.role.value : void 0,
        region: fields.region.ok ? fields.region.value : void 0,
        bio: fields.bio.ok ? fields.bio.value : void 0,
        website_url: fields.website_url.ok ? fields.website_url.value : void 0,
        linkedin_url: fields.linkedin_url.ok ? fields.linkedin_url.value : void 0
      },
      getNow()
    );
    if (!result.ok) return jsonResponse({ error: "invalid" }, 400);
    return jsonResponse({ ok: true, profile: result.profile }, 200);
  }
  async function handleAccountPreferences(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: "unauthorized" }, 401);
    if (request.method === "GET") {
      const preferences2 = await getMemberPreferences(db, member.id, member.email, getNow());
      return jsonResponse({ preferences: preferences2 }, 200);
    }
    if (request.method !== "PATCH") return methodNotAllowed("GET, PATCH");
    const blocked = await guardMutation(request, env, "/api/account/preferences");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const newsletterRaw = body.data["newsletter_opt_in"];
    const productRaw = body.data["product_updates_opt_in"];
    const eventsRaw = body.data["events_opt_in"];
    const visibilityRaw = body.data["profile_visibility"];
    if (newsletterRaw !== void 0 && typeof newsletterRaw !== "boolean" || productRaw !== void 0 && typeof productRaw !== "boolean" || eventsRaw !== void 0 && typeof eventsRaw !== "boolean" || visibilityRaw !== void 0 && visibilityRaw !== "private" && visibilityRaw !== "community") {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const preferences = await updateMemberPreferences(
      db,
      member.id,
      member.email,
      {
        newsletter_opt_in: newsletterRaw,
        product_updates_opt_in: productRaw,
        events_opt_in: eventsRaw,
        profile_visibility: visibilityRaw
      },
      getNow()
    );
    return jsonResponse({ ok: true, preferences }, 200);
  }
  async function handleAccountQuests(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: "unauthorized" }, 401);
    if (request.method !== "GET") return methodNotAllowed("GET");
    const quests = await listMemberQuests(db, member.id);
    return jsonResponse({ quests }, 200);
  }
  async function handleAccountSessions(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: "unauthorized" }, 401);
    if (request.method === "GET") {
      const sessions = await listMemberSessions(db, member.id, member.token_hash, getNow());
      return jsonResponse({ sessions }, 200);
    }
    if (request.method !== "POST") return methodNotAllowed("GET, POST");
    const blocked = await guardMutation(request, env, "/api/account/sessions");
    if (blocked) return blocked;
    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const action = body.data["action"];
    if (action === "revoke_others") {
      const revokedCount = await revokeOtherMemberSessions(db, member.id, member.token_hash);
      return jsonResponse({ ok: true, revoked_count: revokedCount }, 200);
    }
    if (action === "revoke") {
      const sessionId = body.data["session_id"];
      if (typeof sessionId !== "string" || !SESSION_UI_ID_PATTERN.test(sessionId)) {
        return jsonResponse({ error: "invalid" }, 400);
      }
      const res = await revokeMemberSessionByDerivedId(
        db,
        member.id,
        sessionId,
        member.token_hash,
        getNow()
      );
      if (!res.found) return jsonResponse({ error: "not_found" }, 404);
      if (res.signedOut) {
        return jsonWithCookies(
          { ok: true, revoked: true, signed_out: true },
          200,
          buildClearSessionCookieHeaders(cookieOptsFor(request))
        );
      }
      return jsonResponse({ ok: true, revoked: true, signed_out: false }, 200);
    }
    return jsonResponse({ error: "invalid" }, 400);
  }
  async function handleAccountExport(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: "unauthorized" }, 401);
    if (request.method !== "GET") return methodNotAllowed("GET");
    const payload = await exportMemberData(db, member, getNow());
    return jsonResponse(payload, 200, {
      "Content-Disposition": 'attachment; filename="account-export.json"'
    });
  }
  async function handleAccountDelete(request, env) {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, "/api/account/delete");
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: "unauthorized" }, 401);
    const body = await readJsonBodyCapped(request, maxJsonBytes, { allowEmpty: true });
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: "invalid" }, 400);
    }
    if (body.data["suppress_email"] !== void 0 && typeof body.data["suppress_email"] !== "boolean") {
      return jsonResponse({ error: "invalid" }, 400);
    }
    const suppressRequested = body.data["suppress_email"];
    await deleteMemberPreservingSuppression(db, member.id, {
      suppressRequested,
      reason: "account_deleted",
      now: getNow()
    });
    return jsonWithCookies(
      { ok: true, deleted: true },
      200,
      buildClearSessionCookieHeaders(cookieOptsFor(request))
    );
  }
  async function handleRequest(request, env, ctx) {
    const pathname = new URL(request.url).pathname;
    if (!isAuthPath(pathname)) return null;
    if (pathname === "/api/auth/join" || pathname === "/api/community/join") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleJoin(request, env, ctx, pathname);
    }
    if (pathname === "/api/auth/login") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleLogin(request, env, ctx);
    }
    if (pathname === "/api/auth/verify") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleVerify(request, env);
    }
    if (pathname === "/api/auth/logout") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleLogout(request, env);
    }
    if (pathname === "/api/auth/me") {
      if (request.method !== "GET") return methodNotAllowed("GET");
      return await handleMe(request, env);
    }
    if (pathname === "/api/auth/reset") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleReset(request, env, ctx);
    }
    if (pathname === "/api/account/settings") {
      return await handleAccountSettings(request, env, ctx);
    }
    if (pathname === "/api/account/profile") {
      return await handleAccountProfile(request, env);
    }
    if (pathname === "/api/account/preferences") {
      return await handleAccountPreferences(request, env);
    }
    if (pathname === "/api/account/quests") {
      return await handleAccountQuests(request, env);
    }
    if (pathname === "/api/account/sessions") {
      return await handleAccountSessions(request, env);
    }
    if (pathname === "/api/account/export") {
      return await handleAccountExport(request, env);
    }
    if (pathname === "/api/account/delete") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return await handleAccountDelete(request, env);
    }
    return jsonResponse({ error: "not_found" }, 404);
  }
  return {
    handleJoin,
    handleLogin,
    handleVerify,
    handleLogout,
    handleMe,
    handleReset,
    handleAccountSettings,
    handleAccountProfile,
    handleAccountPreferences,
    handleAccountQuests,
    handleAccountSessions,
    handleAccountExport,
    handleAccountDelete,
    handleRequest
  };
}
function createStarterAuthWorker(harbor, site, createMcpWorkerFn, authOptions = {}) {
  const siteMeta = isPlainObject(site) ? site : {};
  const defaultOrigin = typeof siteMeta["workersUrl"] === "string" && siteMeta["workersUrl"].startsWith("https://") ? siteMeta["workersUrl"] : void 0;
  const defaultSiteName = typeof siteMeta["siteName"] === "string" && siteMeta["siteName"].trim().length > 0 ? siteMeta["siteName"].trim() : void 0;
  const mcpWorker = createMcpWorkerFn(harbor, site);
  const auth = createAuthHandlers({
    siteOrigin: defaultOrigin,
    siteName: defaultSiteName,
    ...authOptions
  });
  return {
    async fetch(request, env = {}, ctx) {
      const authResponse = await auth.handleRequest(request, env, ctx);
      if (authResponse) return authResponse;
      return await mcpWorker.fetch(request, env, ctx);
    }
  };
}
export {
  AUTH_TOKEN_TTL_SECONDS,
  DEFAULT_CONSENT_VERSION,
  DUMMY_PASSWORD_HASH,
  HOST_ONLY_COOKIES,
  MAX_AUTH_JSON_BYTES,
  MAX_JOIN_QUESTS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  PASSWORD_HASH_ALG,
  PASSWORD_HASH_VERSION,
  PBKDF2_HASH_BITS,
  PBKDF2_HASH_BYTES,
  PBKDF2_ITERATIONS,
  PBKDF2_SALT_BYTES,
  SESSION_TTL_SECONDS,
  authenticateWithPassword,
  base64UrlToBytes,
  buildClearSessionCookieHeaders,
  buildRateLimitKey,
  buildSessionCookieHeaders,
  bytesToBase64Url,
  checkSameOriginCsrf,
  confirmPasswordReset,
  constantTimeEqual,
  createAuthHandlers,
  createAuthToken,
  createMemberSession,
  createMemoryRateLimiter,
  createStarterAuthWorker,
  deleteMemberPreservingSuppression,
  deriveSessionId,
  exportMemberData,
  generateOpaqueToken,
  getMemberPreferences,
  getMemberProfile,
  hashEmailForSuppression,
  hashPassword,
  isEmailSuppressed,
  isRateLimited,
  isSafeHttpUrl,
  isValidEmail,
  isValidPassword,
  joinMember,
  jsonResponse,
  jsonWithCookies,
  listMemberOAuthIdentities,
  listMemberQuests,
  listMemberSessions,
  normalizeEmail,
  readBodyCapped,
  readCookie,
  readJsonBodyCapped,
  readSessionMember,
  recordEmailSuppression,
  requestMagicLink,
  requestPasswordReset,
  revokeAllMemberSessions,
  revokeMemberSession,
  revokeMemberSessionByDerivedId,
  revokeOtherMemberSessions,
  sendAuthEmailViaResend,
  sha256Hex,
  singleLine,
  toSafeMember,
  updateMemberPreferences,
  updateMemberProfile,
  verifyAuthTokenAndCreateSession,
  verifyPassword,
  verifyTurnstile
};
