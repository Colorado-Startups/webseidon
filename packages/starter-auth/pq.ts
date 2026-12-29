/**
 * Post-quantum WebCrypto helpers for Webseidon `--with-auth` starters.
 * Reuses `@colorado-startups/post-quantum-encrypted-logins/core` directly:
 * - ML-KEM-768 keyring loading for encrypted TOTP storage
 * - ML-DSA-65 signing/verification for `v2.` MFA pending & step-up tokens
 * - X25519MLKEM768 edge TLS observation (`X-PQ-TLS-Status`)
 *
 * Zero `node:*` imports so esbuild bundles cleanly with `platform: 'neutral'`.
 */

import {
  bytesToBase64Url,
  constantTimeEqual,
  deriveMlDsa65PublicKey,
  deriveMlKem768PublicKey,
  enforcePostQuantumTls,
  importMlDsa65PrivateKey,
  importMlKem768PrivateKey,
  isPostQuantumWebCryptoSupported,
  signTokenV1Hmac,
  signTokenV2,
  verifyTokenDual,
  type DualVerifyKeyring,
  type MlDsa65SigningKey,
  type MlKem768DecryptionKey,
  type MlKem768Recipient,
} from '@colorado-startups/post-quantum-encrypted-logins/core';

import { generateOpaqueToken, readCookie, sha256Hex } from './security.ts';
import type { StarterAuthEnv, StarterAuthOptions } from './types.ts';

export const MFA_PENDING_COOKIE = 'cs_mfa_pending';
export const MFA_PENDING_HEADER = 'x-mfa-token';
export const MFA_PENDING_TTL_SECONDS = 300;
const FALLBACK_HMAC_KID = 'mfa-hmac-v1';
const textEncoder = new TextEncoder();

export interface LoadedKemKeyring {
  readonly recipient: MlKem768Recipient;
  readonly keyring: readonly MlKem768DecryptionKey[];
}

export interface LoadedSigningKeyring {
  readonly signingKey: MlDsa65SigningKey;
  readonly verifyKeyring: DualVerifyKeyring;
}

export interface VerifiedMfaPending {
  readonly memberId: string;
  readonly pwFp: string;
  readonly version: 'v1' | 'v2';
  readonly algorithm: string;
}

function normalizeKid(raw: string | undefined, fallback: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return /^[A-Za-z0-9_-]{1,64}$/.test(trimmed) ? trimmed : fallback;
}

export async function tryLoadKemKeyring(env: StarterAuthEnv): Promise<LoadedKemKeyring | null> {
  const seed = typeof env.PQ_KEM_PRIVATE_SEED === 'string' ? env.PQ_KEM_PRIVATE_SEED.trim() : '';
  if (!seed || !isPostQuantumWebCryptoSupported()) return null;
  try {
    const kid = normalizeKid(env.PQ_KEM_KEY_ID, 'kem-v1');
    const privateKey = await importMlKem768PrivateKey(seed, { format: 'raw-seed', extractable: false });
    const publicKey = await deriveMlKem768PublicKey(privateKey);
    return {
      recipient: { kid, publicKey },
      keyring: [{ kid, privateKey }],
    };
  } catch {
    return null;
  }
}

export async function tryLoadSigningKeyring(env: StarterAuthEnv): Promise<LoadedSigningKeyring | null> {
  const seed = typeof env.PQ_SIGNING_PRIVATE_SEED === 'string' ? env.PQ_SIGNING_PRIVATE_SEED.trim() : '';
  if (!seed || !isPostQuantumWebCryptoSupported()) return null;
  try {
    const kid = normalizeKid(env.PQ_SIGNING_KEY_ID, 'sig-v1');
    const privateKey = await importMlDsa65PrivateKey(seed, { format: 'raw-seed', extractable: false });
    const publicKey = await deriveMlDsa65PublicKey(privateKey);
    return {
      signingKey: { kid, privateKey },
      verifyKeyring: { mlDsa65Keys: [{ kid, publicKey }] },
    };
  } catch {
    return null;
  }
}

export function buildMfaPendingCookieHeader(token: string, secure: boolean, maxAgeSeconds = MFA_PENDING_TTL_SECONDS): string {
  const parts = [
    `${MFA_PENDING_COOKIE}=${token}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/auth',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearMfaPendingCookie(secure: boolean): string {
  const parts = [
    `${MFA_PENDING_COOKIE}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/auth',
    'Max-Age=0',
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export async function issueMfaPendingCookie(
  env: StarterAuthEnv,
  memberId: string,
  passwordHash: string,
  secure: boolean,
  now: Date = new Date(),
): Promise<{ cookie: string; token: string; version: 'v1' | 'v2'; algorithm: string } | null> {
  // Store only a short HttpOnly random nonce in the cookie so browsers never drop
  // ML-DSA-65 v2 tokens (~4.5 KB) past the 4,096-byte RFC 6265 cookie limit.
  const nonce = generateOpaqueToken(32);
  const nonceHash = await sha256Hex(nonce);
  const pwFp = (await sha256Hex(passwordHash)).slice(0, 24);
  const claims = { purpose: 'mfa_login', sub: memberId, pw_fp: pwFp, nonce_hash: nonceHash };
  const nowSeconds = Math.floor(now.getTime() / 1000);

  const pqKeys = await tryLoadSigningKeyring(env);
  if (pqKeys) {
    const token = await signTokenV2(claims, pqKeys.signingKey, {
      nowSeconds,
      ttlSeconds: MFA_PENDING_TTL_SECONDS,
    });
    return {
      cookie: buildMfaPendingCookieHeader(nonce, secure),
      token,
      version: 'v2',
      algorithm: 'ML-DSA-65',
    };
  }

  const pepper = typeof env.PASSWORD_PEPPER === 'string' ? env.PASSWORD_PEPPER.trim() : '';
  if (!pepper) return null;
  const token = await signTokenV1Hmac(
    claims,
    { kid: FALLBACK_HMAC_KID, secret: `mfa-pending:${pepper}` },
    { nowSeconds, ttlSeconds: MFA_PENDING_TTL_SECONDS },
  );
  return {
    cookie: buildMfaPendingCookieHeader(nonce, secure),
    token,
    version: 'v1',
    algorithm: 'HMAC-SHA256',
  };
}

export async function verifyMfaPendingCookie(
  request: Request,
  env: StarterAuthEnv,
  now: Date = new Date(),
): Promise<VerifiedMfaPending | null> {
  const nonce = readCookie(request, MFA_PENDING_COOKIE);
  const rawToken = request.headers.get(MFA_PENDING_HEADER)?.trim() ?? '';
  if (!nonce || nonce.length < 16 || nonce.length > 256) return null;
  if (!rawToken || rawToken.length < 16 || rawToken.length > 16_384) return null;

  const pqKeys = await tryLoadSigningKeyring(env);
  const pepper = typeof env.PASSWORD_PEPPER === 'string' ? env.PASSWORD_PEPPER.trim() : '';
  const keyring: DualVerifyKeyring = pqKeys
    ? pqKeys.verifyKeyring
    : {
        mlDsa65Keys: [],
        ...(pepper ? { hmacV1Keys: [{ kid: FALLBACK_HMAC_KID, secret: `mfa-pending:${pepper}` }] } : {}),
      };

  const result = await verifyTokenDual<{
    purpose?: unknown;
    sub?: unknown;
    pw_fp?: unknown;
    nonce_hash?: unknown;
  }>(rawToken, keyring, {
    nowSeconds: Math.floor(now.getTime() / 1000),
    allowV1: !pqKeys,
  });
  if (!result.ok) return null;
  if (result.payload.purpose !== 'mfa_login') return null;
  if (
    typeof result.payload.sub !== 'string' ||
    typeof result.payload.pw_fp !== 'string' ||
    typeof result.payload.nonce_hash !== 'string'
  ) {
    return null;
  }
  const actualNonceHash = await sha256Hex(nonce);
  if (!constantTimeEqual(textEncoder.encode(actualNonceHash), textEncoder.encode(result.payload.nonce_hash))) {
    return null;
  }
  return {
    memberId: result.payload.sub,
    pwFp: result.payload.pw_fp,
    version: result.version,
    algorithm: result.algorithm,
  };
}

export function resolveRpConfig(
  request: Request,
  options: StarterAuthOptions,
): { expectedOrigin: string; rpId: string } {
  const reqUrl = new URL(request.url);
  let expectedOrigin = reqUrl.origin;
  if (options.siteOrigin) {
    try {
      const configured = new URL(options.siteOrigin);
      if (configured.host === reqUrl.host) {
        expectedOrigin = configured.origin;
      }
    } catch {
      // Fall back to request origin.
    }
  }
  const rpId = options.rpId?.trim() || new URL(expectedOrigin).hostname;
  return { expectedOrigin, rpId };
}

export function withPqTlsObservation(request: Request, response: Response): Response {
  const tls = enforcePostQuantumTls(request, { mode: 'observe' });
  const headers = new Headers(response.headers);
  headers.set(tls.headerName, tls.headerValue);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function encodeUserIdBase64Url(memberId: string): string {
  return bytesToBase64Url(new TextEncoder().encode(memberId));
}
