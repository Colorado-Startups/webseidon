/**
 * Observable bootstrap MCP pairing-session protocol and fail-closed receipt verifier.
 * Uses Web APIs only (zero node:* imports) so it bundles identically in Cloudflare Workers,
 * browsers, and strict Node 26 tests without requiring KV, D1, or Durable Objects ($0 Free Tier).
 */
import { SUPPORTED_PROTOCOL_VERSIONS } from '@colorado-startups/character-kit/worker';
import { DESKTOP_CLIENTS, lookupClientId } from '../core/clients.ts';
import type { VoyageNodeEvidence, VoyageNodeId } from '../core/harbor-model.ts';

export const DEFAULT_BOOTSTRAP_MCP_ENDPOINT = 'https://webseidon-game.coloradostartups.workers.dev/mcp';
export const DEFAULT_PAIRING_TTL_MS = 300_000;
export const MAX_PAIRING_TTL_MS = 900_000;
export const DEFAULT_CLOCK_SKEW_MS = 5_000;
export const PAIRING_TOOL_NAME = 'verify_bootstrap_handshake' as const;
export const IDENTITY_ASSURANCE_SELF_REPORTED = 'self-reported-unattested' as const;
export const IDENTITY_CAVEAT =
  'Client name, version, and OS are self-reported over HTTPS MCP and do not establish cryptographic client identity.';

export const NON_PROOF_REMINDERS = ['curl', 'zip-export', 'provider-login', 'url-attachment'] as const;

export const NON_PROOF_ACTIONS = [
  'curl-probe',
  'zip-export',
  'provider-login',
  'url-attachment',
  'manual-toggle',
  'initialize-only',
  'tools-list-only',
  'ping-only',
] as const;

export type NonProofAction = (typeof NON_PROOF_ACTIONS)[number];
export type TransportSecurity = 'https' | 'loopback-http-local-only';
export type PairingSessionStatus = 'pending' | 'verified' | 'cancelled' | 'expired';

export type PairingRejectionReason =
  | 'session_cancelled'
  | 'session_expired'
  | 'session_already_used'
  | 'invalid_receipt'
  | 'invalid_identity_claim'
  | 'timestamp_before_session'
  | 'future_timestamp'
  | 'insecure_transport'
  | 'session_mismatch'
  | 'nonce_mismatch'
  | 'endpoint_mismatch'
  | 'not_bootstrap_endpoint'
  | 'unsupported_client'
  | 'client_mismatch'
  | 'missing_metadata'
  | 'probe_client_rejected'
  | 'missing_initialize_session'
  | 'digest_mismatch';

export interface DecodedMcpSession {
  readonly sessionToken: string;
  readonly initializedAtIso: string;
  readonly protocolVersion: string;
  readonly clientName: string | null;
  readonly clientVersion: string | null;
}

export interface PairingClientMetadata {
  readonly id: string;
  readonly label: string;
  readonly reportedVersion: string;
  readonly reportedOs: string;
  readonly initializeClientName: string | null;
  readonly initializeClientVersion: string | null;
}

export interface BootstrapHandshakeReceipt {
  readonly schemaVersion: 1;
  readonly kind: 'bootstrap-handshake-receipt';
  readonly bootstrapMode: boolean;
  readonly transportSecurity: TransportSecurity;
  readonly sessionId: string;
  readonly nonce: string;
  readonly endpoint: string;
  readonly toolName: typeof PAIRING_TOOL_NAME;
  readonly mcpProtocolVersion: string;
  readonly mcpSessionId: string | null;
  readonly initializeObserved: boolean;
  readonly receivedAtIso: string;
  readonly client: PairingClientMetadata;
  readonly identityAssurance: typeof IDENTITY_ASSURANCE_SELF_REPORTED;
  readonly cryptographicClientIdentity: false;
  readonly caveat: string;
  readonly nonProofReminders: readonly ['curl', 'zip-export', 'provider-login', 'url-attachment'];
  readonly receiptDigest: string;
}

export interface PairingSession {
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly nonce: string;
  readonly expectedEndpoint: string;
  readonly expectedClientId: string | null;
  readonly requireBootstrapMode: boolean;
  readonly createdAtIso: string;
  readonly expiresAtIso: string;
  readonly status: PairingSessionStatus;
  readonly cancelledAtIso: string | null;
  readonly verifiedReceipt: BootstrapHandshakeReceipt | null;
  readonly toolCallPrompt: string;
}

export interface NonProofRejectionResult {
  readonly accepted: false;
  readonly earnsPairingProof: false;
  readonly reason: 'non_proof_action';
  readonly action: NonProofAction;
  readonly session: PairingSession;
  readonly detail: string;
}

export type PairingVerificationResult =
  | {
      readonly accepted: true;
      readonly session: PairingSession;
      readonly receipt: BootstrapHandshakeReceipt;
      readonly nodeEvidence: Partial<Record<VoyageNodeId, VoyageNodeEvidence>>;
      readonly wizardPairing: {
        readonly verifiedClients: readonly string[];
        readonly verifiedAt: string;
      };
    }
  | {
      readonly accepted: false;
      readonly reason: PairingRejectionReason;
      readonly session: PairingSession;
      readonly detail: string;
    };

export const DISALLOWED_PROBE_UA_RE = /^(?:curl|wget|httpie|libcurl|python-requests|python-urllib|go-http-client)\b/i;
export const DISALLOWED_PROBE_CLIENT_RE =
  /^(?:curl|wget|httpie|libcurl|python-requests|python-urllib|go-http-client|undici|node-fetch|postman|insomnia)\b/i;
export const PAIRING_SESSION_ID_RE = /^wspair_[0-9a-f]{16,64}$/;
export const PAIRING_NONCE_RE = /^[0-9a-f]{16,128}$/i;

const SESSION_PREFIX = 'wsmcp.v1.';
const SESSION_TOKEN_RE = /^[0-9a-f]{16,64}$/i;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/;
const PLACEHOLDER_META_RE = /^(?:unknown|n\/a|na|none|null|undefined|-|\?)$/i;
const SUPPORTED_VERSION_SET = new Set<string>(SUPPORTED_PROTOCOL_VERSIONS);
const CLIENT_LABEL_BY_ID = new Map(DESKTOP_CLIENTS.map((c) => [c.id, c.label]));

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(b64url)) return null;
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  try {
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function stripControlChars(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) out += raw[i];
  }
  return out;
}

export function sanitizePairingText(raw: unknown, maxLen = 64): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = stripControlChars(raw).trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

export function sanitizeReportedMetadata(raw: unknown, maxLen = 64): string | null {
  const cleaned = sanitizePairingText(raw, maxLen);
  if (!cleaned || PLACEHOLDER_META_RE.test(cleaned)) return null;
  return cleaned;
}

export function parseStrictIsoMs(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const m = ISO_DATE_RE.exec(raw);
  if (!m) return null;
  const z = m[1] === 'Z';
  const hh = z ? 0 : Number(m[3]);
  const mm = z ? 0 : Number(m[4]);
  if (hh > 23 || mm > 59) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  const shifted = new Date(ms + (z ? 0 : (m[2] === '-' ? -1 : 1) * (hh * 60 + mm) * 60_000));
  if (shifted.toISOString().slice(0, 19) !== raw.slice(0, 19)) return null;
  return ms;
}

export function isDisallowedProbeUserAgent(userAgent: string | null | undefined): boolean {
  if (typeof userAgent !== 'string') return false;
  return DISALLOWED_PROBE_UA_RE.test(userAgent.trim());
}

export function isDisallowedProbeClientName(name: string | null | undefined): boolean {
  if (typeof name !== 'string') return false;
  return DISALLOWED_PROBE_CLIENT_RE.test(name.trim());
}

export function normalizeBootstrapMcpEndpoint(
  raw: unknown,
  opts: { allowLoopbackHttp?: boolean } = {},
): { endpoint: string; transportSecurity: TransportSecurity } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed) || trimmed.includes('\\')) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  if (parsed.pathname !== '/mcp') return null;
  if (parsed.protocol === 'https:') {
    return { endpoint: `${parsed.origin}/mcp`, transportSecurity: 'https' };
  }
  const isLoopback = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  if (opts.allowLoopbackHttp === true && parsed.protocol === 'http:' && isLoopback) {
    return { endpoint: `${parsed.origin}/mcp`, transportSecurity: 'loopback-http-local-only' };
  }
  return null;
}

export function encodeMcpSessionId(meta: {
  sessionToken?: string;
  initializedAtIso: string;
  protocolVersion: string;
  clientName?: string | null;
  clientVersion?: string | null;
}): string {
  const token = meta.sessionToken && SESSION_TOKEN_RE.test(meta.sessionToken) ? meta.sessionToken : randomHex(8);
  const payload = {
    t: token,
    at: meta.initializedAtIso,
    pv: meta.protocolVersion,
    cn: sanitizePairingText(meta.clientName ?? null, 64),
    cv: sanitizePairingText(meta.clientVersion ?? null, 64),
  };
  return SESSION_PREFIX + bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
}

export function decodeMcpSessionId(raw: string | null | undefined): DecodedMcpSession | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith(SESSION_PREFIX) || trimmed.length > 512) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) return null;
  const bytes = base64UrlToBytes(trimmed.slice(SESSION_PREFIX.length));
  if (!bytes) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(textDecoder.decode(bytes));
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  const { t, at, pv, cn, cv } = parsed;
  if (typeof t !== 'string' || !SESSION_TOKEN_RE.test(t)) return null;
  if (typeof at !== 'string' || parseStrictIsoMs(at) === null) return null;
  if (typeof pv !== 'string' || !SUPPORTED_VERSION_SET.has(pv)) return null;
  if (cn !== null && cn !== undefined && typeof cn !== 'string') return null;
  if (cv !== null && cv !== undefined && typeof cv !== 'string') return null;
  return {
    sessionToken: t,
    initializedAtIso: at,
    protocolVersion: pv,
    clientName: typeof cn === 'string' ? sanitizePairingText(cn, 64) : null,
    clientVersion: typeof cv === 'string' ? sanitizePairingText(cv, 64) : null,
  };
}

function buildToolCallPrompt(session: {
  sessionId: string;
  nonce: string;
  expectedEndpoint: string;
  expectedClientId: string | null;
}): string {
  const clientHint = session.expectedClientId ?? '<your-client-id>';
  return [
    `Call the MCP tool "${PAIRING_TOOL_NAME}" on ${session.expectedEndpoint} with:`,
    JSON.stringify({
      sessionId: session.sessionId,
      nonce: session.nonce,
      client: clientHint,
      clientVersion: '<your-client-version>',
      clientOs: '<your-os-arch>',
      expectedEndpoint: session.expectedEndpoint,
    }),
    'Return only the verbatim JSON receipt from the tool.',
  ].join('\n');
}

export function createPairingSession(
  opts: {
    expectedEndpoint?: string;
    expectedClientId?: string | null;
    ttlMs?: number;
    nowMs?: number;
    requireBootstrapMode?: boolean;
    allowLoopbackHttp?: boolean;
  } = {},
): PairingSession {
  const rawEndpoint = opts.expectedEndpoint ?? DEFAULT_BOOTSTRAP_MCP_ENDPOINT;
  const normalized = normalizeBootstrapMcpEndpoint(rawEndpoint, { allowLoopbackHttp: opts.allowLoopbackHttp });
  if (!normalized) {
    throw new Error('expectedEndpoint must be an explicit HTTPS /mcp URL without credentials, query, or fragment.');
  }

  let expectedClientId: string | null = null;
  if (opts.expectedClientId !== undefined && opts.expectedClientId !== null && opts.expectedClientId.trim() !== '') {
    const resolved = lookupClientId(opts.expectedClientId);
    if (!resolved) {
      throw new Error(`Unsupported expectedClientId "${opts.expectedClientId}".`);
    }
    expectedClientId = resolved;
  }

  const nowMs = opts.nowMs ?? Date.now();
  const ttlMs = Math.max(1_000, Math.min(MAX_PAIRING_TTL_MS, Math.floor(opts.ttlMs ?? DEFAULT_PAIRING_TTL_MS)));
  const sessionId = `wspair_${randomHex(16)}`;
  const nonce = randomHex(16);

  return {
    schemaVersion: 1,
    sessionId,
    nonce,
    expectedEndpoint: normalized.endpoint,
    expectedClientId,
    requireBootstrapMode: opts.requireBootstrapMode ?? true,
    createdAtIso: new Date(nowMs).toISOString(),
    expiresAtIso: new Date(nowMs + ttlMs).toISOString(),
    status: 'pending',
    cancelledAtIso: null,
    verifiedReceipt: null,
    toolCallPrompt: buildToolCallPrompt({
      sessionId,
      nonce,
      expectedEndpoint: normalized.endpoint,
      expectedClientId,
    }),
  };
}

export function cancelPairingSession(session: PairingSession, nowMs = Date.now()): PairingSession {
  if (session.status !== 'pending') return session;
  return {
    ...session,
    status: 'cancelled',
    cancelledAtIso: new Date(nowMs).toISOString(),
  };
}

export function expirePairingSession(session: PairingSession, nowMs = Date.now(), force = false): PairingSession {
  if (session.status !== 'pending') return session;
  const expiresMs = parseStrictIsoMs(session.expiresAtIso);
  if (!force && (expiresMs === null || nowMs < expiresMs)) return session;
  return {
    ...session,
    status: 'expired',
  };
}

const NON_PROOF_DETAILS: Readonly<Record<NonProofAction, string>> = Object.freeze({
  'curl-probe': 'Raw curl or HTTP client probes earn zero pairing proof.',
  'zip-export': 'Exporting a client config ZIP bundle earns zero pairing proof.',
  'provider-login': 'GitHub or Cloudflare provider OAuth login earns zero AI pairing proof.',
  'url-attachment': 'Attaching or saving a Worker URL earns zero pairing proof.',
  'manual-toggle': 'Manually toggling a Voyage node earns zero pairing proof.',
  'initialize-only': 'MCP initialize without a real verify_bootstrap_handshake tool call earns zero pairing proof.',
  'tools-list-only': 'Listing MCP tools without calling verify_bootstrap_handshake earns zero pairing proof.',
  'ping-only': 'MCP ping without calling verify_bootstrap_handshake earns zero pairing proof.',
});

export function rejectNonProofAction(session: PairingSession, action: NonProofAction): NonProofRejectionResult {
  return {
    accepted: false,
    earnsPairingProof: false,
    reason: 'non_proof_action',
    action,
    session,
    detail: NON_PROOF_DETAILS[action],
  };
}

export async function computeHandshakeReceiptDigest(
  receipt: Omit<BootstrapHandshakeReceipt, 'receiptDigest'>,
): Promise<string> {
  const canonical = JSON.stringify([
    receipt.schemaVersion,
    receipt.kind,
    receipt.bootstrapMode,
    receipt.transportSecurity,
    receipt.sessionId,
    receipt.nonce,
    receipt.endpoint,
    receipt.toolName,
    receipt.mcpProtocolVersion,
    receipt.mcpSessionId,
    receipt.initializeObserved,
    receipt.receivedAtIso,
    receipt.client.id,
    receipt.client.label,
    receipt.client.reportedVersion,
    receipt.client.reportedOs,
    receipt.client.initializeClientName,
    receipt.client.initializeClientVersion,
    receipt.identityAssurance,
    receipt.cryptographicClientIdentity,
    receipt.caveat,
    receipt.nonProofReminders,
  ]);
  const digestBuf = await crypto.subtle.digest('SHA-256', textEncoder.encode(canonical));
  const bytes = new Uint8Array(digestBuf);
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return hex;
}

export interface BuildReceiptInput {
  readonly bootstrapMode: boolean;
  readonly transportSecurity: TransportSecurity;
  readonly sessionId: string;
  readonly nonce: string;
  readonly endpoint: string;
  readonly mcpProtocolVersion: string;
  readonly mcpSessionId: string | null;
  readonly initializeObserved: boolean;
  readonly receivedAtIso: string;
  readonly clientId: string;
  readonly clientVersion: string;
  readonly clientOs: string;
  readonly initializeClientName: string | null;
  readonly initializeClientVersion: string | null;
}

export async function buildBootstrapHandshakeReceipt(input: BuildReceiptInput): Promise<BootstrapHandshakeReceipt> {
  const resolvedId = lookupClientId(input.clientId);
  if (!resolvedId) {
    throw new Error(`Unsupported client "${input.clientId}".`);
  }
  const reportedVersion = sanitizeReportedMetadata(input.clientVersion, 64);
  const reportedOs = sanitizeReportedMetadata(input.clientOs, 64);
  if (!reportedVersion || !reportedOs) {
    throw new Error('clientVersion and clientOs must be non-empty observed values.');
  }
  if (!PAIRING_SESSION_ID_RE.test(input.sessionId)) {
    throw new Error('Invalid sessionId format.');
  }
  if (!PAIRING_NONCE_RE.test(input.nonce)) {
    throw new Error('Invalid nonce format.');
  }
  if (parseStrictIsoMs(input.receivedAtIso) === null) {
    throw new Error('Invalid receivedAtIso timestamp.');
  }

  const base: Omit<BootstrapHandshakeReceipt, 'receiptDigest'> = {
    schemaVersion: 1,
    kind: 'bootstrap-handshake-receipt',
    bootstrapMode: input.bootstrapMode,
    transportSecurity: input.transportSecurity,
    sessionId: input.sessionId,
    nonce: input.nonce,
    endpoint: input.endpoint,
    toolName: PAIRING_TOOL_NAME,
    mcpProtocolVersion: input.mcpProtocolVersion,
    mcpSessionId: input.mcpSessionId,
    initializeObserved: input.initializeObserved,
    receivedAtIso: input.receivedAtIso,
    client: {
      id: resolvedId,
      label: CLIENT_LABEL_BY_ID.get(resolvedId) ?? resolvedId,
      reportedVersion,
      reportedOs,
      initializeClientName: input.initializeClientName ? sanitizePairingText(input.initializeClientName, 64) : null,
      initializeClientVersion: input.initializeClientVersion ? sanitizePairingText(input.initializeClientVersion, 64) : null,
    },
    identityAssurance: IDENTITY_ASSURANCE_SELF_REPORTED,
    cryptographicClientIdentity: false,
    caveat: IDENTITY_CAVEAT,
    nonProofReminders: NON_PROOF_REMINDERS,
  };
  const receiptDigest = await computeHandshakeReceiptDigest(base);
  return { ...base, receiptDigest };
}

function reject(
  session: PairingSession,
  reason: PairingRejectionReason,
  detail: string,
): PairingVerificationResult {
  return { accepted: false, reason, session, detail };
}

function parseReceiptShape(raw: unknown):
  | { ok: true; receipt: BootstrapHandshakeReceipt }
  | { ok: false; reason: 'invalid_receipt' | 'invalid_identity_claim'; detail: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, reason: 'invalid_receipt', detail: 'Receipt must be a JSON object.' };
  }
  if (raw.schemaVersion !== 1 || raw.kind !== 'bootstrap-handshake-receipt' || raw.toolName !== PAIRING_TOOL_NAME) {
    return { ok: false, reason: 'invalid_receipt', detail: 'Receipt schemaVersion, kind, or toolName is invalid.' };
  }
  if (
    raw.identityAssurance !== IDENTITY_ASSURANCE_SELF_REPORTED ||
    raw.cryptographicClientIdentity !== false ||
    raw.caveat !== IDENTITY_CAVEAT
  ) {
    return {
      ok: false,
      reason: 'invalid_identity_claim',
      detail: 'Self-reported handshake receipts must declare identityAssurance="self-reported-unattested", cryptographicClientIdentity=false, and the canonical caveat.',
    };
  }
  if (
    typeof raw.bootstrapMode !== 'boolean' ||
    (raw.transportSecurity !== 'https' && raw.transportSecurity !== 'loopback-http-local-only') ||
    typeof raw.sessionId !== 'string' ||
    typeof raw.nonce !== 'string' ||
    typeof raw.endpoint !== 'string' ||
    typeof raw.mcpProtocolVersion !== 'string' ||
    !SUPPORTED_VERSION_SET.has(raw.mcpProtocolVersion) ||
    (raw.mcpSessionId !== null && typeof raw.mcpSessionId !== 'string') ||
    typeof raw.initializeObserved !== 'boolean' ||
    typeof raw.receivedAtIso !== 'string' ||
    typeof raw.receiptDigest !== 'string' ||
    !SHA256_HEX_RE.test(raw.receiptDigest) ||
    !Array.isArray(raw.nonProofReminders) ||
    raw.nonProofReminders.length !== NON_PROOF_REMINDERS.length ||
    !NON_PROOF_REMINDERS.every((item, i) => raw.nonProofReminders && (raw.nonProofReminders as unknown[])[i] === item)
  ) {
    return { ok: false, reason: 'invalid_receipt', detail: 'Receipt is missing required fields or has invalid types.' };
  }
  if (!isPlainObject(raw.client)) {
    return { ok: false, reason: 'invalid_receipt', detail: 'Receipt client metadata must be an object.' };
  }
  const c = raw.client;
  if (
    typeof c.id !== 'string' ||
    typeof c.label !== 'string' ||
    typeof c.reportedVersion !== 'string' ||
    typeof c.reportedOs !== 'string' ||
    (c.initializeClientName !== null && typeof c.initializeClientName !== 'string') ||
    (c.initializeClientVersion !== null && typeof c.initializeClientVersion !== 'string')
  ) {
    return { ok: false, reason: 'invalid_receipt', detail: 'Receipt client metadata fields are invalid.' };
  }
  return { ok: true, receipt: raw as unknown as BootstrapHandshakeReceipt };
}

export async function verifyPairingHandshakeReceipt(
  session: PairingSession,
  rawReceipt: unknown,
  opts: {
    nowMs?: number;
    maxClockSkewMs?: number;
    allowLoopbackHttp?: boolean;
    requireInitializeSession?: boolean;
  } = {},
): Promise<PairingVerificationResult> {
  const nowMs = opts.nowMs ?? Date.now();
  const skewMs = Math.max(0, opts.maxClockSkewMs ?? DEFAULT_CLOCK_SKEW_MS);

  if (session.status === 'cancelled') {
    return reject(session, 'session_cancelled', 'Pairing session was cancelled and cannot accept a handshake receipt.');
  }
  if (session.status === 'expired') {
    return reject(session, 'session_expired', 'Pairing session is expired and cannot accept a handshake receipt.');
  }
  if (session.status === 'verified') {
    return reject(session, 'session_already_used', 'Pairing session was already consumed by a prior handshake.');
  }

  const createdMs = parseStrictIsoMs(session.createdAtIso);
  const expiresMs = parseStrictIsoMs(session.expiresAtIso);
  if (createdMs === null || expiresMs === null || nowMs > expiresMs) {
    return reject(
      expirePairingSession(session, nowMs, true),
      'session_expired',
      'Pairing session has expired; start a new session.',
    );
  }

  const shaped = parseReceiptShape(rawReceipt);
  if (!shaped.ok) {
    return reject(session, shaped.reason, shaped.detail);
  }
  const receipt = shaped.receipt;

  const receivedMs = parseStrictIsoMs(receipt.receivedAtIso);
  if (receivedMs === null) {
    return reject(session, 'invalid_receipt', 'Receipt receivedAtIso is not a valid ISO-8601 timestamp.');
  }
  if (receivedMs < createdMs - skewMs) {
    return reject(session, 'timestamp_before_session', 'Receipt timestamp precedes the pairing session.');
  }
  if (receivedMs > expiresMs) {
    return reject(session, 'session_expired', 'Receipt was received after the pairing session expired.');
  }
  if (receivedMs > nowMs + skewMs) {
    return reject(session, 'future_timestamp', 'Receipt timestamp is in the future beyond allowed clock skew.');
  }

  const normalizedEndpoint = normalizeBootstrapMcpEndpoint(receipt.endpoint, {
    allowLoopbackHttp: opts.allowLoopbackHttp,
  });
  if (!normalizedEndpoint) {
    return reject(session, 'insecure_transport', 'Receipt endpoint must use HTTPS /mcp (loopback HTTP allowed only in local tests).');
  }
  if (receipt.transportSecurity !== normalizedEndpoint.transportSecurity) {
    return reject(session, 'insecure_transport', 'Receipt transportSecurity does not match its endpoint scheme.');
  }
  if (receipt.transportSecurity !== 'https' && opts.allowLoopbackHttp !== true) {
    return reject(session, 'insecure_transport', 'Non-HTTPS loopback receipt cannot be accepted in live mode.');
  }

  if (receipt.sessionId !== session.sessionId) {
    return reject(session, 'session_mismatch', 'Receipt sessionId does not match the active pairing session.');
  }
  if (receipt.nonce !== session.nonce) {
    return reject(session, 'nonce_mismatch', 'Receipt nonce does not match the active pairing session.');
  }
  if (normalizedEndpoint.endpoint !== session.expectedEndpoint) {
    return reject(session, 'endpoint_mismatch', 'Receipt endpoint does not match the expected bootstrap /mcp endpoint.');
  }
  if (session.requireBootstrapMode && receipt.bootstrapMode !== true) {
    return reject(session, 'not_bootstrap_endpoint', 'Receipt came from a site-bound Worker rather than the shared bootstrap /mcp endpoint.');
  }

  const resolvedClientId = lookupClientId(receipt.client.id);
  if (!resolvedClientId) {
    return reject(session, 'unsupported_client', `Client "${receipt.client.id}" is not in the supported desktop client registry.`);
  }
  if (session.expectedClientId && resolvedClientId !== session.expectedClientId) {
    return reject(
      session,
      'client_mismatch',
      `Receipt reported client "${resolvedClientId}", expected "${session.expectedClientId}".`,
    );
  }
  if (
    !sanitizeReportedMetadata(receipt.client.reportedVersion, 64) ||
    !sanitizeReportedMetadata(receipt.client.reportedOs, 64)
  ) {
    return reject(session, 'missing_metadata', 'Receipt is missing non-empty clientVersion or clientOs metadata.');
  }
  if (
    isDisallowedProbeClientName(receipt.client.id) ||
    isDisallowedProbeClientName(receipt.client.initializeClientName)
  ) {
    return reject(session, 'probe_client_rejected', 'Raw HTTP or probe clients cannot satisfy a desktop pairing handshake.');
  }

  if (opts.requireInitializeSession !== false) {
    const decodedSession = decodeMcpSessionId(receipt.mcpSessionId);
    if (!receipt.initializeObserved || !decodedSession) {
      return reject(
        session,
        'missing_initialize_session',
        'Receipt lacks an observed MCP initialize session (Mcp-Session-Id).',
      );
    }
    if (isDisallowedProbeClientName(decodedSession.clientName)) {
      return reject(session, 'probe_client_rejected', 'MCP initialize clientInfo identified a disallowed probe client.');
    }
    if (receipt.mcpProtocolVersion !== decodedSession.protocolVersion) {
      return reject(
        session,
        'invalid_receipt',
        'Receipt mcpProtocolVersion does not match the observed MCP initialize session protocol version.',
      );
    }
  }

  const { receiptDigest, ...withoutDigest } = receipt;
  const expectedDigest = await computeHandshakeReceiptDigest(withoutDigest);
  if (receiptDigest !== expectedDigest) {
    return reject(session, 'digest_mismatch', 'Receipt integrity digest does not match receipt contents.');
  }

  const verifiedSession: PairingSession = {
    ...session,
    status: 'verified',
    verifiedReceipt: receipt,
  };
  const targetSummary =
    `${resolvedClientId}@${receipt.client.reportedVersion} (${receipt.client.reportedOs}) -> ${normalizedEndpoint.endpoint} [${receipt.sessionId}]`.slice(
      0,
      256,
    );

  return {
    accepted: true,
    session: verifiedSession,
    receipt,
    nodeEvidence: {
      'node-ai': {
        verifiedAtIso: receipt.receivedAtIso,
        source: 'mcp-handshake',
        target: targetSummary,
      },
    },
    wizardPairing: {
      verifiedClients: [resolvedClientId],
      verifiedAt: receipt.receivedAtIso,
    },
  };
}
