/**
 * Canonical zero-dependency Cloudflare Worker auth & account portal handler
 * for opt-in Webseidon `--with-auth` starters.
 *
 * Bundled into `starter/auth/src/auth-handler.mjs` via `packages/core/sync-targets.ts`.
 * Compatible with `@colorado-startups/post-quantum-encrypted-logins/cloudflare-d1`.
 */

import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  isValidPassword,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  verifyPassword,
} from './password.ts';
import {
  AUTH_TOKEN_TTL_SECONDS,
  buildClearSessionCookieHeaders,
  buildRateLimitKey,
  buildSessionCookieHeaders,
  checkSameOriginCsrf,
  DEFAULT_CONSENT_VERSION,
  HOST_ONLY_COOKIES,
  isRateLimited,
  isValidEmail,
  jsonResponse,
  jsonWithCookies,
  MAX_AUTH_JSON_BYTES,
  normalizeEmail,
  readCookie,
  readJsonBodyCapped,
  sendAuthEmailViaResend,
  SESSION_TTL_SECONDS,
  sha256Hex,
  singleLine,
  verifyTurnstile,
} from './security.ts';
import {
  authenticateWithPassword,
  confirmPasswordReset,
  createAuthToken,
  deleteMemberPreservingSuppression,
  exportMemberData,
  getMemberPreferences,
  joinMember,
  listMemberOAuthIdentities,
  listMemberQuests,
  listMemberSessions,
  MAX_JOIN_QUESTS,
  readSessionMember,
  requestMagicLink,
  requestPasswordReset,
  revokeMemberSession,
  revokeMemberSessionByDerivedId,
  revokeOtherMemberSessions,
  toSafeMember,
  updateMemberPreferences,
  updateMemberProfile,
  verifyAuthTokenAndCreateSession,
} from './store.ts';
import type {
  AuthEmailDispatch,
  D1LikeDatabase,
  ExecutionContextLike,
  MemberSettingsPayload,
  ProfileVisibility,
  StarterAuthEnv,
  StarterAuthOptions,
} from './types.ts';

export * from './password.ts';
export * from './security.ts';
export * from './store.ts';
export * from './types.ts';

const SESSION_UI_ID_PATTERN = /^[0-9a-f]{16}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function optionalString(obj: Record<string, unknown>, key: string, maxLen: number): string | undefined {
  const val = obj[key];
  if (val === undefined || val === null) return undefined;
  if (typeof val !== 'string' || val.length > maxLen) return undefined;
  return val;
}

function optionalNullableString(
  obj: Record<string, unknown>,
  key: string,
  maxLen: number,
): { ok: true; value: string | null | undefined } | { ok: false } {
  if (!(key in obj) || obj[key] === undefined) return { ok: true, value: undefined };
  const val = obj[key];
  if (val === null) return { ok: true, value: null };
  if (typeof val !== 'string' || val.length > maxLen) return { ok: false };
  return { ok: true, value: val };
}

function resolveSecureCookies(request: Request, explicit: boolean | undefined): boolean {
  if (explicit !== undefined) return explicit;
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return true;
  }
}

function hasResendConfig(env: StarterAuthEnv): boolean {
  return (
    typeof env.RESEND_API_KEY === 'string' &&
    env.RESEND_API_KEY.trim().length > 0 &&
    typeof env.AUTH_FROM_EMAIL === 'string' &&
    env.AUTH_FROM_EMAIL.trim().length > 0
  );
}

async function dispatchEmail(
  options: StarterAuthOptions,
  env: StarterAuthEnv,
  request: Request,
  dispatch: AuthEmailDispatch,
  ctx?: ExecutionContextLike,
): Promise<void> {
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
      apiKey: env.RESEND_API_KEY as string,
      from: env.AUTH_FROM_EMAIL as string,
      siteOrigin,
      siteName: options.siteName,
      fetchImpl: options.fetchImpl,
    });
  };
  const task = Promise.resolve().then(send).catch(() => {});
  if (ctx) {
    ctx.waitUntil(task);
    return;
  }
  await task;
}

function formatSettings(
  email: string,
  displayName: string | null,
  visibility: ProfileVisibility,
  hasPassword: boolean,
  emailVerifiedAt: string | null,
  resendSyncStatus: string,
  createdAt: string,
  lastLoginAt: string | null,
): MemberSettingsPayload {
  return {
    email,
    display_name: displayName,
    profile_visibility: visibility,
    has_password: hasPassword,
    email_verified: emailVerifiedAt !== null,
    email_verified_at: emailVerifiedAt,
    resend_sync_status: resendSyncStatus,
    created_at: createdAt,
    last_login_at: lastLoginAt,
  };
}

function isAuthPath(pathname: string): boolean {
  return (
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/account/') ||
    pathname === '/api/community/join'
  );
}

function methodNotAllowed(allow: string): Response {
  return jsonResponse({ error: 'method_not_allowed' }, 405, { Allow: allow });
}

export function createAuthHandlers(options: StarterAuthOptions = {}) {
  const prefix = (options.routePrefix ?? '/api/auth').replace(/\/+$/, '');
  const sessionTtl = options.sessionTtlSeconds ?? SESSION_TTL_SECONDS;
  const tokenTtl = options.tokenTtlSeconds ?? AUTH_TOKEN_TTL_SECONDS;
  const consentVersion = options.consentVersion ?? DEFAULT_CONSENT_VERSION;
  const sessionCookieName = options.sessionCookieName ?? HOST_ONLY_COOKIES.session;
  const loggedInCookieName = options.loggedInCookieName ?? HOST_ONLY_COOKIES.loggedInHint;
  const maxJsonBytes = options.maxJsonBytes ?? MAX_AUTH_JSON_BYTES;
  const rateLimitFailClosed = options.rateLimitFailClosed ?? false;
  const getNow = options.now ?? (() => new Date());
  const turnstileCheck = options.verifyTurnstile ?? verifyTurnstile;

  const cookieOptsFor = (request: Request) => ({
    sessionCookieName,
    loggedInCookieName,
    maxAgeSeconds: sessionTtl,
    secure: resolveSecureCookies(request, options.secureCookies),
  });

  const hasEmailDelivery = (env: StarterAuthEnv): boolean =>
    Boolean(options.onSendAuthEmail) || hasResendConfig(env);

  function requireDb(env: StarterAuthEnv): D1LikeDatabase | Response {
    if (!env.DB) return jsonResponse({ error: 'unavailable' }, 503);
    return env.DB;
  }

  async function guardMutation(
    request: Request,
    env: StarterAuthEnv,
    routeKey: string,
  ): Promise<Response | null> {
    if (!checkSameOriginCsrf(request)) {
      return jsonResponse({ error: 'forbidden' }, 403);
    }
    const limited = await isRateLimited(
      env.AUTH_RATE_LIMIT,
      buildRateLimitKey(request, routeKey),
      { failClosed: rateLimitFailClosed },
    );
    if (limited) {
      return jsonResponse({ error: 'rate-limit' }, 429, { 'Retry-After': '60' });
    }
    return null;
  }

  async function handleJoin(
    request: Request,
    env: StarterAuthEnv,
    ctx?: ExecutionContextLike,
    routeKey = `${prefix}/join`,
  ): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, routeKey);
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const hp = body.data['website_hp'];
    if (typeof hp === 'string' && hp.length > 0) {
      return jsonResponse({ ok: true, status: 'accepted' }, 200);
    }

    if (!hasEmailDelivery(env)) {
      return jsonResponse({ error: 'unavailable' }, 503);
    }

    const siteKey = typeof env.TURNSTILE_SITE_KEY === 'string' ? env.TURNSTILE_SITE_KEY.trim() : '';
    const secretKey = typeof env.TURNSTILE_SECRET_KEY === 'string' ? env.TURNSTILE_SECRET_KEY.trim() : '';
    if (siteKey && !secretKey) {
      return jsonResponse({ error: 'unavailable' }, 503);
    }
    if (secretKey) {
      const token =
        optionalString(body.data, 'turnstile_token', 4096) ??
        optionalString(body.data, 'cf-turnstile-response', 4096) ??
        '';
      const ip = request.headers.get('CF-Connecting-IP')?.trim() || null;
      const verified = await turnstileCheck(token, secretKey, ip);
      if (!verified) {
        return jsonResponse({ error: 'verification' }, 403);
      }
    }

    if (body.data['consent_terms'] !== true || body.data['consent_privacy'] !== true) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const rawEmail = optionalString(body.data, 'email', 254);
    if (!rawEmail) return jsonResponse({ error: 'invalid' }, 400);
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) return jsonResponse({ error: 'invalid' }, 400);

    const rawPassword = body.data['password'];
    let password: string | undefined;
    if (rawPassword !== undefined && rawPassword !== null && rawPassword !== '') {
      if (!isValidPassword(rawPassword)) return jsonResponse({ error: 'invalid' }, 400);
      if (!env.PASSWORD_PEPPER) return jsonResponse({ error: 'unavailable' }, 503);
      password = rawPassword;
    }

    const rawQuests = body.data['completed_quests'];
    const completedQuests = Array.isArray(rawQuests)
      ? [
          ...new Set(
            rawQuests.filter((item): item is string => typeof item === 'string' && item.length <= 64),
          ),
        ].slice(0, MAX_JOIN_QUESTS)
      : undefined;

    const result = await joinMember(
      db,
      {
        email,
        password,
        displayName: optionalString(body.data, 'display_name', 120),
        company: optionalString(body.data, 'company', 120),
        role: optionalString(body.data, 'role', 80),
        region: optionalString(body.data, 'region', 80),
        websiteUrl: optionalString(body.data, 'website_url', 300),
        linkedinUrl: optionalString(body.data, 'linkedin_url', 300),
        newsletterOptIn: body.data['newsletter_opt_in'] === true,
        consentTerms: true,
        consentPrivacy: true,
        consentVersion,
        sourceChannel: optionalString(body.data, 'source_channel', 64),
        sourceDetail: optionalString(body.data, 'source_detail', 120),
        completedQuests,
      },
      {
        pepper: env.PASSWORD_PEPPER,
        now: getNow(),
        tokenTtlSeconds: tokenTtl,
        consentVersion,
      },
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
          expiresAt: result.tokenExpiresAt,
        },
        ctx,
      );
    }

    return jsonResponse({ ok: true, status: 'accepted' }, 200);
  }

  async function handleLogin(
    request: Request,
    env: StarterAuthEnv,
    ctx?: ExecutionContextLike,
  ): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/login`);
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const rawEmail = optionalString(body.data, 'email', 254);
    if (!rawEmail) return jsonResponse({ error: 'invalid' }, 400);
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) return jsonResponse({ error: 'invalid' }, 400);

    const mode = body.data['mode'];
    const rawPassword = body.data['password'];
    if (mode !== undefined && mode !== 'password' && mode !== 'magic') {
      return jsonResponse({ error: 'invalid' }, 400);
    }
    if (rawPassword !== undefined && typeof rawPassword !== 'string') {
      return jsonResponse({ error: 'invalid' }, 400);
    }
    if (typeof rawPassword === 'string' && rawPassword.length > MAX_PASSWORD_LENGTH) {
      return jsonResponse({ error: 'invalid' }, 400);
    }
    if (mode === 'password' && (!rawPassword || rawPassword.length === 0)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const useMagic = mode === 'magic' || (mode === undefined && rawPassword === undefined);
    if (useMagic) {
      if (!hasEmailDelivery(env)) {
        return jsonResponse({ error: 'unavailable' }, 503);
      }
      const issued = await requestMagicLink(db, email, {
        now: getNow(),
        tokenTtlSeconds: tokenTtl,
      });
      if (issued.issued) {
        await dispatchEmail(
          options,
          env,
          request,
          {
            purpose: 'magic_login',
            email: issued.email,
            memberId: issued.memberId,
            displayName: issued.displayName,
            token: issued.token,
            expiresAt: issued.expiresAt,
          },
          ctx,
        );
      }
      return jsonResponse(
        { ok: true, mode: 'magic', message: 'If an account exists, a sign-in link has been sent.' },
        202,
      );
    }

    if (!env.PASSWORD_PEPPER) {
      return jsonResponse({ error: 'unavailable' }, 503);
    }
    const auth = await authenticateWithPassword(db, email, rawPassword as string, env.PASSWORD_PEPPER, {
      now: getNow(),
      sessionTtlSeconds: sessionTtl,
    });
    if (!auth.ok) {
      return jsonResponse({ error: auth.code }, 401);
    }

    return jsonWithCookies(
      { ok: true, mode: 'password', member: auth.member },
      200,
      buildSessionCookieHeaders(auth.sessionToken, cookieOptsFor(request)),
    );
  }

  async function handleVerify(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/verify`);
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const token = body.data['token'];
    if (typeof token !== 'string' || token.length < 16 || token.length > 256) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const rawPurpose = body.data['purpose'];
    let purpose: 'verify_email' | 'magic_login' | undefined;
    if (rawPurpose !== undefined) {
      if (rawPurpose !== 'verify_email' && rawPurpose !== 'magic_login') {
        return jsonResponse({ error: 'invalid' }, 400);
      }
      purpose = rawPurpose;
    }

    const result = await verifyAuthTokenAndCreateSession(db, token, {
      purpose,
      now: getNow(),
      sessionTtlSeconds: sessionTtl,
    });
    if (!result.ok) {
      return jsonResponse({ error: result.code }, 400);
    }

    return jsonWithCookies(
      { ok: true, purpose: result.purpose, member: result.member },
      200,
      buildSessionCookieHeaders(result.sessionToken, cookieOptsFor(request)),
    );
  }

  async function handleLogout(request: Request, env: StarterAuthEnv): Promise<Response> {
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

  async function handleMe(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, {
      now: getNow(),
      cookieName: sessionCookieName,
    });
    if (!member) {
      return jsonResponse({ error: 'unauthorized' }, 401);
    }
    return jsonResponse({ member: toSafeMember(member) }, 200);
  }

  async function handleReset(
    request: Request,
    env: StarterAuthEnv,
    ctx?: ExecutionContextLike,
  ): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/reset`);
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    if (body.data['token'] !== undefined) {
      if (!env.PASSWORD_PEPPER) return jsonResponse({ error: 'unavailable' }, 503);
      const token = body.data['token'];
      const password = body.data['password'];
      if (
        typeof token !== 'string' ||
        token.length < 16 ||
        token.length > 256 ||
        typeof password !== 'string' ||
        password.length < MIN_PASSWORD_LENGTH ||
        password.length > MAX_PASSWORD_LENGTH
      ) {
        return jsonResponse({ error: 'invalid' }, 400);
      }
      const result = await confirmPasswordReset(db, token, password, env.PASSWORD_PEPPER, {
        now: getNow(),
      });
      if (!result.ok) {
        return jsonResponse({ error: result.code }, 400);
      }
      return jsonWithCookies(
        { ok: true, reset: true, sessions_revoked: result.sessionsRevoked },
        200,
        buildClearSessionCookieHeaders(cookieOptsFor(request)),
      );
    }

    const rawEmail = optionalString(body.data, 'email', 254);
    if (!rawEmail) return jsonResponse({ error: 'invalid' }, 400);
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) return jsonResponse({ error: 'invalid' }, 400);

    if (!hasEmailDelivery(env)) {
      return jsonResponse({ error: 'unavailable' }, 503);
    }
    const issued = await requestPasswordReset(db, email, {
      now: getNow(),
      tokenTtlSeconds: tokenTtl,
    });
    if (issued.issued) {
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: 'password_reset',
          email: issued.email,
          memberId: issued.memberId,
          displayName: issued.displayName,
          token: issued.token,
          expiresAt: issued.expiresAt,
        },
        ctx,
      );
    }

    return jsonResponse(
      { ok: true, message: 'If an account exists, a password reset link has been sent.' },
      202,
    );
  }

  async function handleAccountSettings(
    request: Request,
    env: StarterAuthEnv,
    ctx?: ExecutionContextLike,
  ): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const readVisibility = async (): Promise<ProfileVisibility> => {
      const row = await db
        .prepare('SELECT profile_visibility FROM member_preferences WHERE member_id = ?')
        .bind(member.id)
        .first<{ profile_visibility: string }>();
      return row?.profile_visibility === 'community' ? 'community' : 'private';
    };

    if (request.method === 'GET') {
      const [visibility, oauthIdentities] = await Promise.all([
        readVisibility(),
        listMemberOAuthIdentities(db, member.id),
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
            member.last_login_at,
          ),
          oauth_identities: oauthIdentities,
        },
        200,
      );
    }

    if (request.method !== 'PATCH') return methodNotAllowed('GET, PATCH');

    const blocked = await guardMutation(request, env, '/api/account/settings');
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const visibilityRaw = body.data['profile_visibility'];
    let nextVisibility: ProfileVisibility | undefined;
    if (visibilityRaw !== undefined) {
      if (visibilityRaw !== 'private' && visibilityRaw !== 'community') {
        return jsonResponse({ error: 'invalid' }, 400);
      }
      nextVisibility = visibilityRaw;
    }

    const displayNameRes = optionalNullableString(body.data, 'display_name', 120);
    if (!displayNameRes.ok) return jsonResponse({ error: 'invalid' }, 400);

    const newPassword = body.data['new_password'];
    const currentPassword = body.data['current_password'];
    const resendVerification = body.data['resend_verification'] === true;

    if (
      nextVisibility === undefined &&
      displayNameRes.value === undefined &&
      newPassword === undefined &&
      !resendVerification
    ) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const now = getNow();
    const nowIso = now.toISOString();
    let updatedDisplayName = member.display_name;
    let hasPassword = member.password_hash !== null;
    let verificationSent = false;

    if (newPassword !== undefined) {
      if (!isValidPassword(newPassword)) return jsonResponse({ error: 'invalid' }, 400);
      if (!env.PASSWORD_PEPPER) return jsonResponse({ error: 'unavailable' }, 503);
      if (member.password_hash !== null) {
        if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
          return jsonResponse({ error: 'invalid_credentials' }, 401);
        }
        const ok = await verifyPassword(currentPassword, member.password_hash, env.PASSWORD_PEPPER);
        if (!ok) {
          return jsonResponse({ error: 'invalid_credentials' }, 401);
        }
      } else {
        await verifyPassword(newPassword, DUMMY_PASSWORD_HASH, env.PASSWORD_PEPPER);
      }
      const nextHash = await hashPassword(newPassword, env.PASSWORD_PEPPER);
      await db.batch([
        db
          .prepare('UPDATE community_members SET password_hash = ?, updated_at = ? WHERE id = ?')
          .bind(nextHash, nowIso, member.id),
        db
          .prepare('DELETE FROM member_sessions WHERE member_id = ? AND token_hash != ?')
          .bind(member.id, member.token_hash),
        db
          .prepare('DELETE FROM member_auth_tokens WHERE member_id = ? AND consumed_at IS NULL')
          .bind(member.id),
      ]);
      hasPassword = true;
    }

    if (displayNameRes.value !== undefined) {
      updatedDisplayName = displayNameRes.value ? singleLine(displayNameRes.value).slice(0, 120) || null : null;
      await db
        .prepare('UPDATE community_members SET display_name = ?, updated_at = ? WHERE id = ?')
        .bind(updatedDisplayName, nowIso, member.id)
        .run();
    }

    let finalVisibility = await readVisibility();
    if (nextVisibility !== undefined) {
      const updatedPrefs = await updateMemberPreferences(
        db,
        member.id,
        member.email,
        { profile_visibility: nextVisibility },
        now,
      );
      finalVisibility = updatedPrefs.profile_visibility;
    }

    if (resendVerification && member.email_verified_at === null) {
      if (!hasEmailDelivery(env)) {
        return jsonResponse({ error: 'unavailable' }, 503);
      }
      const created = await createAuthToken(db, member.id, 'verify_email', tokenTtl, now);
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: 'verify_email',
          email: member.email,
          memberId: member.id,
          displayName: updatedDisplayName,
          token: created.token,
          expiresAt: created.expiresAt,
        },
        ctx,
      );
      verificationSent = true;
    }

    return jsonResponse(
      {
        ok: true,
        ...(verificationSent ? { verification_sent: true } : {}),
        settings: formatSettings(
          member.email,
          updatedDisplayName,
          finalVisibility,
          hasPassword,
          member.email_verified_at,
          member.resend_sync_status,
          member.created_at,
          member.last_login_at,
        ),
      },
      200,
    );
  }

  async function handleAccountProfile(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    if (request.method === 'GET') {
      return jsonResponse({ profile: toSafeMember(member) }, 200);
    }
    if (request.method !== 'PATCH') return methodNotAllowed('GET, PATCH');

    const blocked = await guardMutation(request, env, '/api/account/profile');
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const fields = {
      display_name: optionalNullableString(body.data, 'display_name', 120),
      company: optionalNullableString(body.data, 'company', 120),
      role: optionalNullableString(body.data, 'role', 80),
      region: optionalNullableString(body.data, 'region', 80),
      bio: optionalNullableString(body.data, 'bio', 500),
      website_url: optionalNullableString(body.data, 'website_url', 300),
      linkedin_url: optionalNullableString(body.data, 'linkedin_url', 300),
    };
    if (Object.values(fields).some((f) => !f.ok)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const result = await updateMemberProfile(
      db,
      member,
      {
        display_name: fields.display_name.ok ? fields.display_name.value : undefined,
        company: fields.company.ok ? fields.company.value : undefined,
        role: fields.role.ok ? fields.role.value : undefined,
        region: fields.region.ok ? fields.region.value : undefined,
        bio: fields.bio.ok ? fields.bio.value : undefined,
        website_url: fields.website_url.ok ? fields.website_url.value : undefined,
        linkedin_url: fields.linkedin_url.ok ? fields.linkedin_url.value : undefined,
      },
      getNow(),
    );
    if (!result.ok) return jsonResponse({ error: 'invalid' }, 400);
    return jsonResponse({ ok: true, profile: result.profile }, 200);
  }

  async function handleAccountPreferences(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    if (request.method === 'GET') {
      const preferences = await getMemberPreferences(db, member.id, member.email, getNow());
      return jsonResponse({ preferences }, 200);
    }
    if (request.method !== 'PATCH') return methodNotAllowed('GET, PATCH');

    const blocked = await guardMutation(request, env, '/api/account/preferences');
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const newsletterRaw = body.data['newsletter_opt_in'];
    const productRaw = body.data['product_updates_opt_in'];
    const eventsRaw = body.data['events_opt_in'];
    const visibilityRaw = body.data['profile_visibility'];

    if (
      (newsletterRaw !== undefined && typeof newsletterRaw !== 'boolean') ||
      (productRaw !== undefined && typeof productRaw !== 'boolean') ||
      (eventsRaw !== undefined && typeof eventsRaw !== 'boolean') ||
      (visibilityRaw !== undefined && visibilityRaw !== 'private' && visibilityRaw !== 'community')
    ) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const preferences = await updateMemberPreferences(
      db,
      member.id,
      member.email,
      {
        newsletter_opt_in: newsletterRaw as boolean | undefined,
        product_updates_opt_in: productRaw as boolean | undefined,
        events_opt_in: eventsRaw as boolean | undefined,
        profile_visibility: visibilityRaw as ProfileVisibility | undefined,
      },
      getNow(),
    );
    return jsonResponse({ ok: true, preferences }, 200);
  }

  async function handleAccountQuests(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);
    if (request.method !== 'GET') return methodNotAllowed('GET');
    const quests = await listMemberQuests(db, member.id);
    return jsonResponse({ quests }, 200);
  }

  async function handleAccountSessions(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    if (request.method === 'GET') {
      const sessions = await listMemberSessions(db, member.id, member.token_hash, getNow());
      return jsonResponse({ sessions }, 200);
    }
    if (request.method !== 'POST') return methodNotAllowed('GET, POST');

    const blocked = await guardMutation(request, env, '/api/account/sessions');
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const action = body.data['action'];
    if (action === 'revoke_others') {
      const revokedCount = await revokeOtherMemberSessions(db, member.id, member.token_hash);
      return jsonResponse({ ok: true, revoked_count: revokedCount }, 200);
    }
    if (action === 'revoke') {
      const sessionId = body.data['session_id'];
      if (typeof sessionId !== 'string' || !SESSION_UI_ID_PATTERN.test(sessionId)) {
        return jsonResponse({ error: 'invalid' }, 400);
      }
      const res = await revokeMemberSessionByDerivedId(
        db,
        member.id,
        sessionId,
        member.token_hash,
        getNow(),
      );
      if (!res.found) return jsonResponse({ error: 'not_found' }, 404);
      if (res.signedOut) {
        return jsonWithCookies(
          { ok: true, revoked: true, signed_out: true },
          200,
          buildClearSessionCookieHeaders(cookieOptsFor(request)),
        );
      }
      return jsonResponse({ ok: true, revoked: true, signed_out: false }, 200);
    }

    return jsonResponse({ error: 'invalid' }, 400);
  }

  async function handleAccountExport(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);
    if (request.method !== 'GET') return methodNotAllowed('GET');

    const payload = await exportMemberData(db, member, getNow());
    return jsonResponse(payload, 200, {
      'Content-Disposition': 'attachment; filename="account-export.json"',
    });
  }

  async function handleAccountDelete(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, '/api/account/delete');
    if (blocked) return blocked;

    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const body = await readJsonBodyCapped(request, maxJsonBytes, { allowEmpty: true });
    if (!body.ok || !isPlainObject(body.data)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    if (body.data['suppress_email'] !== undefined && typeof body.data['suppress_email'] !== 'boolean') {
      return jsonResponse({ error: 'invalid' }, 400);
    }
    const suppressRequested = body.data['suppress_email'] as boolean | undefined;

    await deleteMemberPreservingSuppression(db, member.id, {
      suppressRequested,
      reason: 'account_deleted',
      now: getNow(),
    });
    return jsonWithCookies(
      { ok: true, deleted: true },
      200,
      buildClearSessionCookieHeaders(cookieOptsFor(request)),
    );
  }

  async function handleRequest(
    request: Request,
    env: StarterAuthEnv,
    ctx?: ExecutionContextLike,
  ): Promise<Response | null> {
    const pathname = new URL(request.url).pathname;
    if (!isAuthPath(pathname)) return null;

    if (pathname === '/api/auth/join' || pathname === '/api/community/join') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleJoin(request, env, ctx, pathname);
    }
    if (pathname === '/api/auth/login') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleLogin(request, env, ctx);
    }
    if (pathname === '/api/auth/verify') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleVerify(request, env);
    }
    if (pathname === '/api/auth/logout') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleLogout(request, env);
    }
    if (pathname === '/api/auth/me') {
      if (request.method !== 'GET') return methodNotAllowed('GET');
      return await handleMe(request, env);
    }
    if (pathname === '/api/auth/reset') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleReset(request, env, ctx);
    }
    if (pathname === '/api/account/settings') {
      return await handleAccountSettings(request, env, ctx);
    }
    if (pathname === '/api/account/profile') {
      return await handleAccountProfile(request, env);
    }
    if (pathname === '/api/account/preferences') {
      return await handleAccountPreferences(request, env);
    }
    if (pathname === '/api/account/quests') {
      return await handleAccountQuests(request, env);
    }
    if (pathname === '/api/account/sessions') {
      return await handleAccountSessions(request, env);
    }
    if (pathname === '/api/account/export') {
      return await handleAccountExport(request, env);
    }
    if (pathname === '/api/account/delete') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleAccountDelete(request, env);
    }
    return jsonResponse({ error: 'not_found' }, 404);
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
    handleRequest,
  };
}

export function createStarterAuthWorker<THarbor, TSite>(
  harbor: THarbor,
  site: TSite,
  createMcpWorkerFn: (
    h: THarbor,
    s: TSite,
  ) => { fetch: (req: Request, env?: StarterAuthEnv, ctx?: ExecutionContextLike) => Promise<Response> },
  authOptions: StarterAuthOptions = {},
) {
  const siteMeta: Record<string, unknown> = isPlainObject(site) ? site : {};
  const defaultOrigin =
    typeof siteMeta['workersUrl'] === 'string' && siteMeta['workersUrl'].startsWith('https://')
      ? siteMeta['workersUrl']
      : undefined;
  const defaultSiteName =
    typeof siteMeta['siteName'] === 'string' && siteMeta['siteName'].trim().length > 0
      ? siteMeta['siteName'].trim()
      : undefined;
  const mcpWorker = createMcpWorkerFn(harbor, site);
  const auth = createAuthHandlers({
    siteOrigin: defaultOrigin,
    siteName: defaultSiteName,
    ...authOptions,
  });
  return {
    async fetch(
      request: Request,
      env: StarterAuthEnv = {},
      ctx?: ExecutionContextLike,
    ): Promise<Response> {
      const authResponse = await auth.handleRequest(request, env, ctx);
      if (authResponse) return authResponse;
      return await mcpWorker.fetch(request, env, ctx);
    },
  };
}
