/**
 * HTTP security primitives for opt-in Webseidon D1 authentication routes:
 * host-only session cookies, same-origin CSRF checks, rate limiting,
 * capped JSON parsing, normalization, SHA-256 token hashing, and fail-closed
 * Turnstile verification.
 */

import { bytesToBase64Url } from './password.ts';
import type { AuthEmailDeliveryResult, AuthEmailDispatch, RateLimitBinding } from './types.ts';

export const HOST_ONLY_COOKIES = {
  session: 'cs_session',
  loggedInHint: 'cs_logged_in',
} as const;

export const SESSION_TTL_SECONDS = 2_592_000; // 30 days
export const AUTH_TOKEN_TTL_SECONDS = 3_600; // 1 hour
export const MAX_AUTH_JSON_BYTES = 16 * 1024;
export const DEFAULT_CONSENT_VERSION = '2026-12-27';

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 8_000;
const TURNSTILE_SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const COOKIE_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const EMAIL_PATTERN = /^[^\s@<>(),;:\\"[\]]+@[^\s@<>(),;:\\"[\]]+\.[^\s@<>(),;:\\"[\]]{2,}$/;

const SECURITY_RESPONSE_HEADERS: Readonly<Record<string, string>> = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cache-Control': 'no-store',
};

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export interface CookieOptions {
  sessionCookieName?: string | undefined;
  loggedInCookieName?: string | undefined;
  maxAgeSeconds?: number | undefined;
  secure?: boolean | undefined;
}

export function singleLine(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeEmail(raw: string): string {
  return singleLine(raw).toLowerCase();
}

export function isValidEmail(email: string): boolean {
  if (email.length === 0 || email.length > 254) return false;
  if (/[\s\u0000-\u001f\u007f]/.test(email)) return false;
  return EMAIL_PATTERN.test(email);
}

/** Validates an http/https URL string as text only. Never fetches it. */
export function isSafeHttpUrl(raw: string): boolean {
  if (!raw || raw.length > 300 || /[\s\u0000-\u001f\u007f]/.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(text));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return hex;
}

export function generateOpaqueToken(byteLength = 32): string {
  if (!Number.isInteger(byteLength) || byteLength < 16 || byteLength > 128) {
    throw new Error('Token byteLength must be an integer between 16 and 128');
  }
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

function hasDangerousKeys(root: unknown): boolean {
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== 'object') continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
      continue;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) return true;
      stack.push((current as Record<string, unknown>)[key]);
    }
  }
  return false;
}

export async function readBodyCapped(
  request: Request,
  maxBytes: number = MAX_AUTH_JSON_BYTES,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!Number.isInteger(maxBytes) || maxBytes <= 0) return null;
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) return null;
  }
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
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

export async function readJsonBodyCapped(
  request: Request,
  maxBytes: number = MAX_AUTH_JSON_BYTES,
  options?: { allowEmpty?: boolean | undefined },
): Promise<{ ok: true; data: unknown } | { ok: false }> {
  const bytes = await readBodyCapped(request, maxBytes);
  if (!bytes) return { ok: false };
  try {
    const rawText = textDecoder.decode(bytes);
    if (options?.allowEmpty && rawText.trim().length === 0) {
      return { ok: true, data: {} };
    }
    const data: unknown = JSON.parse(rawText);
    if (hasDangerousKeys(data)) return { ok: false };
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

/**
 * Enforces same-origin CSRF protection using `Sec-Fetch-Site` and `Origin`.
 */
export function checkSameOriginCsrf(request: Request): boolean {
  let reqOrigin: string;
  try {
    reqOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }

  const secFetchSite = request.headers.get('Sec-Fetch-Site')?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin') {
    return false;
  }

  const origin = request.headers.get('Origin')?.trim();
  if (origin) {
    try {
      return new URL(origin).origin === reqOrigin;
    } catch {
      return false;
    }
  }

  return secFetchSite === 'same-origin';
}

function assertSafeCookieName(name: string): string {
  if (!COOKIE_NAME_PATTERN.test(name)) {
    throw new Error('Invalid cookie name');
  }
  return name;
}

/**
 * Builds host-only `Set-Cookie` headers (`cs_session` HttpOnly + `cs_logged_in=1`
 * presence hint). Never sets `Domain=` so cookies never cross subdomains or tenants.
 */
export function buildSessionCookieHeaders(token: string, options?: CookieOptions): string[] {
  if (!token || /[\s;\u0000-\u001f\u007f]/.test(token)) {
    throw new Error('Invalid session cookie token');
  }
  const sessionName = assertSafeCookieName(options?.sessionCookieName ?? HOST_ONLY_COOKIES.session);
  const hintName = assertSafeCookieName(options?.loggedInCookieName ?? HOST_ONLY_COOKIES.loggedInHint);
  const maxAge = options?.maxAgeSeconds ?? SESSION_TTL_SECONDS;
  if (!Number.isInteger(maxAge) || maxAge < 0) {
    throw new Error('maxAgeSeconds must be a non-negative integer');
  }
  const secureFlag = options?.secure === false ? '' : '; Secure';
  return [
    `${sessionName}=${token}; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=${maxAge}`,
    `${hintName}=1; Path=/${secureFlag}; SameSite=Lax; Max-Age=${maxAge}`,
  ];
}

export function buildClearSessionCookieHeaders(options?: CookieOptions): string[] {
  const sessionName = assertSafeCookieName(options?.sessionCookieName ?? HOST_ONLY_COOKIES.session);
  const hintName = assertSafeCookieName(options?.loggedInCookieName ?? HOST_ONLY_COOKIES.loggedInHint);
  const secureFlag = options?.secure === false ? '' : '; Secure';
  return [
    `${sessionName}=; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=0`,
    `${hintName}=; Path=/${secureFlag}; SameSite=Lax; Max-Age=0`,
  ];
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      const value = part.slice(eq + 1).trim();
      return value.length > 0 ? value : null;
    }
  }
  return null;
}

export function jsonResponse(body: unknown, status: number, extra?: HeadersInit): Response {
  const headers = new Headers(extra);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export function jsonWithCookies(
  body: unknown,
  status: number,
  cookies: readonly string[],
  extra?: HeadersInit,
): Response {
  const headers = new Headers(extra);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(SECURITY_RESPONSE_HEADERS)) {
    headers.set(k, v);
  }
  for (const cookie of cookies) {
    headers.append('Set-Cookie', cookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Builds a per-IP, per-route rate limit key. The IP is transient and never stored in D1.
 */
export function buildRateLimitKey(request: Request, routePath: string): string {
  const ip = request.headers.get('CF-Connecting-IP')?.trim() || 'unknown';
  return `${ip}:${routePath}`;
}

export async function isRateLimited(
  limiter: RateLimitBinding | undefined,
  key: string,
  options?: { failClosed?: boolean | undefined },
): Promise<boolean> {
  if (!limiter) return false;
  try {
    const { success } = await limiter.limit({ key });
    return !success;
  } catch {
    return options?.failClosed === true;
  }
}

export function createMemoryRateLimiter(options: {
  limit: number;
  windowMs: number;
  now?: (() => number) | undefined;
}): RateLimitBinding {
  const now = options.now ?? (() => Date.now());
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return {
    async limit({ key }: { key: string }): Promise<{ success: boolean }> {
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
    },
  };
}

/**
 * Fail-closed Cloudflare Turnstile siteverify check.
 * Returns false on missing token/secret, network failure, or non-true success.
 */
export async function verifyTurnstile(
  token: string,
  secret: string | undefined,
  ip: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!token || !secret) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetchImpl(TURNSTILE_SITEVERIFY, { method: 'POST', body });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/**
 * Zero-dependency Resend HTTP API sender for verification, magic-link, and
 * password-reset emails. Returns a sanitized delivery result and never logs
 * API keys, recipient emails, response bodies, or raw tokens.
 */
export async function sendAuthEmailViaResendDetailed(
  dispatch: AuthEmailDispatch,
  config: {
    apiKey: string;
    from: string;
    siteOrigin: string;
    siteName?: string | undefined;
    fetchImpl?: typeof fetch | undefined;
  },
): Promise<AuthEmailDeliveryResult> {
  const apiKey = config.apiKey.trim();
  const from = config.from.trim();
  if (!apiKey || !from) return { ok: false, reason: 'misconfigured' };

  const cleanOrigin = config.siteOrigin.replace(/\/+$/, '');
  const param =
    dispatch.purpose === 'verify_email'
      ? 'verify'
      : dispatch.purpose === 'magic_login'
        ? 'magic'
        : 'reset';
  const link = `${cleanOrigin}/account/?${param}=${encodeURIComponent(dispatch.token)}`;
  const siteLabel = singleLine(config.siteName || 'Account').slice(0, 80) || 'Account';

  const subject =
    dispatch.purpose === 'verify_email'
      ? `Verify your email for ${siteLabel}`
      : dispatch.purpose === 'magic_login'
        ? `Your one-time sign-in link for ${siteLabel}`
        : `Reset your password for ${siteLabel}`;
  const greeting = dispatch.displayName ? `Hi ${singleLine(dispatch.displayName)},` : 'Hello,';
  const actionLine =
    dispatch.purpose === 'verify_email'
      ? 'Confirm your email address to activate your account:'
      : dispatch.purpose === 'magic_login'
        ? 'Use this one-time link to sign in:'
        : 'Use this one-time link to set a new password:';
  const text = `${greeting}\n\n${actionLine}\n${link}\n\nThis link expires at ${dispatch.expiresAt}. If you did not request it, you can ignore this email.\n`;

  try {
    const fetchFn = config.fetchImpl ?? fetch;
    const res = await fetchFn(RESEND_EMAILS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [dispatch.email],
        subject,
        text,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });
    if (res.ok) return { ok: true, status: res.status };
    res.body?.cancel().catch(() => {});
    return { ok: false, status: res.status, reason: 'http_error' };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}

/**
 * Backward-compatible boolean wrapper around `sendAuthEmailViaResendDetailed`.
 * Never logs API keys, recipient emails, or raw tokens.
 */
export async function sendAuthEmailViaResend(
  dispatch: AuthEmailDispatch,
  config: {
    apiKey: string;
    from: string;
    siteOrigin: string;
    siteName?: string | undefined;
    fetchImpl?: typeof fetch | undefined;
  },
): Promise<boolean> {
  const result = await sendAuthEmailViaResendDetailed(dispatch, config);
  return result.ok;
}
