/**
 * Core Cloudflare D1 authentication store for opt-in Webseidon starters.
 *
 * Strictly scoped to the 8 compatible core tables:
 * `community_members`, `member_sessions`, `member_auth_tokens`,
 * `member_preferences`, `member_sources`, `email_suppressions`,
 * `member_quests`, and `member_oauth_identities`.
 *
 * Never reads or joins isolated tenant tables (for example `founders_waitlist`).
 */

import { DUMMY_PASSWORD_HASH, hashPassword, isValidPassword, verifyPassword } from './password.ts';
import {
  AUTH_TOKEN_TTL_SECONDS,
  DEFAULT_CONSENT_VERSION,
  generateOpaqueToken,
  HOST_ONLY_COOKIES,
  isSafeHttpUrl,
  isValidEmail,
  normalizeEmail,
  readCookie,
  SESSION_TTL_SECONDS,
  sha256Hex,
  singleLine,
} from './security.ts';
import type {
  AuthTokenPurpose,
  D1LikeDatabase,
  JoinMemberInput,
  JoinMemberResult,
  LinkedOAuthIdentity,
  MemberPreferencesPayload,
  MemberQuestRow,
  MemberRow,
  MemberSessionSummary,
  ProfileVisibility,
  SafeMember,
  SessionMember,
} from './types.ts';

const SOURCE_CHANNEL_PATTERN = /[^a-z0-9_-]/gi;
const QUEST_ID_PATTERN = /^[a-z0-9_-]{1,64}$/;
export const MAX_JOIN_QUESTS = 32;

export function toSafeMember(row: MemberRow): SafeMember {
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
    last_login_at: row.last_login_at,
  };
}

export async function hashEmailForSuppression(email: string): Promise<string> {
  return await sha256Hex(normalizeEmail(email));
}

export async function isEmailSuppressed(db: D1LikeDatabase, email: string): Promise<boolean> {
  const hash = await hashEmailForSuppression(email);
  const row = await db
    .prepare('SELECT 1 AS hit FROM email_suppressions WHERE email_sha256 = ?')
    .bind(hash)
    .first<{ hit: number }>();
  return row !== null;
}

export async function recordEmailSuppression(
  db: D1LikeDatabase,
  email: string,
  reason: string,
  now: Date = new Date(),
): Promise<boolean> {
  const hash = await hashEmailForSuppression(email);
  const safeReason = singleLine(reason).slice(0, 64) || 'opt_out';
  const res = await db
    .prepare('INSERT OR IGNORE INTO email_suppressions (email_sha256, reason, created_at) VALUES (?, ?, ?)')
    .bind(hash, safeReason, now.toISOString())
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function deriveSessionId(tokenHash: string): Promise<string> {
  return (await sha256Hex(`session-ui:${tokenHash}`)).slice(0, 16);
}

export async function createMemberSession(
  db: D1LikeDatabase,
  memberId: string,
  now: Date = new Date(),
  ttlSeconds: number = SESSION_TTL_SECONDS,
): Promise<{ token: string; tokenHash: string; expiresAt: string }> {
  const token = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(token);
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
  await db
    .prepare(
      'INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(tokenHash, memberId, nowIso, expiresAt, nowIso)
    .run();
  return { token, tokenHash, expiresAt };
}

export async function readSessionMember(
  db: D1LikeDatabase,
  request: Request,
  options?: { now?: Date | undefined; cookieName?: string | undefined },
): Promise<SessionMember | null> {
  const cookieName = options?.cookieName ?? HOST_ONLY_COOKIES.session;
  const rawToken = readCookie(request, cookieName);
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) return null;
  const tokenHash = await sha256Hex(rawToken);
  const nowIso = (options?.now ?? new Date()).toISOString();
  const row = await db
    .prepare(
      `SELECT m.*, s.token_hash AS token_hash, s.expires_at AS session_expires_at
       FROM member_sessions s
       INNER JOIN community_members m ON m.id = s.member_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .bind(tokenHash, nowIso)
    .first<SessionMember>();
  return row ?? null;
}

export async function revokeMemberSession(db: D1LikeDatabase, tokenHash: string): Promise<number> {
  const res = await db
    .prepare('DELETE FROM member_sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .run();
  return res.meta.changes ?? 0;
}

export async function revokeAllMemberSessions(db: D1LikeDatabase, memberId: string): Promise<number> {
  const res = await db
    .prepare('DELETE FROM member_sessions WHERE member_id = ?')
    .bind(memberId)
    .run();
  return res.meta.changes ?? 0;
}

export async function revokeOtherMemberSessions(
  db: D1LikeDatabase,
  memberId: string,
  keepTokenHash: string,
): Promise<number> {
  const res = await db
    .prepare('DELETE FROM member_sessions WHERE member_id = ? AND token_hash != ?')
    .bind(memberId, keepTokenHash)
    .run();
  return res.meta.changes ?? 0;
}

export async function listMemberSessions(
  db: D1LikeDatabase,
  memberId: string,
  currentTokenHash: string,
  now: Date = new Date(),
): Promise<MemberSessionSummary[]> {
  const rows = await db
    .prepare(
      `SELECT token_hash, created_at, expires_at, last_seen_at
       FROM member_sessions
       WHERE member_id = ? AND expires_at > ?
       ORDER BY last_seen_at DESC`,
    )
    .bind(memberId, now.toISOString())
    .all<{ token_hash: string; created_at: string; expires_at: string; last_seen_at: string }>();

  return await Promise.all(
    (rows.results ?? []).map(async (row) => ({
      session_id: await deriveSessionId(row.token_hash),
      is_current: row.token_hash === currentTokenHash,
      created_at: row.created_at,
      expires_at: row.expires_at,
      last_seen_at: row.last_seen_at,
    })),
  );
}

export async function revokeMemberSessionByDerivedId(
  db: D1LikeDatabase,
  memberId: string,
  derivedId: string,
  currentTokenHash: string,
  now: Date = new Date(),
): Promise<{ found: boolean; signedOut: boolean }> {
  const rows = await db
    .prepare('SELECT token_hash FROM member_sessions WHERE member_id = ? AND expires_at > ?')
    .bind(memberId, now.toISOString())
    .all<{ token_hash: string }>();

  let matchedHash: string | null = null;
  for (const row of rows.results ?? []) {
    if ((await deriveSessionId(row.token_hash)) === derivedId) {
      matchedHash = row.token_hash;
      break;
    }
  }
  if (!matchedHash) return { found: false, signedOut: false };
  await revokeMemberSession(db, matchedHash);
  return { found: true, signedOut: matchedHash === currentTokenHash };
}

export async function createAuthToken(
  db: D1LikeDatabase,
  memberId: string,
  purpose: AuthTokenPurpose,
  ttlSeconds: number = AUTH_TOKEN_TTL_SECONDS,
  now: Date = new Date(),
): Promise<{ token: string; tokenHash: string; expiresAt: string }> {
  const token = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(token);
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
  await db
    .prepare(
      'INSERT INTO member_auth_tokens (token_hash, member_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(tokenHash, memberId, purpose, expiresAt, nowIso)
    .run();
  return { token, tokenHash, expiresAt };
}

function sanitizeOptionalText(value: string | null | undefined, maxLen: number): string | null {
  if (!value) return null;
  const cleaned = singleLine(value).slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function sanitizeOptionalUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = singleLine(value);
  return isSafeHttpUrl(cleaned) ? cleaned : null;
}

export async function joinMember(
  db: D1LikeDatabase,
  input: JoinMemberInput,
  options?: {
    pepper?: string | undefined;
    now?: Date | undefined;
    tokenTtlSeconds?: number | undefined;
    consentVersion?: string | undefined;
  },
): Promise<JoinMemberResult> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) {
    throw new Error('Invalid email address');
  }

  const hasPassword = typeof input.password === 'string' && input.password.length > 0;
  if (hasPassword) {
    if (!isValidPassword(input.password)) {
      throw new Error('Password length out of allowed range');
    }
    if (!options?.pepper) {
      throw new Error('PASSWORD_PEPPER is required when joining with a password');
    }
  }

  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();

  const existing = await db
    .prepare('SELECT id, email_verified_at, display_name FROM community_members WHERE email = ?')
    .bind(email)
    .first<{ id: string; email_verified_at: string | null; display_name: string | null }>();
  if (existing) {
    if (hasPassword && options?.pepper) {
      await verifyPassword(input.password as string, DUMMY_PASSWORD_HASH, options.pepper);
    }
    if (existing.email_verified_at === null) {
      const retryToken = generateOpaqueToken(32);
      const retryTokenHash = await sha256Hex(retryToken);
      const ttlSeconds = options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS;
      const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
      await db.batch([
        db
          .prepare(
            "DELETE FROM member_auth_tokens WHERE member_id = ? AND purpose = 'verify_email' AND consumed_at IS NULL",
          )
          .bind(existing.id),
        db
          .prepare(
            'INSERT INTO member_auth_tokens (token_hash, member_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
          )
          .bind(retryTokenHash, existing.id, 'verify_email', expiresAt, nowIso),
      ]);
      return {
        created: false,
        neutral: true,
        retryVerification: {
          memberId: existing.id,
          email,
          displayName: existing.display_name,
          token: retryToken,
          expiresAt,
        },
      };
    }
    return { created: false, neutral: true };
  }

  let passwordHash: string | null = null;
  if (hasPassword && options?.pepper) {
    passwordHash = await hashPassword(input.password as string, options.pepper);
  }

  const suppressed = await isEmailSuppressed(db, email);
  const newsletterOptIn = input.newsletterOptIn === true && !suppressed;
  const syncStatus = suppressed ? 'suppressed' : 'pending';

  const displayName = sanitizeOptionalText(input.displayName, 120);
  const company = sanitizeOptionalText(input.company, 120);
  const role = sanitizeOptionalText(input.role, 80);
  const region = sanitizeOptionalText(input.region, 80);
  const websiteUrl = sanitizeOptionalUrl(input.websiteUrl);
  const linkedinUrl = sanitizeOptionalUrl(input.linkedinUrl);

  const consentTermsAt = input.consentTerms === true ? nowIso : null;
  const consentPrivacyAt = input.consentPrivacy === true ? nowIso : null;
  const consentVersion =
    consentTermsAt || consentPrivacyAt
      ? (input.consentVersion ?? DEFAULT_CONSENT_VERSION)
      : null;

  const sourceChannel = input.sourceChannel
    ? singleLine(input.sourceChannel)
        .replace(SOURCE_CHANNEL_PATTERN, '_')
        .toLowerCase()
        .slice(0, 64) || 'site_join'
    : 'site_join';
  const sourceDetail = sanitizeOptionalText(input.sourceDetail, 120);

  const memberId = crypto.randomUUID();
  const questIds = [
    ...new Set((input.completedQuests ?? []).filter((q) => QUEST_ID_PATTERN.test(q))),
  ].slice(0, MAX_JOIN_QUESTS);

  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO community_members
             (id, email, password_hash, display_name, company, role, region, website_url, linkedin_url,
              consent_terms_at, consent_privacy_at, consent_version, resend_sync_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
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
          nowIso,
        ),
      db
        .prepare(
          `INSERT INTO member_preferences
             (member_id, newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, updated_at)
           VALUES (?, ?, 0, 0, 'private', ?)`,
        )
        .bind(memberId, newsletterOptIn ? 1 : 0, nowIso),
      db
        .prepare(
          `INSERT OR IGNORE INTO member_sources (member_id, source_channel, source_detail, recorded_at)
           VALUES (?, ?, ?, ?)`,
        )
        .bind(memberId, sourceChannel, sourceDetail, nowIso),
      ...questIds.map((questId) =>
        db
          .prepare('INSERT OR IGNORE INTO member_quests (member_id, quest_id, completed_at) VALUES (?, ?, ?)')
          .bind(memberId, questId, nowIso),
      ),
    ]);
  } catch (err) {
    if (/UNIQUE constraint/i.test(err instanceof Error ? err.message : String(err))) {
      return { created: false, neutral: true };
    }
    throw err;
  }

  const tokenPurpose: 'verify_email' | 'magic_login' = hasPassword ? 'verify_email' : 'magic_login';
  const createdToken = await createAuthToken(
    db,
    memberId,
    tokenPurpose,
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS,
    now,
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
    tokenExpiresAt: createdToken.expiresAt,
  };
}

export async function requestMagicLink(
  db: D1LikeDatabase,
  email: string,
  options?: { now?: Date | undefined; tokenTtlSeconds?: number | undefined },
): Promise<
  | { issued: true; memberId: string; email: string; displayName: string | null; token: string; expiresAt: string }
  | { issued: false }
> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return { issued: false };

  const member = await db
    .prepare('SELECT id, display_name FROM community_members WHERE email = ?')
    .bind(normalized)
    .first<{ id: string; display_name: string | null }>();
  if (!member) return { issued: false };

  const created = await createAuthToken(
    db,
    member.id,
    'magic_login',
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS,
    options?.now ?? new Date(),
  );
  return {
    issued: true,
    memberId: member.id,
    email: normalized,
    displayName: member.display_name,
    token: created.token,
    expiresAt: created.expiresAt,
  };
}

function isMissingTableError(err: unknown): boolean {
  return err instanceof Error && /no such table/i.test(err.message);
}

export async function hasConfirmedTotp(db: D1LikeDatabase, memberId: string): Promise<boolean> {
  try {
    const row = await db
      .prepare('SELECT 1 AS hit FROM member_totp_factors WHERE member_id = ? AND verified_at IS NOT NULL')
      .bind(memberId)
      .first<{ hit: number }>();
    return row !== null;
  } catch (err) {
    if (isMissingTableError(err)) return false;
    throw err;
  }
}

export async function authenticateWithPassword(
  db: D1LikeDatabase,
  email: string,
  password: string,
  pepper: string,
  options?: { now?: Date | undefined; sessionTtlSeconds?: number | undefined },
): Promise<
  | { ok: true; mfaRequired: false; member: SafeMember; sessionToken: string; sessionExpiresAt: string }
  | { ok: true; mfaRequired: true; memberId: string; passwordHash: string }
  | { ok: false; code: 'invalid_credentials' }
> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized) || !pepper || typeof password !== 'string' || password.length === 0) {
    return { ok: false, code: 'invalid_credentials' };
  }

  const member = await db
    .prepare('SELECT * FROM community_members WHERE email = ?')
    .bind(normalized)
    .first<MemberRow>();
  if (!member || !member.password_hash || member.email_verified_at === null) {
    await verifyPassword(password, DUMMY_PASSWORD_HASH, pepper);
    return { ok: false, code: 'invalid_credentials' };
  }

  const valid = await verifyPassword(password, member.password_hash, pepper);
  if (!valid) {
    return { ok: false, code: 'invalid_credentials' };
  }

  const totpEnabled = await hasConfirmedTotp(db, member.id);
  if (totpEnabled) {
    return { ok: true, mfaRequired: true, memberId: member.id, passwordHash: member.password_hash };
  }

  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const sessionToken = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(sessionToken);
  const sessionExpiresAt = new Date(
    now.getTime() + (options?.sessionTtlSeconds ?? SESSION_TTL_SECONDS) * 1000,
  ).toISOString();

  let insertChanges = 0;
  try {
    const insert = await db
      .prepare(
        `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
         SELECT ?, id, ?, ?, ? FROM community_members
         WHERE id = ? AND password_hash = ? AND email_verified_at IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM member_totp_factors
             WHERE member_id = community_members.id AND verified_at IS NOT NULL
           )`,
      )
      .bind(tokenHash, nowIso, sessionExpiresAt, nowIso, member.id, member.password_hash)
      .run();
    insertChanges = insert.meta.changes ?? 0;
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
    const fallbackInsert = await db
      .prepare(
        `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
         SELECT ?, id, ?, ?, ? FROM community_members
         WHERE id = ? AND password_hash = ? AND email_verified_at IS NOT NULL`,
      )
      .bind(tokenHash, nowIso, sessionExpiresAt, nowIso, member.id, member.password_hash)
      .run();
    insertChanges = fallbackInsert.meta.changes ?? 0;
  }
  if (insertChanges === 0) {
    if (await hasConfirmedTotp(db, member.id)) {
      return { ok: true, mfaRequired: true, memberId: member.id, passwordHash: member.password_hash };
    }
    return { ok: false, code: 'invalid_credentials' };
  }

  await db
    .prepare('UPDATE community_members SET last_login_at = ?, updated_at = ? WHERE id = ?')
    .bind(nowIso, nowIso, member.id)
    .run();

  return {
    ok: true,
    mfaRequired: false,
    member: toSafeMember({ ...member, last_login_at: nowIso, updated_at: nowIso }),
    sessionToken,
    sessionExpiresAt,
  };
}

export async function verifyAuthTokenAndCreateSession(
  db: D1LikeDatabase,
  rawToken: string,
  options?: {
    purpose?: 'verify_email' | 'magic_login' | undefined;
    now?: Date | undefined;
    sessionTtlSeconds?: number | undefined;
  },
): Promise<
  | {
      ok: true;
      purpose: 'verify_email' | 'magic_login';
      member: SafeMember;
      sessionToken: string;
      sessionExpiresAt: string;
    }
  | { ok: false; code: 'invalid_token' }
> {
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
    return { ok: false, code: 'invalid_token' };
  }
  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const tokenHash = await sha256Hex(rawToken);
  const sessionToken = generateOpaqueToken(32);
  const sessionTokenHash = await sha256Hex(sessionToken);
  const sessionExpiresAt = new Date(
    now.getTime() + (options?.sessionTtlSeconds ?? SESSION_TTL_SECONDS) * 1000,
  ).toISOString();
  const [p1, p2]: readonly ['verify_email' | 'magic_login', 'verify_email' | 'magic_login'] =
    options?.purpose ? [options.purpose, options.purpose] : ['verify_email', 'magic_login'];

  const results = await db.batch([
    db
      .prepare(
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
         )`,
      )
      .bind(tokenHash, p1, p2, nowIso),
    db
      .prepare(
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
           )`,
      )
      .bind(tokenHash, p1, p2, nowIso),
    db
      .prepare(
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
           )`,
      )
      .bind(tokenHash, tokenHash, p1, p2, nowIso),
    db
      .prepare(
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
         RETURNING *`,
      )
      .bind(tokenHash, p1, p2, nowIso, nowIso, nowIso, nowIso, tokenHash, p1, p2, nowIso),
    db
      .prepare(
        `INSERT INTO member_sessions (token_hash, member_id, created_at, expires_at, last_seen_at)
         SELECT ?, t.member_id, ?, ?, ?
         FROM member_auth_tokens t
         INNER JOIN community_members m ON m.id = t.member_id
         WHERE t.token_hash = ?
           AND t.purpose IN (?, ?)
           AND t.consumed_at IS NULL
           AND t.expires_at > ?`,
      )
      .bind(sessionTokenHash, nowIso, sessionExpiresAt, nowIso, tokenHash, p1, p2, nowIso),
    db
      .prepare(
        `UPDATE member_auth_tokens
         SET consumed_at = ?
         WHERE token_hash = ?
           AND purpose IN (?, ?)
           AND consumed_at IS NULL
           AND expires_at > ?
         RETURNING member_id, purpose`,
      )
      .bind(nowIso, tokenHash, p1, p2, nowIso),
  ]);

  const member = (results[3]?.results?.[0] as MemberRow | undefined) ?? null;
  const sessionInserted = (results[4]?.meta.changes ?? 0) > 0;
  const consumedRow =
    (results[5]?.results?.[0] as { member_id: string; purpose: 'verify_email' | 'magic_login' } | undefined) ??
    null;
  if (!member || !sessionInserted || !consumedRow) {
    return { ok: false, code: 'invalid_token' };
  }

  return {
    ok: true,
    purpose: consumedRow.purpose,
    member: toSafeMember(member),
    sessionToken,
    sessionExpiresAt,
  };
}

export async function requestPasswordReset(
  db: D1LikeDatabase,
  email: string,
  options?: { now?: Date | undefined; tokenTtlSeconds?: number | undefined },
): Promise<
  | { issued: true; memberId: string; email: string; displayName: string | null; token: string; expiresAt: string }
  | { issued: false }
> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return { issued: false };

  const member = await db
    .prepare('SELECT id, display_name FROM community_members WHERE email = ?')
    .bind(normalized)
    .first<{ id: string; display_name: string | null }>();
  if (!member) return { issued: false };

  const created = await createAuthToken(
    db,
    member.id,
    'password_reset',
    options?.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS,
    options?.now ?? new Date(),
  );
  return {
    issued: true,
    memberId: member.id,
    email: normalized,
    displayName: member.display_name,
    token: created.token,
    expiresAt: created.expiresAt,
  };
}

export async function confirmPasswordReset(
  db: D1LikeDatabase,
  rawToken: string,
  newPassword: string,
  pepper: string,
  options?: { now?: Date | undefined },
): Promise<
  | { ok: true; memberId: string; sessionsRevoked: number }
  | { ok: false; code: 'invalid_token' | 'invalid_password' }
> {
  if (!isValidPassword(newPassword)) {
    return { ok: false, code: 'invalid_password' };
  }
  if (!pepper) {
    throw new Error('PASSWORD_PEPPER is required');
  }
  if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
    return { ok: false, code: 'invalid_token' };
  }
  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const passwordHash = await hashPassword(newPassword, pepper);
  const tokenHash = await sha256Hex(rawToken);

  const results = await db.batch([
    db
      .prepare(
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
           )`,
      )
      .bind(tokenHash, nowIso),
    db
      .prepare(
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
         )`,
      )
      .bind(passwordHash, nowIso, nowIso, tokenHash, nowIso),
    db
      .prepare(
        `DELETE FROM member_sessions
         WHERE member_id IN (
           SELECT member_id FROM member_auth_tokens
           WHERE token_hash = ?
             AND purpose = 'password_reset'
             AND consumed_at IS NULL
             AND expires_at > ?
         )`,
      )
      .bind(tokenHash, nowIso),
    db
      .prepare(
        `DELETE FROM member_auth_tokens
         WHERE token_hash != ?
           AND consumed_at IS NULL
           AND member_id IN (
             SELECT member_id FROM member_auth_tokens
             WHERE token_hash = ?
               AND purpose = 'password_reset'
               AND consumed_at IS NULL
               AND expires_at > ?
           )`,
      )
      .bind(tokenHash, tokenHash, nowIso),
    db
      .prepare(
        `UPDATE member_auth_tokens
         SET consumed_at = ?
         WHERE token_hash = ?
           AND purpose = 'password_reset'
           AND consumed_at IS NULL
           AND expires_at > ?
         RETURNING member_id`,
      )
      .bind(nowIso, tokenHash, nowIso),
  ]);

  const updatedMember = (results[1]?.meta.changes ?? 0) > 0;
  const consumedRow = (results[4]?.results?.[0] as { member_id: string } | undefined) ?? null;
  if (!updatedMember || !consumedRow) {
    return { ok: false, code: 'invalid_token' };
  }

  return { ok: true, memberId: consumedRow.member_id, sessionsRevoked: results[2]?.meta.changes ?? 0 };
}

export async function getMemberPreferences(
  db: D1LikeDatabase,
  memberId: string,
  email: string,
  now: Date = new Date(),
): Promise<MemberPreferencesPayload> {
  const [row, suppressed] = await Promise.all([
    db
      .prepare(
        `SELECT newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at
         FROM member_preferences
         WHERE member_id = ?`,
      )
      .bind(memberId)
      .first<{
        newsletter_opt_in: number;
        product_updates_opt_in: number;
        events_opt_in: number;
        profile_visibility: ProfileVisibility;
        reopted_in_at: string | null;
        updated_at: string;
      }>(),
    isEmailSuppressed(db, email),
  ]);

  if (!row) {
    return {
      newsletter_opt_in: false,
      product_updates_opt_in: false,
      events_opt_in: false,
      profile_visibility: 'private',
      reopted_in_at: null,
      suppressed,
      updated_at: now.toISOString(),
    };
  }
  return {
    newsletter_opt_in: row.newsletter_opt_in === 1 && !suppressed,
    product_updates_opt_in: row.product_updates_opt_in === 1 && !suppressed,
    events_opt_in: row.events_opt_in === 1 && !suppressed,
    profile_visibility: row.profile_visibility === 'community' ? 'community' : 'private',
    reopted_in_at: row.reopted_in_at,
    suppressed,
    updated_at: row.updated_at,
  };
}

export async function updateMemberPreferences(
  db: D1LikeDatabase,
  memberId: string,
  email: string,
  patch: {
    newsletter_opt_in?: boolean | undefined;
    product_updates_opt_in?: boolean | undefined;
    events_opt_in?: boolean | undefined;
    profile_visibility?: ProfileVisibility | undefined;
  },
  now: Date = new Date(),
): Promise<MemberPreferencesPayload> {
  const current = await getMemberPreferences(db, memberId, email, now);
  const nowIso = now.toISOString();
  const nextNewsletter = current.suppressed
    ? false
    : (patch.newsletter_opt_in ?? current.newsletter_opt_in);
  const nextProduct = current.suppressed
    ? false
    : (patch.product_updates_opt_in ?? current.product_updates_opt_in);
  const nextEvents = current.suppressed
    ? false
    : (patch.events_opt_in ?? current.events_opt_in);
  const nextVisibility: ProfileVisibility =
    patch.profile_visibility ?? current.profile_visibility;
  const reoptedInAt =
    !current.newsletter_opt_in && nextNewsletter ? nowIso : current.reopted_in_at;

  await db
    .prepare(
      `INSERT INTO member_preferences
         (member_id, newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(member_id) DO UPDATE SET
         newsletter_opt_in = excluded.newsletter_opt_in,
         product_updates_opt_in = excluded.product_updates_opt_in,
         events_opt_in = excluded.events_opt_in,
         profile_visibility = excluded.profile_visibility,
         reopted_in_at = excluded.reopted_in_at,
         updated_at = excluded.updated_at`,
    )
    .bind(
      memberId,
      nextNewsletter ? 1 : 0,
      nextProduct ? 1 : 0,
      nextEvents ? 1 : 0,
      nextVisibility,
      reoptedInAt,
      nowIso,
    )
    .run();

  return {
    newsletter_opt_in: nextNewsletter,
    product_updates_opt_in: nextProduct,
    events_opt_in: nextEvents,
    profile_visibility: nextVisibility,
    reopted_in_at: reoptedInAt,
    suppressed: current.suppressed,
    updated_at: nowIso,
  };
}

export async function getMemberProfile(
  db: D1LikeDatabase,
  memberId: string,
): Promise<SafeMember | null> {
  const row = await db
    .prepare('SELECT * FROM community_members WHERE id = ?')
    .bind(memberId)
    .first<MemberRow>();
  return row ? toSafeMember(row) : null;
}

export async function updateMemberProfile(
  db: D1LikeDatabase,
  member: MemberRow,
  patch: {
    display_name?: string | null | undefined;
    company?: string | null | undefined;
    role?: string | null | undefined;
    region?: string | null | undefined;
    bio?: string | null | undefined;
    website_url?: string | null | undefined;
    linkedin_url?: string | null | undefined;
  },
  now: Date = new Date(),
): Promise<{ ok: true; profile: SafeMember } | { ok: false; code: 'invalid_url' }> {
  let websiteUrl = member.website_url;
  if (patch.website_url !== undefined) {
    const trimmed = patch.website_url === null ? '' : singleLine(patch.website_url);
    if (trimmed && !isSafeHttpUrl(trimmed)) return { ok: false, code: 'invalid_url' };
    websiteUrl = trimmed || null;
  }

  let linkedinUrl = member.linkedin_url;
  if (patch.linkedin_url !== undefined) {
    const trimmed = patch.linkedin_url === null ? '' : singleLine(patch.linkedin_url);
    if (trimmed && !isSafeHttpUrl(trimmed)) return { ok: false, code: 'invalid_url' };
    linkedinUrl = trimmed || null;
  }

  const displayName =
    patch.display_name !== undefined ? sanitizeOptionalText(patch.display_name, 120) : member.display_name;
  const company = patch.company !== undefined ? sanitizeOptionalText(patch.company, 120) : member.company;
  const role = patch.role !== undefined ? sanitizeOptionalText(patch.role, 80) : member.role;
  const region = patch.region !== undefined ? sanitizeOptionalText(patch.region, 80) : member.region;
  const bio =
    patch.bio !== undefined
      ? patch.bio === null
        ? null
        : patch.bio.trim().slice(0, 500) || null
      : member.bio;
  const nowIso = now.toISOString();

  await db
    .prepare(
      `UPDATE community_members
       SET display_name = ?, company = ?, role = ?, region = ?, bio = ?, website_url = ?, linkedin_url = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(displayName, company, role, region, bio, websiteUrl, linkedinUrl, nowIso, member.id)
    .run();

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
      updated_at: nowIso,
    }),
  };
}

export async function listMemberOAuthIdentities(
  db: D1LikeDatabase,
  memberId: string,
): Promise<LinkedOAuthIdentity[]> {
  const rows = await db
    .prepare(
      `SELECT id, provider, provider_username, provider_email, email_verified, ai_client_id, created_at, last_used_at
       FROM member_oauth_identities
       WHERE member_id = ?
       ORDER BY created_at ASC`,
    )
    .bind(memberId)
    .all<{
      id: string;
      provider: string;
      provider_username: string | null;
      provider_email: string | null;
      email_verified: number;
      ai_client_id: string | null;
      created_at: string;
      last_used_at: string | null;
    }>();

  return (rows.results ?? []).map((row) => ({
    id: row.id,
    provider: row.provider,
    username: row.provider_username,
    email: row.provider_email,
    email_verified: row.email_verified === 1,
    ai_client_id: row.ai_client_id,
    created_at: row.created_at,
    last_used_at: row.last_used_at,
  }));
}

export async function listMemberQuests(
  db: D1LikeDatabase,
  memberId: string,
): Promise<MemberQuestRow[]> {
  const rows = await db
    .prepare('SELECT quest_id, completed_at FROM member_quests WHERE member_id = ? ORDER BY completed_at ASC')
    .bind(memberId)
    .all<MemberQuestRow>();
  return rows.results ?? [];
}

export async function exportMemberData(
  db: D1LikeDatabase,
  member: MemberRow,
  now: Date = new Date(),
): Promise<Record<string, unknown>> {
  const [preferences, sources, quests, sessions, authTokens, oauthIdentities, suppressed] =
    await Promise.all([
      db
        .prepare(
          `SELECT newsletter_opt_in, product_updates_opt_in, events_opt_in, profile_visibility, reopted_in_at, updated_at
           FROM member_preferences WHERE member_id = ?`,
        )
        .bind(member.id)
        .first(),
      db
        .prepare('SELECT source_channel, source_detail, recorded_at FROM member_sources WHERE member_id = ? ORDER BY recorded_at ASC')
        .bind(member.id)
        .all(),
      db
        .prepare('SELECT quest_id, completed_at FROM member_quests WHERE member_id = ? ORDER BY completed_at ASC')
        .bind(member.id)
        .all(),
      db
        .prepare('SELECT created_at, expires_at, last_seen_at FROM member_sessions WHERE member_id = ? ORDER BY created_at DESC')
        .bind(member.id)
        .all(),
      db
        .prepare('SELECT purpose, created_at, expires_at, consumed_at FROM member_auth_tokens WHERE member_id = ? ORDER BY created_at DESC')
        .bind(member.id)
        .all(),
      db
        .prepare(
          `SELECT provider, provider_username, ai_client_id, email_verified, created_at, last_used_at
           FROM member_oauth_identities WHERE member_id = ? ORDER BY created_at ASC`,
        )
        .bind(member.id)
        .all(),
      isEmailSuppressed(db, member.email),
    ]);

  let passkeys: Record<string, unknown>[] = [];
  let totpEnabled = false;
  let recoveryCodesRemaining = 0;
  try {
    const pkRows = await db
      .prepare(
        `SELECT credential_id, cose_alg, nickname, aaguid, backup_eligible, backup_state, created_at, last_used_at
         FROM member_passkeys WHERE member_id = ? ORDER BY created_at ASC`,
      )
      .bind(member.id)
      .all<Record<string, unknown>>();
    passkeys = (pkRows.results ?? []).map((row) => ({
      credential_id: row.credential_id,
      cose_alg: row.cose_alg,
      post_quantum: row.cose_alg === -48 || row.cose_alg === -49 || row.cose_alg === -50,
      nickname: row.nickname ?? null,
      aaguid: row.aaguid ?? null,
      backup_eligible: row.backup_eligible === 1,
      backup_state: row.backup_state === 1,
      created_at: row.created_at,
      last_used_at: row.last_used_at ?? null,
    }));
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
  }
  try {
    totpEnabled = await hasConfirmedTotp(db, member.id);
    const rcRow = await db
      .prepare('SELECT COUNT(*) AS cnt FROM member_recovery_codes WHERE member_id = ? AND consumed_at IS NULL')
      .bind(member.id)
      .first<{ cnt: number }>();
    recoveryCodesRemaining = Number(rcRow?.cnt ?? 0);
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
  }

  return {
    exported_at: now.toISOString(),
    member: toSafeMember(member),
    email_suppressed: suppressed,
    preferences: preferences ?? null,
    sources: sources.results ?? [],
    quests: quests.results ?? [],
    sessions: sessions.results ?? [],
    auth_tokens: authTokens.results ?? [],
    oauth_identities: oauthIdentities.results ?? [],
    passkeys,
    security: {
      totp_enabled: totpEnabled,
      recovery_codes_remaining: recoveryCodesRemaining,
    },
  };
}

export async function deleteMemberPreservingSuppression(
  db: D1LikeDatabase,
  memberId: string,
  options?: { suppressRequested?: boolean | undefined; reason?: string | undefined; now?: Date | undefined },
): Promise<{ deleted: boolean; suppressed: boolean }> {
  const member = await db
    .prepare('SELECT email FROM community_members WHERE id = ?')
    .bind(memberId)
    .first<{ email: string }>();
  if (!member) {
    return { deleted: false, suppressed: false };
  }

  const prefs = await db
    .prepare('SELECT newsletter_opt_in FROM member_preferences WHERE member_id = ?')
    .bind(memberId)
    .first<{ newsletter_opt_in: number }>();
  const wasOptedOut = prefs !== null && prefs.newsletter_opt_in === 0;
  // Honor explicit suppress_email: false (do not create a new suppression row;
  // any pre-existing suppression row remains untouched because there is no FK).
  const shouldSuppress =
    options?.suppressRequested === true
      ? true
      : options?.suppressRequested === false
        ? false
        : wasOptedOut;
  const nowIso = (options?.now ?? new Date()).toISOString();

  if (shouldSuppress) {
    const emailHash = await hashEmailForSuppression(member.email);
    const safeReason = singleLine(options?.reason ?? 'account_deleted').slice(0, 64) || 'account_deleted';
    const results = await db.batch([
      db
        .prepare('INSERT OR IGNORE INTO email_suppressions (email_sha256, reason, created_at) VALUES (?, ?, ?)')
        .bind(emailHash, safeReason, nowIso),
      db.prepare('DELETE FROM community_members WHERE id = ?').bind(memberId),
    ]);
    return {
      suppressed: (results[0]?.meta.changes ?? 0) > 0,
      deleted: (results[1]?.meta.changes ?? 0) > 0,
    };
  }

  const del = await db.prepare('DELETE FROM community_members WHERE id = ?').bind(memberId).run();
  return {
    suppressed: false,
    deleted: (del.meta.changes ?? 0) > 0,
  };
}
