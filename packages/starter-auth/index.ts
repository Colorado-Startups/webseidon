/**
 * Canonical zero-dependency Cloudflare Worker auth & account portal handler
 * for opt-in Webseidon `--with-auth` starters.
 *
 * Bundled into `starter/auth/src/auth-handler.mjs` via `packages/core/sync-targets.ts`.
 * Compatible with `@colorado-startups/post-quantum-encrypted-logins/cloudflare-d1`.
 */

import {
  consumeWebAuthnChallenge,
  createAuthenticationOptions,
  createRegistrationOptions,
  createWebAuthnChallenge,
  deletePasskeyWithLockoutGuard,
  getPasskeyById,
  isPostQuantumCoseAlg,
  listMemberPasskeys,
  savePasskey,
  toSafePasskey,
  updatePasskeySignCountAtomic,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJson,
  type RegistrationResponseJson,
} from '@colorado-startups/post-quantum-encrypted-logins/webauthn';
import { constantTimeEqual } from '@colorado-startups/post-quantum-encrypted-logins/core';
import {
  confirmPendingMemberTotpWithRecoveryCodes,
  countRemainingRecoveryCodes,
  disableMemberTotpWithLockoutGuard,
  enrollEncryptedTotp,
  issueStepUpToken,
  redeemMemberRecoveryCode,
  replaceVerifiedMemberRecoveryCodes,
  verifyMemberTotp,
} from '@colorado-startups/post-quantum-encrypted-logins/totp';

import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  isValidPassword,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  verifyPassword,
} from './password.ts';
import {
  buildClearMfaPendingCookie,
  encodeUserIdBase64Url,
  issueMfaPendingCookie,
  MFA_PENDING_HEADER,
  resolveRpConfig,
  tryLoadKemKeyring,
  tryLoadSigningKeyring,
  verifyMfaPendingCookie,
  withPqTlsObservation,
} from './pq.ts';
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
  sendAuthEmailViaResendDetailed,
  SESSION_TTL_SECONDS,
  sha256Hex,
  singleLine,
  verifyTurnstile,
} from './security.ts';
import {
  authenticateWithPassword,
  confirmPasswordReset,
  createAuthToken,
  createMemberSession,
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
  AuthEmailDeliveryErrorInfo,
  AuthEmailDispatch,
  D1LikeDatabase,
  ExecutionContextLike,
  MemberSettingsPayload,
  ProfileVisibility,
  StarterAuthEnv,
  StarterAuthOptions,
} from './types.ts';

export * from './password.ts';
export * from './pq.ts';
export * from './security.ts';
export * from './store.ts';
export * from './types.ts';

const SESSION_UI_ID_PATTERN = /^[0-9a-f]{16}$/;
const CREDENTIAL_ID_CONTROL_PATTERN = /[\s\u0000-\u001f\u007f]/;
const TOTP_STEP_UP_TTL_SECONDS = 300;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isRegistrationPayload(value: unknown): value is RegistrationResponseJson {
  if (!isPlainObject(value)) return false;
  if (value['type'] !== 'public-key' || !isNonEmptyString(value['id'])) return false;
  if (value['rawId'] !== undefined && !isNonEmptyString(value['rawId'])) return false;
  const nested = value['response'];
  if (!isPlainObject(nested)) return false;
  if (!isNonEmptyString(nested['clientDataJSON']) || !isNonEmptyString(nested['attestationObject'])) return false;
  const transports = nested['transports'];
  if (transports !== undefined && (!Array.isArray(transports) || !transports.every((t) => typeof t === 'string'))) {
    return false;
  }
  return true;
}

function isAuthenticationPayload(value: unknown): value is AuthenticationResponseJson {
  if (!isPlainObject(value)) return false;
  if (value['type'] !== 'public-key' || !isNonEmptyString(value['id'])) return false;
  if (value['rawId'] !== undefined && !isNonEmptyString(value['rawId'])) return false;
  const nested = value['response'];
  if (!isPlainObject(nested)) return false;
  if (
    !isNonEmptyString(nested['clientDataJSON']) ||
    !isNonEmptyString(nested['authenticatorData']) ||
    !isNonEmptyString(nested['signature'])
  ) {
    return false;
  }
  const userHandle = nested['userHandle'];
  if (userHandle !== undefined && userHandle !== null && typeof userHandle !== 'string') return false;
  return true;
}

function isValidCredentialId(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.length > 0 &&
    raw.length <= 512 &&
    !raw.includes('/') &&
    !raw.includes('\\') &&
    !CREDENTIAL_ID_CONTROL_PATTERN.test(raw)
  );
}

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

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname.toLowerCase());
}

function parseExactLoopbackHttpOrigin(raw: string | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:') return null;
  if (!isLoopbackHost(parsed.hostname)) return null;
  if (parsed.username !== '' || parsed.password !== '') return null;
  if (parsed.pathname !== '/' || parsed.search !== '' || parsed.hash !== '') return null;
  return parsed.origin;
}

function resolveEmailSiteOrigin(
  options: StarterAuthOptions,
  env: StarterAuthEnv,
  request: Request,
): string | null {
  let requestUrl: URL | null = null;
  try {
    requestUrl = new URL(request.url);
  } catch {
    requestUrl = null;
  }

  const previewCandidate = parseExactLoopbackHttpOrigin(
    options.previewOrigin ?? env.AUTH_PREVIEW_ORIGIN,
  );
  if (
    previewCandidate &&
    requestUrl &&
    (requestUrl.protocol === 'http:' || requestUrl.protocol === 'https:') &&
    isLoopbackHost(requestUrl.hostname)
  ) {
    return previewCandidate;
  }

  if (options.siteOrigin) {
    try {
      const parsedSite = new URL(options.siteOrigin);
      if (parsedSite.protocol === 'https:') {
        return parsedSite.origin;
      }
    } catch {
      // Ignore invalid siteOrigin and fall through to request origin.
    }
  }

  return requestUrl ? requestUrl.origin : null;
}

async function dispatchEmail(
  options: StarterAuthOptions,
  env: StarterAuthEnv,
  request: Request,
  dispatch: AuthEmailDispatch,
  ctx?: ExecutionContextLike,
): Promise<void> {
  const reportFailure = (reason: string, status?: number) => {
    const info: AuthEmailDeliveryErrorInfo =
      status !== undefined
        ? { purpose: dispatch.purpose, reason, status }
        : { purpose: dispatch.purpose, reason };
    console.warn('[starter-auth] auth email delivery failed', info);
    options.onEmailDeliveryError?.(info);
  };

  const send = async () => {
    if (options.onSendAuthEmail) {
      await options.onSendAuthEmail(dispatch);
      return;
    }
    if (!hasResendConfig(env)) {
      reportFailure('misconfigured');
      return;
    }
    const siteOrigin = resolveEmailSiteOrigin(options, env, request);
    if (!siteOrigin) {
      reportFailure('misconfigured');
      return;
    }
    const result = await sendAuthEmailViaResendDetailed(dispatch, {
      apiKey: env.RESEND_API_KEY as string,
      from: env.AUTH_FROM_EMAIL as string,
      siteOrigin,
      siteName: options.siteName,
      fetchImpl: options.fetchImpl,
    });
    if (!result.ok) {
      reportFailure(result.reason ?? 'http_error', result.status);
    }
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
    } else if (result.retryVerification) {
      await dispatchEmail(
        options,
        env,
        request,
        {
          purpose: 'verify_email',
          email: result.retryVerification.email,
          memberId: result.retryVerification.memberId,
          displayName: result.retryVerification.displayName,
          token: result.retryVerification.token,
          expiresAt: result.retryVerification.expiresAt,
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

    if (auth.mfaRequired) {
      const pending = await issueMfaPendingCookie(
        env,
        auth.memberId,
        auth.passwordHash,
        resolveSecureCookies(request, options.secureCookies),
        getNow(),
      );
      if (!pending) {
        return jsonResponse({ error: 'unavailable' }, 503);
      }
      return jsonWithCookies(
        {
          ok: true,
          mode: 'mfa_required',
          mfa_required: true,
          methods: ['totp', 'recovery_code'],
          mfa_token: pending.token,
          mfa_token_version: pending.version,
          mfa_token_algorithm: pending.algorithm,
        },
        200,
        [pending.cookie],
      );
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

    if (resendVerification && member.email_verified_at === null && !hasEmailDelivery(env)) {
      return jsonResponse({ error: 'unavailable' }, 503);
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

  async function handlePasskeyList(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const { rpId } = resolveRpConfig(request, options);
    const rows = await listMemberPasskeys(db, member.id);
    return jsonResponse(
      {
        passkeys: rows.map(toSafePasskey),
        rp_id: rpId,
        user_id: encodeUserIdBase64Url(member.id),
      },
      200,
    );
  }

  async function handlePasskeyRegisterOptions(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/register/options`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const existing = await listMemberPasskeys(db, member.id);
    const creation = createRegistrationOptions({
      rpId,
      rpName: options.siteName || rpId,
      userId: member.id,
      userName: member.email,
      userDisplayName: member.display_name || member.email,
      requirePostQuantum: options.requirePostQuantumPasskeys,
      residentKey: 'required',
      userVerification: 'preferred',
      excludeCredentialIds: existing.map((k) => k.credential_id),
    });

    await createWebAuthnChallenge(db, {
      challenge: creation.challenge,
      memberId: member.id,
      ceremony: 'registration',
      rpId,
      expectedOrigin,
      requirePostQuantum: options.requirePostQuantumPasskeys,
      now: getNow(),
    });
    return jsonResponse({ options: creation }, 200);
  }

  async function handlePasskeyRegisterVerify(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/register/verify`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);
    const challenge = body.data['challenge'];
    const response = body.data['response'];
    const nicknameRaw = optionalString(body.data, 'nickname', 64);
    const nickname = nicknameRaw ? singleLine(nicknameRaw).slice(0, 64) || null : null;
    if (!isNonEmptyString(challenge) || !isRegistrationPayload(response)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const now = getNow();
    const challengeRow = await consumeWebAuthnChallenge(db, challenge, 'registration', now, member.id, {
      rpId,
      expectedOrigin,
    });
    if (!challengeRow || challengeRow.rp_id !== rpId || challengeRow.expected_origin !== expectedOrigin) {
      return jsonResponse({ error: 'invalid_challenge' }, 400);
    }

    const verified = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: challengeRow.expected_origin,
      expectedRpId: challengeRow.rp_id,
      requireUserVerification: false,
      requirePostQuantum: Boolean(options.requirePostQuantumPasskeys) || challengeRow.require_post_quantum === 1,
    });
    if (!verified.ok) return jsonResponse({ error: verified.code }, 400);

    try {
      await savePasskey(db, {
        credentialId: verified.credentialId,
        memberId: member.id,
        coseAlg: verified.coseAlg,
        publicKeyCose: verified.publicKeyCose,
        signCount: verified.signCount,
        aaguid: verified.aaguid,
        transports: verified.transports,
        backupEligible: verified.backupEligible,
        backupState: verified.backupState,
        nickname,
        now,
      });
    } catch {
      return jsonResponse({ error: 'conflict' }, 409);
    }

    return jsonResponse(
      {
        ok: true,
        credential_id: verified.credentialId,
        cose_alg: verified.coseAlg,
        post_quantum: verified.isPostQuantum,
      },
      201,
    );
  }

  async function handlePasskeyAuthenticateOptions(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/authenticate/options`);
    if (blocked) return blocked;

    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const reqOptions = createAuthenticationOptions({ rpId, userVerification: 'preferred' });
    await createWebAuthnChallenge(db, {
      challenge: reqOptions.challenge,
      memberId: null,
      ceremony: 'authentication',
      rpId,
      expectedOrigin,
      requirePostQuantum: options.requirePostQuantumPasskeys,
      now: getNow(),
    });
    return jsonResponse({ options: reqOptions }, 200);
  }

  async function handlePasskeyAuthenticateVerify(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/authenticate/verify`);
    if (blocked) return blocked;

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);
    const challenge = body.data['challenge'];
    const response = body.data['response'];
    if (!isNonEmptyString(challenge) || !isAuthenticationPayload(response)) {
      return jsonResponse({ error: 'invalid' }, 400);
    }

    const { rpId, expectedOrigin } = resolveRpConfig(request, options);
    const now = getNow();
    const challengeRow = await consumeWebAuthnChallenge(db, challenge, 'authentication', now, undefined, {
      rpId,
      expectedOrigin,
    });
    if (!challengeRow || challengeRow.rp_id !== rpId || challengeRow.expected_origin !== expectedOrigin) {
      return jsonResponse({ error: 'invalid_challenge' }, 400);
    }

    const passkey = await getPasskeyById(db, response.id);
    if (!passkey) return jsonResponse({ error: 'invalid_credentials' }, 401);
    const requirePq = Boolean(options.requirePostQuantumPasskeys) || challengeRow.require_post_quantum === 1;
    if (requirePq && !isPostQuantumCoseAlg(passkey.cose_alg)) {
      return jsonResponse({ error: 'POST_QUANTUM_REQUIRED' }, 401);
    }

    const verified = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: challengeRow.expected_origin,
      expectedRpId: challengeRow.rp_id,
      storedPublicKeyCose: passkey.public_key_cose,
      storedSignCount: passkey.sign_count,
      requireUserVerification: false,
    });
    if (!verified.ok) return jsonResponse({ error: verified.code }, 401);

    const updated = await updatePasskeySignCountAtomic(
      db,
      passkey.credential_id,
      verified.signCount,
      verified.backupState,
      now,
    );
    if (!updated) return jsonResponse({ error: 'SIGN_COUNT_REPLAY' }, 401);

    const memberRow = await db
      .prepare('SELECT * FROM community_members WHERE id = ?')
      .bind(passkey.member_id)
      .first<{
        id: string;
        email: string;
        password_hash: string | null;
        display_name: string | null;
        company: string | null;
        role: string | null;
        region: string | null;
        bio: string | null;
        website_url: string | null;
        linkedin_url: string | null;
        email_verified_at: string | null;
        consent_terms_at: string | null;
        consent_privacy_at: string | null;
        consent_version: string | null;
        resend_contact_id: string | null;
        resend_synced: number;
        resend_sync_status: string;
        resend_synced_at: string | null;
        created_at: string;
        updated_at: string;
        last_login_at: string | null;
      }>();
    if (!memberRow) return jsonResponse({ error: 'invalid_credentials' }, 401);

    const nowIso = now.toISOString();
    const session = await createMemberSession(db, memberRow.id, now, sessionTtl);
    await db
      .prepare('UPDATE community_members SET last_login_at = ?, updated_at = ? WHERE id = ?')
      .bind(nowIso, nowIso, memberRow.id)
      .run();

    let stepUpFields: { step_up_token: string; step_up_expires_at: string } | undefined;
    const pqSigning = await tryLoadSigningKeyring(env);
    if (pqSigning) {
      const issued = await issueStepUpToken(
        { memberId: memberRow.id, sessionTokenHash: session.tokenHash, method: 'passkey' },
        pqSigning.signingKey,
        { ttlSeconds: TOTP_STEP_UP_TTL_SECONDS, now },
      );
      stepUpFields = { step_up_token: issued.token, step_up_expires_at: issued.expiresAt };
    }

    return jsonWithCookies(
      {
        ok: true,
        member: toSafeMember({ ...memberRow, last_login_at: nowIso, updated_at: nowIso }),
        cose_alg: passkey.cose_alg,
        post_quantum: isPostQuantumCoseAlg(passkey.cose_alg),
        ...(stepUpFields ?? {}),
      },
      200,
      buildSessionCookieHeaders(session.token, cookieOptsFor(request)),
    );
  }

  async function handlePasskeyRename(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/rename`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);
    const credentialId = body.data['credential_id'];
    if (!isValidCredentialId(credentialId)) return jsonResponse({ error: 'invalid' }, 400);
    const nickRes = optionalNullableString(body.data, 'nickname', 64);
    if (!nickRes.ok || nickRes.value === undefined) return jsonResponse({ error: 'invalid' }, 400);
    const nickname = nickRes.value === null ? null : singleLine(nickRes.value).slice(0, 64) || null;

    const nowIso = getNow().toISOString();
    const res = await db
      .prepare('UPDATE member_passkeys SET nickname = ?, updated_at = ? WHERE credential_id = ? AND member_id = ?')
      .bind(nickname, nowIso, credentialId, member.id)
      .run();
    if ((res.meta.changes ?? 0) === 0) return jsonResponse({ error: 'not_found' }, 404);
    return jsonResponse({ ok: true, credential_id: credentialId, nickname }, 200);
  }

  async function handlePasskeyDelete(
    request: Request,
    env: StarterAuthEnv,
    pathCredentialId?: string,
  ): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/passkey/delete`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    let credentialId: unknown = pathCredentialId;
    if (credentialId === undefined) {
      const body = await readJsonBodyCapped(request, maxJsonBytes);
      if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);
      credentialId = body.data['credential_id'];
    }
    if (!isValidCredentialId(credentialId)) return jsonResponse({ error: 'invalid' }, 400);

    const deleted = await deletePasskeyWithLockoutGuard(db, member.id, credentialId, {
      allowEmailMagicLinkFallback: true,
      allowOAuthAsFallback: true,
      allowTotpAsFallback: true,
      requirePostQuantum: options.requirePostQuantumPasskeys,
    });
    if (!deleted.ok) {
      return jsonResponse({ error: deleted.code }, deleted.code === 'not_found' ? 404 : 409);
    }
    return jsonResponse({ ok: true, deleted: deleted.deleted }, 200);
  }

  async function handleTotpStatus(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const [factor, remaining, totalRow, kemKeys, sigKeys] = await Promise.all([
      db
        .prepare('SELECT algorithm, digits, period, verified_at FROM member_totp_factors WHERE member_id = ?')
        .bind(member.id)
        .first<{ algorithm: string; digits: number; period: number; verified_at: string | null }>(),
      countRemainingRecoveryCodes(db, member.id),
      db
        .prepare('SELECT COUNT(*) AS cnt FROM member_recovery_codes WHERE member_id = ?')
        .bind(member.id)
        .first<{ cnt: number }>(),
      tryLoadKemKeyring(env),
      tryLoadSigningKeyring(env),
    ]);

    return jsonResponse(
      {
        configured: kemKeys !== null,
        enabled: factor !== null && factor.verified_at !== null,
        pending: factor !== null && factor.verified_at === null,
        verified_at: factor?.verified_at ?? null,
        algorithm: factor?.algorithm ?? null,
        digits: factor?.digits ?? null,
        period: factor?.period ?? null,
        recovery_codes_remaining: remaining,
        recovery_codes_total: Number(totalRow?.cnt ?? 0),
        pq_token_signing: sigKeys !== null,
      },
      200,
    );
  }

  async function handleTotpEnroll(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/enroll`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);
    if (
      await isRateLimited(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
        failClosed: rateLimitFailClosed,
      })
    ) {
      return jsonResponse({ error: 'rate-limit' }, 429, { 'Retry-After': '60' });
    }

    const kem = await tryLoadKemKeyring(env);
    if (!kem) return jsonResponse({ error: 'unavailable' }, 503);

    const existing = await db
      .prepare('SELECT verified_at FROM member_totp_factors WHERE member_id = ?')
      .bind(member.id)
      .first<{ verified_at: string | null }>();
    if (existing?.verified_at !== null && existing?.verified_at !== undefined) {
      return jsonResponse({ error: 'already_enrolled' }, 409);
    }

    const { rpId } = resolveRpConfig(request, options);
    const enrolled = await enrollEncryptedTotp({
      memberId: member.id,
      accountName: member.email,
      issuer: options.siteName || rpId,
      recipient: kem.recipient,
      algorithm: 'SHA-1',
      digits: 6,
      period: 30,
    });

    const nowIso = getNow().toISOString();
    const res = await db
      .prepare(
        `INSERT INTO member_totp_factors
           (member_id, encrypted_secret, algorithm, digits, period, verified_at, last_used_step, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?)
         ON CONFLICT(member_id) DO UPDATE SET
           encrypted_secret = excluded.encrypted_secret,
           algorithm = excluded.algorithm,
           digits = excluded.digits,
           period = excluded.period,
           verified_at = NULL,
           last_used_step = NULL,
           updated_at = excluded.updated_at
         WHERE member_totp_factors.verified_at IS NULL`,
      )
      .bind(member.id, enrolled.encryptedSecret, enrolled.algorithm, enrolled.digits, enrolled.period, nowIso, nowIso)
      .run();
    if ((res.meta.changes ?? 0) === 0) {
      return jsonResponse({ error: 'already_enrolled' }, 409);
    }

    return jsonResponse(
      {
        ok: true,
        secret: enrolled.secretBase32,
        otpauth_uri: enrolled.otpauthUri,
        algorithm: enrolled.algorithm,
        digits: enrolled.digits,
        period: enrolled.period,
      },
      201,
    );
  }

  async function handleTotpConfirm(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/confirm`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);
    if (
      await isRateLimited(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
        failClosed: rateLimitFailClosed,
      })
    ) {
      return jsonResponse({ error: 'rate-limit' }, 429, { 'Retry-After': '60' });
    }

    const kem = await tryLoadKemKeyring(env);
    if (!kem || !env.PASSWORD_PEPPER) return jsonResponse({ error: 'unavailable' }, 503);

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);
    const rawCode = body.data['code'];
    if (typeof rawCode !== 'string') return jsonResponse({ error: 'invalid' }, 400);
    const code = rawCode.trim();
    if (code.length === 0 || code.length > 32) return jsonResponse({ error: 'invalid' }, 400);

    const now = getNow();
    const result = await confirmPendingMemberTotpWithRecoveryCodes(db, {
      memberId: member.id,
      code,
      pepper: env.PASSWORD_PEPPER,
      keyring: kem.keyring,
      recoveryCodeCount: 10,
      timestampSeconds: Math.floor(now.getTime() / 1000),
      now,
    });
    if (!result.confirmed) {
      const status = result.code === 'not_enrolled' ? 404 : result.code === 'already_verified' ? 409 : 400;
      return jsonResponse({ error: result.code }, status);
    }

    return jsonResponse(
      {
        ok: true,
        verified: true,
        recovery_codes: result.recoveryCodes,
        remaining_recovery_codes: result.recoveryCodes.length,
      },
      200,
    );
  }

  async function verifyFactorForMember(
    db: D1LikeDatabase,
    env: StarterAuthEnv,
    memberId: string,
    payload: Record<string, unknown>,
    now: Date,
  ): Promise<
    | { ok: true; method: 'totp' }
    | { ok: true; method: 'recovery_code'; remaining: number }
    | { ok: false; status: number; code: string }
  > {
    const hasCode = Object.prototype.hasOwnProperty.call(payload, 'code') && payload['code'] !== undefined;
    const hasRecovery =
      Object.prototype.hasOwnProperty.call(payload, 'recovery_code') && payload['recovery_code'] !== undefined;
    if (hasCode === hasRecovery) {
      return { ok: false, status: 400, code: 'invalid' };
    }

    if (hasCode) {
      const rawCode = payload['code'];
      if (typeof rawCode !== 'string') return { ok: false, status: 400, code: 'invalid' };
      const code = rawCode.trim();
      if (code.length === 0 || code.length > 32) return { ok: false, status: 400, code: 'invalid' };
      const kem = await tryLoadKemKeyring(env);
      if (!kem) return { ok: false, status: 503, code: 'unavailable' };
      const verified = await verifyMemberTotp(db, {
        memberId,
        code,
        keyring: kem.keyring,
        timestampSeconds: Math.floor(now.getTime() / 1000),
        now,
      });
      if (!verified.valid) return { ok: false, status: 401, code: 'invalid_code' };
      return { ok: true, method: 'totp' };
    }

    const rawRecovery = payload['recovery_code'];
    if (typeof rawRecovery !== 'string') return { ok: false, status: 400, code: 'invalid' };
    const recoveryCode = rawRecovery.trim();
    if (recoveryCode.length === 0 || recoveryCode.length > 64) return { ok: false, status: 400, code: 'invalid' };
    if (!env.PASSWORD_PEPPER) return { ok: false, status: 503, code: 'unavailable' };
    const redeemed = await redeemMemberRecoveryCode(db, memberId, recoveryCode, env.PASSWORD_PEPPER, now);
    if (!redeemed) return { ok: false, status: 401, code: 'invalid_code' };
    const remaining = await countRemainingRecoveryCodes(db, memberId);
    return { ok: true, method: 'recovery_code', remaining };
  }

  async function handleTotpVerify(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/verify`);
    if (blocked) return blocked;

    const now = getNow();
    const hasMfaHeader = request.headers.has(MFA_PENDING_HEADER);
    const pending = hasMfaHeader ? await verifyMfaPendingCookie(request, env, now) : null;
    if (hasMfaHeader && !pending) {
      return jsonWithCookies({ error: 'unauthorized' }, 401, [
        buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies)),
      ]);
    }
    const sessionMember = pending ? null : await readSessionMember(db, request, { now, cookieName: sessionCookieName });
    if (!sessionMember && !pending) return jsonResponse({ error: 'unauthorized' }, 401);

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);

    if (sessionMember) {
      if (
        await isRateLimited(env.AUTH_RATE_LIMIT, `member:${sessionMember.id}:${prefix}/verify`, {
          failClosed: rateLimitFailClosed,
        })
      ) {
        return jsonResponse({ error: 'rate-limit' }, 429, { 'Retry-After': '60' });
      }
      const check = await verifyFactorForMember(db, env, sessionMember.id, body.data, now);
      if (!check.ok) return jsonResponse({ error: check.code }, check.status);

      let stepUpFields: { step_up_token: string; step_up_expires_at: string } | undefined;
      const pqSigning = await tryLoadSigningKeyring(env);
      if (pqSigning) {
        const issued = await issueStepUpToken(
          { memberId: sessionMember.id, sessionTokenHash: sessionMember.token_hash, method: check.method },
          pqSigning.signingKey,
          { ttlSeconds: TOTP_STEP_UP_TTL_SECONDS, now },
        );
        stepUpFields = { step_up_token: issued.token, step_up_expires_at: issued.expiresAt };
      }

      return jsonResponse(
        {
          ok: true,
          method: check.method,
          ...(check.method === 'recovery_code' ? { remaining_recovery_codes: check.remaining } : {}),
          ...(stepUpFields ?? {}),
        },
        200,
      );
    }

    // Pending MFA login flow via cs_mfa_pending cookie.
    const pendingMember = await db
      .prepare('SELECT * FROM community_members WHERE id = ?')
      .bind(pending!.memberId)
      .first<{
        id: string;
        email: string;
        password_hash: string | null;
        display_name: string | null;
        company: string | null;
        role: string | null;
        region: string | null;
        bio: string | null;
        website_url: string | null;
        linkedin_url: string | null;
        email_verified_at: string | null;
        consent_terms_at: string | null;
        consent_privacy_at: string | null;
        consent_version: string | null;
        resend_contact_id: string | null;
        resend_synced: number;
        resend_sync_status: string;
        resend_synced_at: string | null;
        created_at: string;
        updated_at: string;
        last_login_at: string | null;
      }>();
    if (!pendingMember || !pendingMember.password_hash || pendingMember.email_verified_at === null) {
      return jsonWithCookies({ error: 'unauthorized' }, 401, [
        buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies)),
      ]);
    }
    const enc = new TextEncoder();
    const currentPwFp = (await sha256Hex(pendingMember.password_hash)).slice(0, 24);
    if (!constantTimeEqual(enc.encode(currentPwFp), enc.encode(pending!.pwFp))) {
      return jsonWithCookies({ error: 'unauthorized' }, 401, [
        buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies)),
      ]);
    }
    if (
      await isRateLimited(env.AUTH_RATE_LIMIT, `member:${pendingMember.id}:${prefix}/verify`, {
        failClosed: rateLimitFailClosed,
      })
    ) {
      return jsonResponse({ error: 'rate-limit' }, 429, { 'Retry-After': '60' });
    }

    const check = await verifyFactorForMember(db, env, pendingMember.id, body.data, now);
    if (!check.ok) return jsonResponse({ error: check.code }, check.status);

    const nowIso = now.toISOString();
    const session = await createMemberSession(db, pendingMember.id, now, sessionTtl);
    await db
      .prepare('UPDATE community_members SET last_login_at = ?, updated_at = ? WHERE id = ?')
      .bind(nowIso, nowIso, pendingMember.id)
      .run();

    const clearPending = buildClearMfaPendingCookie(resolveSecureCookies(request, options.secureCookies));
    return jsonWithCookies(
      {
        ok: true,
        method: check.method,
        member: toSafeMember({ ...pendingMember, last_login_at: nowIso, updated_at: nowIso }),
        ...(check.method === 'recovery_code' ? { remaining_recovery_codes: check.remaining } : {}),
      },
      200,
      [clearPending, ...buildSessionCookieHeaders(session.token, cookieOptsFor(request))],
    );
  }

  async function handleTotpRotateRecoveryCodes(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/recovery-codes/rotate`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);
    if (!env.PASSWORD_PEPPER) return jsonResponse({ error: 'unavailable' }, 503);
    if (
      await isRateLimited(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
        failClosed: rateLimitFailClosed,
      })
    ) {
      return jsonResponse({ error: 'rate-limit' }, 429, { 'Retry-After': '60' });
    }

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);
    const now = getNow();
    const check = await verifyFactorForMember(db, env, member.id, body.data, now);
    if (!check.ok) return jsonResponse({ error: check.code }, check.status);

    const recoveryCodes = await replaceVerifiedMemberRecoveryCodes(db, member.id, env.PASSWORD_PEPPER, {
      count: 10,
      now,
    });
    if (!recoveryCodes) return jsonResponse({ error: 'totp_not_enabled' }, 404);
    return jsonResponse(
      { ok: true, recovery_codes: recoveryCodes, remaining_recovery_codes: recoveryCodes.length },
      200,
    );
  }

  async function handleTotpDisable(request: Request, env: StarterAuthEnv): Promise<Response> {
    const db = requireDb(env);
    if (db instanceof Response) return db;
    const blocked = await guardMutation(request, env, `${prefix}/totp/disable`);
    if (blocked) return blocked;
    const member = await readSessionMember(db, request, { now: getNow(), cookieName: sessionCookieName });
    if (!member) return jsonResponse({ error: 'unauthorized' }, 401);

    const factor = await db
      .prepare('SELECT verified_at FROM member_totp_factors WHERE member_id = ?')
      .bind(member.id)
      .first<{ verified_at: string | null }>();
    if (!factor) return jsonResponse({ error: 'not_found' }, 404);

    // Pending (unverified) enrollments can be canceled atomically without a code.
    if (factor.verified_at === null) {
      const [delFactor] = await db.batch([
        db.prepare('DELETE FROM member_totp_factors WHERE member_id = ? AND verified_at IS NULL').bind(member.id),
        db
          .prepare(
            'DELETE FROM member_recovery_codes WHERE member_id = ? AND NOT EXISTS (SELECT 1 FROM member_totp_factors WHERE member_id = ?)',
          )
          .bind(member.id, member.id),
      ]);
      if ((delFactor?.meta.changes ?? 0) === 0) {
        return jsonResponse({ error: 'already_verified' }, 409);
      }
      return jsonResponse({ ok: true, disabled: true }, 200);
    }

    const body = await readJsonBodyCapped(request, maxJsonBytes);
    if (!body.ok || !isPlainObject(body.data)) return jsonResponse({ error: 'invalid' }, 400);
    if (
      await isRateLimited(env.AUTH_RATE_LIMIT, `member:${member.id}:${prefix}/verify`, {
        failClosed: rateLimitFailClosed,
      })
    ) {
      return jsonResponse({ error: 'rate-limit' }, 429, { 'Retry-After': '60' });
    }
    const check = await verifyFactorForMember(db, env, member.id, body.data, getNow());
    if (!check.ok) return jsonResponse({ error: check.code }, check.status);

    const disabled = await disableMemberTotpWithLockoutGuard(db, member.id, {
      allowEmailMagicLinkFallback: true,
      allowPasskeyAsFallback: true,
      allowOAuthAsFallback: true,
    });
    if (!disabled.ok) {
      return jsonResponse({ error: disabled.code }, disabled.code === 'not_found' ? 404 : 409);
    }
    return jsonResponse({ ok: true, disabled: true }, 200);
  }

  async function dispatchAuthRoute(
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
    if (pathname === '/api/auth/passkey/list') {
      if (request.method !== 'GET') return methodNotAllowed('GET');
      return await handlePasskeyList(request, env);
    }
    if (pathname === '/api/auth/passkey/register/options') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handlePasskeyRegisterOptions(request, env);
    }
    if (pathname === '/api/auth/passkey/register/verify') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handlePasskeyRegisterVerify(request, env);
    }
    if (pathname === '/api/auth/passkey/authenticate/options') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handlePasskeyAuthenticateOptions(request, env);
    }
    if (pathname === '/api/auth/passkey/authenticate/verify') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handlePasskeyAuthenticateVerify(request, env);
    }
    if (pathname === '/api/auth/passkey/rename') {
      if (request.method !== 'PATCH') return methodNotAllowed('PATCH');
      return await handlePasskeyRename(request, env);
    }
    if (pathname === '/api/auth/passkey/delete') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handlePasskeyDelete(request, env);
    }
    if (pathname.startsWith('/api/auth/passkey/') && pathname.slice('/api/auth/passkey/'.length).indexOf('/') === -1) {
      if (request.method !== 'DELETE') return methodNotAllowed('DELETE');
      let credId: string;
      try {
        credId = decodeURIComponent(pathname.slice('/api/auth/passkey/'.length));
      } catch {
        return jsonResponse({ error: 'invalid' }, 400);
      }
      return await handlePasskeyDelete(request, env, credId);
    }
    if (pathname === '/api/auth/totp/status') {
      if (request.method !== 'GET') return methodNotAllowed('GET');
      return await handleTotpStatus(request, env);
    }
    if (pathname === '/api/auth/totp/enroll') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleTotpEnroll(request, env);
    }
    if (pathname === '/api/auth/totp/confirm') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleTotpConfirm(request, env);
    }
    if (pathname === '/api/auth/totp/verify') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleTotpVerify(request, env);
    }
    if (pathname === '/api/auth/totp/recovery-codes/rotate') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleTotpRotateRecoveryCodes(request, env);
    }
    if (pathname === '/api/auth/totp/disable') {
      if (request.method !== 'POST') return methodNotAllowed('POST');
      return await handleTotpDisable(request, env);
    }
    if (pathname === '/api/auth/totp') {
      if (request.method !== 'DELETE') return methodNotAllowed('DELETE');
      return await handleTotpDisable(request, env);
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

  async function handleRequest(
    request: Request,
    env: StarterAuthEnv,
    ctx?: ExecutionContextLike,
  ): Promise<Response | null> {
    const res = await dispatchAuthRoute(request, env, ctx);
    return res ? withPqTlsObservation(request, res) : null;
  }

  return {
    handleJoin,
    handleLogin,
    handleVerify,
    handleLogout,
    handleMe,
    handleReset,
    handlePasskeyList,
    handlePasskeyRegisterOptions,
    handlePasskeyRegisterVerify,
    handlePasskeyAuthenticateOptions,
    handlePasskeyAuthenticateVerify,
    handlePasskeyRename,
    handlePasskeyDelete,
    handleTotpStatus,
    handleTotpEnroll,
    handleTotpConfirm,
    handleTotpVerify,
    handleTotpRotateRecoveryCodes,
    handleTotpDisable,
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
