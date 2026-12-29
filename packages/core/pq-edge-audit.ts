/**
 * Pure post-quantum edge audit and independent evidence verifier for Webseidon Boss Audits.
 * Kept separate from `runtime-entry.ts` so `game/public/` stays under the 15 KB startup JS gzip budget.
 */
import {
  evaluateHarbor,
  normalizeState,
  type NormalizedHarborState,
  type TelemetryReport,
  type VerifiedHarborInput,
} from './harbor-model.ts';

export interface PqEdgeEvidence {
  readonly tlsKeyExchangeGroup?: string;
  readonly strictTransportSecurity?: string;
  readonly contentSecurityPolicy?: string;
  readonly pqTokenAlgorithm?: string;
  readonly pqTokenVerified?: boolean;
  readonly webcryptoModernAlgorithms?: boolean;
}

export interface PqEdgeAuditResult {
  readonly passed: boolean;
  readonly verified: boolean;
  readonly checks: {
    readonly pqTls: boolean;
    readonly hstsPreload: boolean;
    readonly strictCsp: boolean;
    readonly pqTokenSigning: boolean;
  };
  readonly failedChecks: readonly string[];
}

export interface MeasuredAuditEvidence {
  readonly source: 'independent-probe';
  readonly origin: string;
  readonly measuredAtIso: string;
  readonly artifactTarget?: string;
  readonly artifactDigest?: string;
  readonly telemetry?: TelemetryReport;
  readonly pqEdge?: PqEdgeEvidence;
}

export interface EvidenceRejection {
  readonly reason:
    | 'invalid_source'
    | 'origin_mismatch'
    | 'stale_timestamp'
    | 'future_timestamp'
    | 'invalid_artifact'
    | 'artifact_mismatch';
  readonly detail: string;
}

export interface EvidenceAuditSummary {
  readonly acceptedCount: number;
  readonly rejectedCount: number;
  readonly rejections: readonly EvidenceRejection[];
}

export interface EvaluateEvidenceOptions {
  readonly verifiedEvidence?: readonly MeasuredAuditEvidence[];
  readonly nowMs?: number;
  readonly maxEvidenceAgeMs?: number;
  readonly expectedArtifactTarget?: string;
  readonly expectedArtifactDigest?: string;
}

const DEFAULT_MAX_EVIDENCE_AGE_MS = 86_400_000;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

function safeOrigin(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export function isValidHstsPreload(header: string | undefined): boolean {
  if (typeof header !== 'string' || !header.trim()) return false;
  let maxAge = -1;
  let hasMaxAge = false;
  let hasSub = false;
  let hasPreload = false;
  for (const part of header.split(';')) {
    const token = part.trim().toLowerCase();
    if (!token) continue;
    if (token === 'includesubdomains') hasSub = true;
    else if (token === 'preload') hasPreload = true;
    else if (!hasMaxAge && token.startsWith('max-age=')) {
      hasMaxAge = true;
      const raw = token.slice(8).trim();
      if (/^\d+$/.test(raw)) maxAge = Number(raw);
    }
  }
  return maxAge >= 31_536_000 && hasSub && hasPreload;
}

const SHA_SOURCE_RE = /^'sha(256|384|512)-[a-z0-9+/=]+'$/;

export function isStrictCspHeader(header: string | undefined): boolean {
  if (typeof header !== 'string' || !header.trim()) return false;
  const dirs = new Map<string, string[]>();
  for (const part of header.split(';')) {
    const tokens = part.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0 || dirs.has(tokens[0])) continue;
    dirs.set(tokens[0], tokens.slice(1));
  }
  const def = dirs.get('default-src');
  const scr = dirs.get('script-src');
  const scrElem = dirs.get('script-src-elem');
  const scrAttr = dirs.get('script-src-attr');
  const obj = dirs.get('object-src');
  const base = dirs.get('base-uri');
  const frame = dirs.get('frame-ancestors');
  if (!def || def.length !== 1 || def[0] !== "'self'") return false;
  if (!scr || scr.length === 0 || !scr.every((s) => s === "'self'" || SHA_SOURCE_RE.test(s))) return false;
  if (scrElem && (scrElem.length === 0 || !scrElem.every((s) => s === "'self'" || SHA_SOURCE_RE.test(s)))) return false;
  if (scrAttr && (scrAttr.length !== 1 || scrAttr[0] !== "'none'")) return false;
  return (
    obj?.length === 1 &&
    obj[0] === "'none'" &&
    base?.length === 1 &&
    base[0] === "'none'" &&
    frame?.length === 1 &&
    frame[0] === "'none'"
  );
}

export function evaluatePqEdgeAudit(pqEdge?: PqEdgeEvidence, verified = false): PqEdgeAuditResult {
  const checks = {
    pqTls: pqEdge?.tlsKeyExchangeGroup === 'X25519MLKEM768',
    hstsPreload: isValidHstsPreload(pqEdge?.strictTransportSecurity),
    strictCsp: isStrictCspHeader(pqEdge?.contentSecurityPolicy),
    pqTokenSigning:
      pqEdge?.pqTokenAlgorithm === 'ML-DSA-65' &&
      pqEdge?.pqTokenVerified === true &&
      pqEdge?.webcryptoModernAlgorithms === true,
  };
  const failedChecks = (Object.keys(checks) as (keyof typeof checks)[]).filter((k) => !checks[k]);
  const passed = failedChecks.length === 0;
  return { passed, verified: verified && passed, checks, failedChecks };
}

export function verifyMeasuredEvidence(
  state: NormalizedHarborState,
  evidenceList: readonly MeasuredAuditEvidence[],
  options?: Omit<EvaluateEvidenceOptions, 'verifiedEvidence'>,
): VerifiedHarborInput & { readonly pqEdgeAudit: PqEdgeAuditResult; readonly evidenceAudit: EvidenceAuditSummary } {
  const nowMs = options?.nowMs ?? Date.now();
  const maxAgeMs = options?.maxEvidenceAgeMs ?? DEFAULT_MAX_EVIDENCE_AGE_MS;
  const siteOrigin = safeOrigin(state.workersUrl);
  const verifiedSet = new Set<string>();
  const rejections: EvidenceRejection[] = [];
  let acceptedCount = 0;
  let latestPqAudit: PqEdgeAuditResult = evaluatePqEdgeAudit(undefined, false);

  for (const entry of evidenceList) {
    if (!entry || entry.source !== 'independent-probe') {
      rejections.push({ reason: 'invalid_source', detail: 'Evidence must come from independent-probe.' });
      continue;
    }
    const entryOrigin = safeOrigin(entry.origin);
    if (!siteOrigin || !entryOrigin || entryOrigin !== siteOrigin) {
      rejections.push({ reason: 'origin_mismatch', detail: 'Evidence origin does not match site origin.' });
      continue;
    }
    const ts = typeof entry.measuredAtIso === 'string' ? Date.parse(entry.measuredAtIso) : Number.NaN;
    if (!Number.isFinite(ts) || nowMs - ts > maxAgeMs) {
      rejections.push({ reason: 'stale_timestamp', detail: 'Evidence timestamp is missing or stale.' });
      continue;
    }
    if (ts > nowMs + 60_000) {
      rejections.push({ reason: 'future_timestamp', detail: 'Evidence timestamp is in the future.' });
      continue;
    }
    if (entry.artifactDigest !== undefined && !SHA256_HEX_RE.test(entry.artifactDigest)) {
      rejections.push({ reason: 'invalid_artifact', detail: 'Artifact digest must be 64-char hex SHA-256.' });
      continue;
    }
    if (
      options?.expectedArtifactDigest &&
      entry.artifactDigest?.toLowerCase() !== options.expectedArtifactDigest.toLowerCase()
    ) {
      rejections.push({ reason: 'artifact_mismatch', detail: 'Artifact digest does not match expected value.' });
      continue;
    }
    if (options?.expectedArtifactTarget && entry.artifactTarget !== options.expectedArtifactTarget) {
      rejections.push({ reason: 'artifact_mismatch', detail: 'Artifact target does not match expected value.' });
      continue;
    }

    acceptedCount += 1;
    if (entry.pqEdge) {
      latestPqAudit = evaluatePqEdgeAudit(entry.pqEdge, true);
      if (latestPqAudit.passed) verifiedSet.add('siren-secrets');
    }
    if (entry.telemetry) {
      const t = entry.telemetry;
      if (typeof t.initialJsGzipBytes === 'number' && Number.isFinite(t.initialJsGzipBytes) && t.initialJsGzipBytes >= 0 && t.initialJsGzipBytes <= 15_360) {
        verifiedSet.add('hydra-bloat');
      }
      if (t.scopedWorker === true) verifiedSet.add('kraken-drift');
      if (
        typeof t.lighthouseScore === 'number' &&
        Number.isFinite(t.lighthouseScore) &&
        t.lighthouseScore >= 95 &&
        (t.cls === undefined || (typeof t.cls === 'number' && Number.isFinite(t.cls) && t.cls <= 0.1))
      ) {
        verifiedSet.add('leviathan-lag');
      }
      if (t.hasLlmsTxt === true && t.hasServerJson === true) verifiedSet.add('phantom-fog');
    }
  }

  return {
    verifiedBossIds: [...verifiedSet],
    pqEdgeAudit: latestPqAudit,
    evidenceAudit: { acceptedCount, rejectedCount: rejections.length, rejections },
  };
}

export function evaluateHarborWithEvidence(raw: unknown = {}, options?: EvaluateEvidenceOptions) {
  const state = normalizeState(raw);
  const verified = verifyMeasuredEvidence(state, options?.verifiedEvidence ?? [], options);
  return evaluateHarbor(raw, verified);
}
