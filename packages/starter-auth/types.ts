/**
 * Structural Cloudflare D1, rate-limiting, member, Turnstile, and handler types
 * for `@colorado-startups/webseidon` opt-in `--with-auth` starters.
 *
 * Compatible with `@colorado-startups/post-quantum-encrypted-logins/cloudflare-d1`.
 * Zero runtime dependencies and zero `node:*` imports.
 */

export interface D1LikeMeta {
  changes?: number;
}

export interface D1LikeResult<T = unknown> {
  success?: boolean;
  results?: T[];
  meta: D1LikeMeta;
}

export interface D1LikePreparedStatement {
  bind(...values: unknown[]): D1LikePreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1LikeResult<T>>;
  all<T = Record<string, unknown>>(): Promise<D1LikeResult<T>>;
}

export interface D1LikeDatabase {
  prepare(query: string): D1LikePreparedStatement;
  batch<T = unknown>(statements: D1LikePreparedStatement[]): Promise<D1LikeResult<T>[]>;
}

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

export type AuthTokenPurpose = 'verify_email' | 'magic_login' | 'password_reset';
export type ProfileVisibility = 'private' | 'community';

export interface MemberRow {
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
}

export interface SafeMember {
  id: string;
  email: string;
  display_name: string | null;
  company: string | null;
  role: string | null;
  region: string | null;
  bio: string | null;
  website_url: string | null;
  linkedin_url: string | null;
  email_verified: boolean;
  email_verified_at: string | null;
  has_password: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface SessionMember extends MemberRow {
  token_hash: string;
  session_expires_at: string;
}

export interface MemberPreferencesPayload {
  newsletter_opt_in: boolean;
  product_updates_opt_in: boolean;
  events_opt_in: boolean;
  profile_visibility: ProfileVisibility;
  reopted_in_at: string | null;
  suppressed: boolean;
  updated_at: string;
}

export interface MemberSettingsPayload {
  email: string;
  display_name: string | null;
  profile_visibility: ProfileVisibility;
  has_password: boolean;
  email_verified: boolean;
  email_verified_at: string | null;
  resend_sync_status: string;
  created_at: string;
  last_login_at: string | null;
}

export interface LinkedOAuthIdentity {
  id: string;
  provider: string;
  username: string | null;
  email: string | null;
  email_verified: boolean;
  ai_client_id: string | null;
  created_at: string;
  last_used_at: string | null;
}

export interface MemberQuestRow {
  quest_id: string;
  completed_at: string;
}

export interface MemberSessionSummary {
  session_id: string;
  is_current: boolean;
  created_at: string;
  expires_at: string;
  last_seen_at: string;
}

export interface JoinMemberInput {
  email: string;
  password?: string | undefined;
  displayName?: string | null | undefined;
  company?: string | null | undefined;
  role?: string | null | undefined;
  region?: string | null | undefined;
  websiteUrl?: string | null | undefined;
  linkedinUrl?: string | null | undefined;
  newsletterOptIn?: boolean | undefined;
  consentTerms?: boolean | undefined;
  consentPrivacy?: boolean | undefined;
  consentVersion?: string | undefined;
  sourceChannel?: string | undefined;
  sourceDetail?: string | null | undefined;
  completedQuests?: readonly string[] | undefined;
}

export type JoinMemberResult =
  | {
      created: true;
      neutral: false;
      memberId: string;
      email: string;
      displayName: string | null;
      suppressed: boolean;
      newsletterOptIn: boolean;
      tokenPurpose: 'verify_email' | 'magic_login';
      token: string;
      tokenExpiresAt: string;
    }
  | {
      created: false;
      neutral: true;
      retryVerification?:
        | {
            memberId: string;
            email: string;
            displayName: string | null;
            token: string;
            expiresAt: string;
          }
        | undefined;
    };

export interface AuthEmailDeliveryResult {
  ok: boolean;
  status?: number | undefined;
  reason?: 'http_error' | 'network_error' | 'misconfigured' | undefined;
}

export interface AuthEmailDeliveryErrorInfo {
  purpose: AuthTokenPurpose;
  reason: string;
  status?: number | undefined;
}

export interface AuthEmailDispatch {
  purpose: AuthTokenPurpose;
  email: string;
  memberId: string;
  displayName: string | null;
  token: string;
  expiresAt: string;
}

export type TurnstileVerifier = (
  token: string,
  secret: string | undefined,
  ip: string | null,
) => Promise<boolean>;

export interface StarterAuthEnv {
  DB?: D1LikeDatabase | undefined;
  PASSWORD_PEPPER?: string | undefined;
  RESEND_API_KEY?: string | undefined;
  AUTH_FROM_EMAIL?: string | undefined;
  AUTH_PREVIEW_ORIGIN?: string | undefined;
  AUTH_RATE_LIMIT?: RateLimitBinding | undefined;
  TURNSTILE_SECRET_KEY?: string | undefined;
  TURNSTILE_SITE_KEY?: string | undefined;
  PQ_KEM_PRIVATE_SEED?: string | undefined;
  PQ_KEM_KEY_ID?: string | undefined;
  PQ_SIGNING_PRIVATE_SEED?: string | undefined;
  PQ_SIGNING_KEY_ID?: string | undefined;
  ASSETS?: { fetch: (req: Request) => Promise<Response> } | undefined;
  OPENAI_APPS_CHALLENGE?: string | undefined;
}

export interface StarterAuthOptions {
  /** Base path used in rate-limit keys. Defaults to "/api/auth". */
  routePrefix?: string | undefined;
  /** Session lifetime in seconds. Defaults to 30 days (2,592,000s). */
  sessionTtlSeconds?: number | undefined;
  /** Single-use auth token lifetime in seconds. Defaults to 1 hour (3,600s). */
  tokenTtlSeconds?: number | undefined;
  /** Consent version recorded on join. Defaults to "2026-12-27". */
  consentVersion?: string | undefined;
  /** Site origin used when building outbound verification/login/reset URLs. */
  siteOrigin?: string | undefined;
  /** Optional local loopback origin override for Wrangler dev/preview emails. */
  previewOrigin?: string | undefined;
  /** Site display name used in outbound email subjects and bodies. */
  siteName?: string | undefined;
  /** Optional WebAuthn Relying Party ID override (defaults to request/site hostname). */
  rpId?: string | undefined;
  /** Require post-quantum ML-DSA passkeys only (defaults to false for EdDSA/ES256 fallback). */
  requirePostQuantumPasskeys?: boolean | undefined;
  /** Host-only cookie names. Defaults to { session: "cs_session", loggedInHint: "cs_logged_in" }. */
  sessionCookieName?: string | undefined;
  loggedInCookieName?: string | undefined;
  /** Override cookie Secure flag; defaults to true for HTTPS and false for HTTP loopback. */
  secureCookies?: boolean | undefined;
  /** Maximum JSON request body size in bytes. Defaults to 16,384. */
  maxJsonBytes?: number | undefined;
  /** Set true to fail closed (429) if the rate limiter throws. Defaults to false. */
  rateLimitFailClosed?: boolean | undefined;
  /** Time provider for deterministic tests. */
  now?: (() => Date) | undefined;
  /** Optional custom fetch implementation for outbound email calls in tests. */
  fetchImpl?: typeof fetch | undefined;
  /** Optional custom Turnstile verifier for deterministic tests. */
  verifyTurnstile?: TurnstileVerifier | undefined;
  /** Outbound email hook; raw tokens are never returned in HTTP responses. */
  onSendAuthEmail?: ((dispatch: AuthEmailDispatch) => Promise<void> | void) | undefined;
  /** Optional sanitized delivery error hook (never receives API key, email, or token). */
  onEmailDeliveryError?: ((info: AuthEmailDeliveryErrorInfo) => void) | undefined;
}
