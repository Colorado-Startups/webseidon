/**
 * Pure deterministic Webseidon Harbor engine (< 1.5 ms evaluation, zero DOM deps).
 * Implements AI-first 5-Node Setup Voyage (0% initial, verified only via scoped evidence), 8-Branch Adventure Skill Tree,
 * 5 Sea-Monster Boss HP Audits, Diegetic 6-Tier Harbor, White-Hat Weekly Flame, and $0 snapshot state.
 */
import { ADVENTURES, evaluateAdventures, validAdventureStepIds } from './adventures.ts';
import {
  DESKTOP_CLIENTS,
  buildMcpSnippet,
  resolveClientId,
  sanitizeSiteSlug,
  sanitizeWorkersUrl,
  type McpSnippet,
} from './clients.ts';

export { ADVENTURES, DESKTOP_CLIENTS, buildMcpSnippet };

export interface SiteClassSpec {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
}

export const SITE_CLASSES: readonly SiteClassSpec[] = [
  { id: 'portfolio', label: 'Harbor Folio', summary: 'Profile, work, and contact.' },
  { id: 'startup', label: 'Launch Beacon', summary: 'Product hero, trust, and CTA.' },
  { id: 'docs', label: 'Atlas Wiki', summary: 'Architecture docs and guides.' },
  { id: 'waitlist', label: 'Signal Gate', summary: 'Waitlist and release tracker.' },
];

export interface VoyageNode {
  readonly id: string;
  readonly order: number;
  readonly title: string;
  readonly requirement: string;
  readonly summary: string;
}

/** AI-first 5-Node Setup Voyage: pair AI Desktop first, then GitHub, Cloudflare, Live Upgrade, Adventures. */
export const VOYAGE_NODES: readonly VoyageNode[] = [
  { id: 'node-ai', order: 1, requirement: 'A', title: 'Pair AI Desktop', summary: 'Connect 13+ AI clients via /mcp + SKILL.md (scoped MCP evidence).' },
  { id: 'node-github', order: 2, requirement: 'B-E', title: 'GitHub Forge', summary: 'Connect Personal, Org, or Enterprise account and seed Astro repo.' },
  { id: 'node-cloudflare', order: 3, requirement: 'C2-E2', title: 'Cloudflare Harbor', summary: 'Connect Personal ($0 Free) or Business account via PKCE.' },
  { id: 'node-live', order: 4, requirement: 'A+E2', title: 'Harbor Live & Sync', summary: 'Publish on Workers and upgrade client to .workers.dev/mcp.' },
  { id: 'node-adventures', order: 5, requirement: 'F-K', title: 'Unlock 8 Adventures', summary: 'Structure, Theme, Brand, SEO, AEO, Security, Domain, Launch.' },
];

export interface BossAudit {
  readonly id: string;
  readonly order: number;
  readonly shield: string;
  readonly monster: string;
  readonly xp: number;
  readonly hpMax: number;
  readonly summary: string;
  readonly weakSpotPrompt: string;
}

export const BOSS_AUDITS: readonly BossAudit[] = [
  { id: 'siren-secrets', order: 1, shield: 'Shield 1: Clean Hull', monster: 'Siren of Secrets', xp: 180, hpMax: 100, summary: 'Zero secrets, strict CSP, HSTS preload, X25519MLKEM768 TLS, ML-DSA-65 signing.' },
  { id: 'hydra-bloat', order: 2, shield: 'Shield 2: Lean Rig', monster: 'Hydra of Bloat', xp: 260, hpMax: 100, summary: 'Startup JS <= 15 KB gzip, WebP/AVIF media, and lazy 3D asset loading.' },
  { id: 'kraken-drift', order: 3, shield: 'Shield 3: Zero-Card Edge', monster: 'Kraken of Drift', xp: 320, hpMax: 100, summary: 'run_worker_first scoped to ["/mcp", "/api/*"] on $0 Free Workers.' },
  { id: 'leviathan-lag', order: 4, shield: 'Shield 4: Navy Beacon', monster: 'Leviathan of Lag', xp: 560, hpMax: 100, summary: 'CLS <= 0.1, Lighthouse >= 95, #001970 light contrast, and Pause motion.' },
  { id: 'phantom-fog', order: 5, shield: 'Shield 5: Open Chart', monster: 'Phantom of the Fog', xp: 880, hpMax: 100, summary: '/llms.txt, /mcp + server.json, JSON-LD, sitemap live, zero broken links.' },
].map((b) => ({ ...b, weakSpotPrompt: `Audit: ${b.summary}` }));

export interface HarborTier {
  readonly id: string;
  readonly label: string;
  readonly minXp: number;
  readonly visualUpgrade: string;
}

export const HARBOR_TIERS: readonly HarborTier[] = [
  { id: 'tidepool', label: 'Tidepool', minXp: 0, visualUpgrade: 'base-mooring' },
  { id: 'cove', label: 'Cove', minXp: 150, visualUpgrade: 'dock-lantern' },
  { id: 'breakwater', label: 'Breakwater', minXp: 400, visualUpgrade: 'shield-ring' },
  { id: 'drydock', label: 'Drydock', minXp: 800, visualUpgrade: 'cranes-radar' },
  { id: 'bastion', label: 'Bastion', minXp: 1400, visualUpgrade: 'twin-beacons' },
  { id: 'citadel', label: 'Citadel of the Tides', minXp: 2200, visualUpgrade: 'citadel-fortress' },
];

export const HARBOR_DECK = [
  { id: 'card-role', wing: 'Craft', label: 'Page Role Charter', bossId: 'siren-secrets' },
  { id: 'card-navy', wing: 'Craft', label: 'Brand Navy Plate', bossId: 'leviathan-lag' },
  { id: 'card-csp', wing: 'Craft', label: 'Strict CSP Barrier', bossId: 'siren-secrets' },
  { id: 'card-budget', wing: 'Speed', label: '15 KB JS Budget', bossId: 'hydra-bloat' },
  { id: 'card-cls', wing: 'Speed', label: 'Zero Layout Shift', bossId: 'leviathan-lag' },
  { id: 'card-worker', wing: 'Edge', label: 'Scoped Worker Route', bossId: 'kraken-drift' },
  { id: 'card-headers', wing: 'Edge', label: 'Edge Cache Header', bossId: 'kraken-drift' },
  { id: 'card-mcp', wing: 'MCP', label: 'Remote /mcp Beacon', bossId: 'hydra-bloat' },
  { id: 'card-aeo', wing: 'AEO', label: 'llms.txt & JSON-LD Chart', bossId: 'phantom-fog' },
  { id: 'card-sitemap', wing: 'SEO', label: 'Sitemap and Origin Lock', bossId: 'phantom-fog' },
] as const;

export interface TelemetryReport {
  readonly lighthouseScore?: number;
  readonly cls?: number;
  readonly initialJsGzipBytes?: number;
  readonly pageViewsMonthly?: number;
  readonly hasLlmsTxt?: boolean;
  readonly hasServerJson?: boolean;
  readonly hasCspHeaders?: boolean;
  readonly scopedWorker?: boolean;
  readonly measuredAtIso?: string;
}

export type VoyageNodeId = 'node-ai' | 'node-github' | 'node-cloudflare' | 'node-live' | 'node-adventures';

export type VoyageEvidenceSource =
  | 'mcp-handshake'
  | 'github-oauth'
  | 'cloudflare-oauth'
  | 'live-publish'
  | 'adventures-verified';

export interface VoyageNodeEvidence {
  readonly verifiedAtIso: string;
  readonly source: VoyageEvidenceSource;
  readonly target?: string;
}

export interface VerifiedHarborInput {
  readonly verifiedBossIds?: readonly string[];
  readonly verifiedNodeIds?: readonly string[];
  readonly pqEdgeAudit?: unknown;
  readonly evidenceAudit?: unknown;
}

export interface HarborStateInput {
  schemaVersion?: number;
  siteClass?: string;
  siteName?: string;
  workersUrl?: string;
  githubMode?: 'personal' | 'organization' | 'enterprise';
  githubOwner?: string;
  cloudflareMode?: 'personal' | 'business';
  client?: string;
  expressMode?: boolean;
  completedNodes?: readonly string[];
  nodeEvidence?: Partial<Record<VoyageNodeId, VoyageNodeEvidence>>;
  clearedBosses?: readonly string[];
  completedAdventureSteps?: readonly string[];
  telemetry?: TelemetryReport;
  weeklyStreak?: number;
  graceWeeksUsed?: number;
  lastShippedIso?: string | null;
}

export interface NormalizedHarborState {
  readonly schemaVersion: 2;
  readonly siteClass: string;
  readonly siteName: string;
  readonly workersUrl: string;
  readonly githubMode: 'personal' | 'organization' | 'enterprise';
  readonly githubOwner: string;
  readonly cloudflareMode: 'personal' | 'business';
  readonly client: string;
  readonly expressMode: boolean;
  readonly completedNodes: readonly string[];
  readonly nodeEvidence: Partial<Record<VoyageNodeId, VoyageNodeEvidence>>;
  readonly clearedBosses: readonly string[];
  readonly completedAdventureSteps: readonly string[];
  readonly telemetry: TelemetryReport;
  readonly weeklyStreak: number;
  readonly graceWeeksUsed: 0 | 1;
  readonly lastShippedIso: string | null;
}

export const DEFAULT_HARBOR_STATE: NormalizedHarborState = Object.freeze({
  schemaVersion: 2,
  siteClass: 'startup',
  siteName: 'my-startup-site',
  workersUrl: 'https://my-startup-site.workers.dev',
  githubMode: 'personal',
  githubOwner: '',
  cloudflareMode: 'personal',
  client: 'claude',
  expressMode: false,
  completedNodes: [],
  nodeEvidence: {},
  clearedBosses: [],
  completedAdventureSteps: [],
  telemetry: {},
  weeklyStreak: 1,
  graceWeeksUsed: 0,
  lastShippedIso: null,
});

const VOYAGE_SOURCE_NODE: Record<VoyageEvidenceSource, VoyageNodeId> = {
  'mcp-handshake': 'node-ai',
  'github-oauth': 'node-github',
  'cloudflare-oauth': 'node-cloudflare',
  'live-publish': 'node-live',
  'adventures-verified': 'node-adventures',
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function sanitizeNodeEvidence(raw: unknown): Partial<Record<VoyageNodeId, VoyageNodeEvidence>> {
  const out: Partial<Record<VoyageNodeId, VoyageNodeEvidence>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    const e = val as Record<string, unknown> | null;
    if (!e || typeof e !== 'object') continue;
    const { source: src, verifiedAtIso: iso, target } = e;
    if (typeof src !== 'string' || !Object.hasOwn(VOYAGE_SOURCE_NODE, src) || key !== VOYAGE_SOURCE_NODE[src as VoyageEvidenceSource]) continue;
    if (typeof iso !== 'string' || !ISO_DATE_RE.test(iso)) continue;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms) || (iso.endsWith('Z') && new Date(ms).toISOString().slice(0, 19) !== iso.slice(0, 19))) continue;
    out[key as VoyageNodeId] = {
      verifiedAtIso: iso,
      source: src as VoyageEvidenceSource,
      ...(typeof target === 'string' && target.trim() ? { target: target.trim().slice(0, 256) } : {}),
    };
  }
  return out;
}

const V1_NODE_MAP: Record<string, string> = {
  'node-anchor': 'node-ai',
  'node-trident': 'node-ai',
  'node-forge': 'node-github',
  'node-harbor': 'node-cloudflare',
  'node-lantern': 'node-live',
};

function uniqueValid(list: unknown, validSet: Set<string>, legacyMap?: Record<string, string>): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  for (const rawItem of list) {
    if (typeof rawItem !== 'string') continue;
    const item = legacyMap?.[rawItem] ?? rawItem;
    if (validSet.has(item)) seen.add(item);
  }
  return [...seen];
}

function clampTelemetry(raw: unknown): TelemetryReport {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const s = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const setN = (k: string, max: number) => {
    const v = s[k];
    if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0 && n <= max) out[k] = n;
  };
  setN('lighthouseScore', 100);
  setN('cls', 10);
  setN('initialJsGzipBytes', 5_000_000);
  setN('pageViewsMonthly', 100_000_000);
  for (const k of ['hasLlmsTxt', 'hasServerJson', 'hasCspHeaders', 'scopedWorker']) {
    if (typeof s[k] === 'boolean') out[k] = s[k];
  }
  if (typeof s.measuredAtIso === 'string' && s.measuredAtIso) out.measuredAtIso = s.measuredAtIso.slice(0, 64);
  return out;
}

export function normalizeState(raw: unknown = {}): NormalizedHarborState {
  const src = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as HarborStateInput;
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? (src.siteClass as string) : DEFAULT_HARBOR_STATE.siteClass;
  const client = resolveClientId(src.client);
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const advStepIds = validAdventureStepIds();

  const nodes = uniqueValid(src.completedNodes, nodeIds, V1_NODE_MAP);
  const nodeEvidence = sanitizeNodeEvidence(src.nodeEvidence);
  const bosses = uniqueValid(src.clearedBosses, bossIds);
  const adventureSteps = uniqueValid(src.completedAdventureSteps, advStepIds);

  const rawSiteName = typeof src.siteName === 'string' && src.siteName.trim() ? src.siteName : DEFAULT_HARBOR_STATE.siteName;
  const cleanName = sanitizeSiteSlug(rawSiteName, DEFAULT_HARBOR_STATE.siteName);

  const githubMode = src.githubMode === 'organization' || src.githubMode === 'enterprise' ? src.githubMode : 'personal';
  const cloudflareMode = src.cloudflareMode === 'business' ? 'business' : 'personal';
  const githubOwner =
    typeof src.githubOwner === 'string'
      ? src.githubOwner.trim().replace(/[^a-zA-Z0-9-]/g, '').slice(0, 39)
      : '';

  return {
    schemaVersion: 2,
    siteClass,
    siteName: cleanName,
    workersUrl: sanitizeWorkersUrl(src.workersUrl, cleanName),
    githubMode,
    githubOwner,
    cloudflareMode,
    client,
    expressMode: Boolean(src.expressMode),
    completedNodes: nodes,
    nodeEvidence,
    clearedBosses: bosses,
    completedAdventureSteps: adventureSteps,
    telemetry: clampTelemetry(src.telemetry),
    weeklyStreak: Math.max(0, Math.min(520, Number(src.weeklyStreak ?? 1) || 0)),
    graceWeeksUsed: src.graceWeeksUsed ? 1 : 0,
    lastShippedIso: typeof src.lastShippedIso === 'string' && src.lastShippedIso ? src.lastShippedIso : null,
  };
}

function toggleId(items: readonly string[], id: string, valid: Set<string>, map?: Record<string, string>): string[] {
  const mapped = map?.[id] ?? id;
  const next = new Set(uniqueValid(items, valid, map));
  if (valid.has(mapped)) { if (next.has(mapped)) next.delete(mapped); else next.add(mapped); }
  return [...next];
}

export function toggleVoyageNode(completedNodes: readonly string[], nodeId: string): string[] {
  return toggleId(completedNodes, nodeId, new Set(VOYAGE_NODES.map((n) => n.id)), V1_NODE_MAP);
}

export function toggleBossAudit(clearedBosses: readonly string[], bossId: string): string[] {
  return toggleId(clearedBosses, bossId, new Set(BOSS_AUDITS.map((b) => b.id)));
}

export function toggleAdventureStep(completedSteps: readonly string[], stepId: string): string[] {
  return toggleId(completedSteps, stepId, validAdventureStepIds());
}

export function computeTier(xp: number): {
  readonly current: HarborTier;
  readonly nextTier: HarborTier | null;
  readonly xpToNext: number;
} {
  let current = HARBOR_TIERS[0];
  for (const t of HARBOR_TIERS) {
    if (xp >= t.minXp) current = t;
  }
  const idx = HARBOR_TIERS.findIndex((t) => t.id === current.id);
  const nextTier = HARBOR_TIERS[idx + 1] ?? null;
  return { current, nextTier, xpToNext: nextTier ? Math.max(0, nextTier.minXp - xp) : 0 };
}

function advisoryFromTelemetry(t: TelemetryReport): Set<string> {
  const out = new Set<string>();
  if (t.hasCspHeaders) out.add('siren-secrets');
  if (t.initialJsGzipBytes !== undefined && t.initialJsGzipBytes <= 15_360) out.add('hydra-bloat');
  if (t.scopedWorker) out.add('kraken-drift');
  if (t.lighthouseScore !== undefined && t.lighthouseScore >= 95 && (t.cls === undefined || t.cls <= 0.1)) {
    out.add('leviathan-lag');
  }
  if (t.hasLlmsTxt && t.hasServerJson) out.add('phantom-fog');
  return out;
}

export function evaluateHarbor(raw: unknown = {}, verified?: VerifiedHarborInput) {
  const state = normalizeState(raw);
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const verifiedNodeSet = new Set<string>([
    ...Object.keys(state.nodeEvidence),
    ...uniqueValid(verified?.verifiedNodeIds, nodeIds, V1_NODE_MAP),
  ]);
  const verifiedNodes = VOYAGE_NODES.map((n) => n.id).filter((id) => verifiedNodeSet.has(id));
  const claimedNodes = state.completedNodes.filter((id) => !verifiedNodeSet.has(id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const manualSet = new Set(state.clearedBosses);
  const advisorySet = advisoryFromTelemetry(state.telemetry);
  const verifiedSet = new Set(uniqueValid(verified?.verifiedBossIds, bossIds));

  const verifiedVoyagePct = Math.round((verifiedNodes.length / VOYAGE_NODES.length) * 100);
  const voyagePct = verifiedVoyagePct;
  const bossXp = BOSS_AUDITS.reduce((sum, b) => sum + (verifiedSet.has(b.id) ? b.xp : 0), 0);
  const maxXp = BOSS_AUDITS.reduce((sum, b) => sum + b.xp, 0);
  const advEval = evaluateAdventures(state.completedAdventureSteps);
  const xp = bossXp;
  const totalScoreXp = bossXp + advEval.adventureXp;
  const hullShields = verifiedSet.size;
  const tierInfo = computeTier(xp);

  const nextNode = VOYAGE_NODES.find((n) => !verifiedNodeSet.has(n.id)) ?? null;
  const nextBoss = BOSS_AUDITS.find((b) => !verifiedSet.has(b.id)) ?? null;
  const mcp: McpSnippet = buildMcpSnippet(state.workersUrl, state.client);

  const bosses = BOSS_AUDITS.map((b) => {
    const isVerified = verifiedSet.has(b.id);
    const claimed = manualSet.has(b.id);
    const advisoryMatch = advisorySet.has(b.id);
    const verificationStatus = isVerified ? 'verified' : claimed || advisoryMatch ? 'unverified' : 'guarding';
    return {
      ...b,
      cleared: isVerified,
      verified: isVerified,
      claimed,
      advisoryMatch,
      verificationStatus,
      hpRemaining: isVerified ? 0 : b.hpMax,
      telemetryAutoCleared: false,
    };
  });

  const deck = HARBOR_DECK.map((card) => ({
    ...card,
    unlocked: verifiedSet.has(card.bossId),
    rank: verifiedSet.has(card.bossId) ? (xp >= 1400 ? 3 : xp >= 800 ? 2 : 1) : 0,
  }));

  const clk = (id: string, label: string, filled: number) => ({ id, label, filled, segments: 4 });
  const clocks = [
    clk('clock-cadence', 'Shipping Cadence', Math.min(4, state.weeklyStreak)),
    clk('clock-js', 'JS Budget <= 15 KB', verifiedSet.has('hydra-bloat') ? 4 : 1),
    clk('clock-secrets', 'Clean Secrets & PQ Edge', verifiedSet.has('siren-secrets') ? 4 : 1),
    clk('clock-edge', '$0 Edge Route Lock', verifiedSet.has('kraken-drift') ? 4 : 1),
    clk('clock-aeo', 'AEO & Lighthouse 95+', verifiedSet.has('leviathan-lag') && verifiedSet.has('phantom-fog') ? 4 : verifiedSet.has('leviathan-lag') || verifiedSet.has('phantom-fog') ? 2 : 1),
  ];

  return {
    state,
    voyagePct,
    verifiedVoyagePct,
    verifiedNodes,
    claimedNodes,
    legacyClaimedNodes: claimedNodes,
    xp,
    maxXp,
    adventureXp: advEval.adventureXp,
    totalScoreXp,
    completedAdventures: advEval.completedAdventures,
    totalAdventures: advEval.adventures.length,
    adventures: advEval.adventures,
    bosses,
    hullShields,
    verifiedShields: verifiedSet.size,
    claimedShields: manualSet.size,
    advisoryTelemetryMatches: [...advisorySet],
    maxShields: BOSS_AUDITS.length,
    ...(verified?.pqEdgeAudit !== undefined ? { pqEdgeAudit: verified.pqEdgeAudit } : {}),
    ...(verified?.evidenceAudit !== undefined ? { evidenceAudit: verified.evidenceAudit } : {}),
    tier: tierInfo.current,
    nextTier: tierInfo.nextTier,
    xpToNext: tierInfo.xpToNext,
    nextNode,
    nextBoss,
    deck,
    clocks,
    flame: {
      weeklyStreak: state.weeklyStreak,
      graceRemaining: state.graceWeeksUsed ? 0 : 1,
      status: state.weeklyStreak > 0 ? 'lit' : 'ember',
    },
    mcp,
    repoLinks: {
      webseidon: 'https://github.com/Colorado-Startups/webseidon',
      brand: 'https://github.com/Colorado-Startups/brand',
      storeApp: 'https://coloradostartups.org/webseidon-app/',
    },
  };
}

export function exportHarborSnapshot(raw: unknown = {}) {
  const ev = evaluateHarbor(raw);
  return {
    schemaVersion: 2 as const,
    character: 'Webseidon',
    generatedAt: ev.state.lastShippedIso || 'snapshot-local',
    siteClass: ev.state.siteClass,
    siteName: ev.state.siteName,
    workersUrl: ev.state.workersUrl,
    githubMode: ev.state.githubMode,
    githubOwner: ev.state.githubOwner,
    cloudflareMode: ev.state.cloudflareMode,
    expressMode: ev.state.expressMode,
    voyagePct: ev.voyagePct,
    completedNodes: ev.verifiedNodes,
    clearedBosses: ev.state.clearedBosses,
    completedAdventureSteps: ev.state.completedAdventureSteps,
    telemetry: ev.state.telemetry,
    hullShields: ev.hullShields,
    tier: ev.tier.id,
    xp: ev.xp,
    adventureXp: ev.adventureXp,
    weeklyStreak: ev.state.weeklyStreak,
    graceWeeksUsed: ev.state.graceWeeksUsed,
  };
}

export function parseHarborSnapshot(jsonText: string) {
  const parsed = JSON.parse(String(jsonText));
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    (Number(parsed.schemaVersion) !== 1 && Number(parsed.schemaVersion) !== 2)
  ) {
    throw new Error('Invalid .webseidon/harbor.json snapshot schemaVersion');
  }
  return evaluateHarbor(parsed);
}
