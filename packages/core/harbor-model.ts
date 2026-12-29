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

export const SITE_CLASSES: readonly SiteClassSpec[] = ([
  ['portfolio', 'Harbor Folio', 'Profile'],
  ['startup', 'Launch Beacon', 'Product'],
  ['docs', 'Atlas Wiki', 'Docs'],
  ['waitlist', 'Signal Gate', 'Waitlist'],
] as const).map(([id, label, summary]) => ({ id, label, summary }));

export interface VoyageNode {
  readonly id: string;
  readonly order: number;
  readonly title: string;
  readonly requirement: string;
  readonly summary: string;
}

/** AI-first 5-Node Setup Voyage: pair AI Desktop first, then GitHub, Cloudflare, Live Upgrade, Adventures. */
export const VOYAGE_NODES: readonly VoyageNode[] = ([
  ['node-ai', 'A', 'Pair AI Desktop', 'Scoped /mcp evidence.'],
  ['node-github', 'B-E', 'GitHub Forge', 'Seed Astro repo.'],
  ['node-cloudflare', 'C2-E2', 'Cloudflare Harbor', 'PKCE ($0 Free).'],
  ['node-live', 'A+E2', 'Harbor Live & Sync', 'Publish /mcp.'],
  ['node-adventures', 'F-K', 'Unlock 8 Adventures', '8 adventures.'],
] as const).map(([id, requirement, title, summary], i) => ({ id, order: i + 1, requirement, title, summary }));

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

export const BOSS_AUDITS: readonly BossAudit[] = ([
  ['siren-secrets', 'Clean Hull', 'Siren of Secrets', 180, 'CSP, HSTS preload, X25519MLKEM768, ML-DSA-65.'],
  ['hydra-bloat', 'Lean Rig', 'Hydra of Bloat', 260, 'JS<=15KB gzip, WebP/AVIF, lazy 3D.'],
  ['kraken-drift', 'Zero-Card Edge', 'Kraken of Drift', 320, 'run_worker_first ["/mcp","/api/*"] $0.'],
  ['leviathan-lag', 'Navy Beacon', 'Leviathan of Lag', 560, 'CLS<=0.1, LH>=95, #001970, Pause motion.'],
  ['phantom-fog', 'Open Chart', 'Phantom of the Fog', 880, '/llms.txt, /mcp, server.json, JSON-LD, sitemap.'],
] as const).map(([id, s, monster, xp, summary], i) => ({
  id,
  order: i + 1,
  shield: `Shield ${i + 1}: ${s}`,
  monster,
  xp,
  hpMax: 100,
  summary,
  weakSpotPrompt: `Audit: ${summary}`,
}));

export interface HarborTier {
  readonly id: string;
  readonly label: string;
  readonly minXp: number;
  readonly visualUpgrade: string;
}

export const HARBOR_TIERS: readonly HarborTier[] = ([
  ['tidepool', 'Tidepool', 0, 'base-mooring'],
  ['cove', 'Cove', 150, 'dock-lantern'],
  ['breakwater', 'Breakwater', 400, 'shield-ring'],
  ['drydock', 'Drydock', 800, 'cranes-radar'],
  ['bastion', 'Bastion', 1400, 'twin-beacons'],
  ['citadel', 'Citadel of the Tides', 2200, 'citadel-fortress'],
] as const).map(([id, label, minXp, visualUpgrade]) => ({ id, label, minXp, visualUpgrade }));

export const HARBOR_DECK = ([
  ['card-role', 'Craft', 'Role Charter', 0],
  ['card-navy', 'Craft', 'Navy Plate', 3],
  ['card-csp', 'Craft', 'CSP', 0],
  ['card-budget', 'Speed', '15KB JS', 1],
  ['card-cls', 'Speed', 'CLS 0', 3],
  ['card-worker', 'Edge', 'Worker Route', 2],
  ['card-headers', 'Edge', 'Edge Cache', 2],
  ['card-mcp', 'MCP', '/mcp', 1],
  ['card-aeo', 'AEO', 'llms & LD', 4],
  ['card-sitemap', 'SEO', 'Sitemap', 4],
] as const).map(([id, wing, label, bi]) => ({ id, wing, label, bossId: BOSS_AUDITS[bi].id }));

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

const VOYAGE_SOURCES: readonly VoyageEvidenceSource[] = [
  'mcp-handshake',
  'github-oauth',
  'cloudflare-oauth',
  'live-publish',
  'adventures-verified',
];

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const idSet = (xs: readonly { readonly id: string }[]) => new Set(xs.map((x) => x.id));
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/;

function sanitizeNodeEvidence(raw: unknown): Partial<Record<VoyageNodeId, VoyageNodeEvidence>> {
  const out: Partial<Record<VoyageNodeId, VoyageNodeEvidence>> = {};
  if (!isObj(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    if (!isObj(val)) continue;
    const { source: src, verifiedAtIso: iso, target } = val;
    const idx = typeof src === 'string' ? VOYAGE_SOURCES.indexOf(src as VoyageEvidenceSource) : -1;
    if (idx < 0 || key !== VOYAGE_NODES[idx].id || typeof iso !== 'string') continue;
    const m = ISO_DATE_RE.exec(iso);
    if (!m) continue;
    const z = m[1] === 'Z';
    const hh = z ? 0 : Number(m[3]);
    const mm = z ? 0 : Number(m[4]);
    if (hh > 23 || mm > 59) continue;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms) || new Date(ms + (z ? 0 : (m[2] === '-' ? -1 : 1) * (hh * 60 + mm) * 60_000)).toISOString().slice(0, 19) !== iso.slice(0, 19)) continue;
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

const numRules = [['lighthouseScore', 100], ['cls', 10], ['initialJsGzipBytes', 5e6], ['pageViewsMonthly', 1e8]] as const;

function clampTelemetry(raw: unknown): TelemetryReport {
  if (!isObj(raw)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, max] of numRules) {
    const v = raw[k];
    if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0 && n <= max) out[k] = n;
  }
  for (const k of ['hasLlmsTxt', 'hasServerJson', 'hasCspHeaders', 'scopedWorker']) {
    if (typeof raw[k] === 'boolean') out[k] = raw[k];
  }
  if (typeof raw.measuredAtIso === 'string' && raw.measuredAtIso) out.measuredAtIso = raw.measuredAtIso.slice(0, 64);
  return out;
}

export function normalizeState(raw: unknown = {}): NormalizedHarborState {
  const src = (isObj(raw) ? raw : {}) as HarborStateInput;
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? (src.siteClass as string) : DEFAULT_HARBOR_STATE.siteClass;
  const client = resolveClientId(src.client);
  const nodeIds = idSet(VOYAGE_NODES);
  const bossIds = idSet(BOSS_AUDITS);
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
  return toggleId(completedNodes, nodeId, idSet(VOYAGE_NODES), V1_NODE_MAP);
}

export function toggleBossAudit(clearedBosses: readonly string[], bossId: string): string[] {
  return toggleId(clearedBosses, bossId, idSet(BOSS_AUDITS));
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

const bossId = (i: number) => BOSS_AUDITS[i].id;

function advisoryFromTelemetry(t: TelemetryReport): Set<string> {
  const out = new Set<string>();
  if (t.hasCspHeaders) out.add(bossId(0));
  if (t.initialJsGzipBytes !== undefined && t.initialJsGzipBytes <= 15_360) out.add(bossId(1));
  if (t.scopedWorker) out.add(bossId(2));
  if (t.lighthouseScore !== undefined && t.lighthouseScore >= 95 && (t.cls === undefined || t.cls <= 0.1)) out.add(bossId(3));
  if (t.hasLlmsTxt && t.hasServerJson) out.add(bossId(4));
  return out;
}

export function evaluateHarbor(raw: unknown = {}, verified?: VerifiedHarborInput) {
  const state = normalizeState(raw);
  const nodeIds = idSet(VOYAGE_NODES);
  const verifiedNodeSet = new Set<string>([
    ...Object.keys(state.nodeEvidence),
    ...uniqueValid(verified?.verifiedNodeIds, nodeIds, V1_NODE_MAP),
  ]);
  const verifiedNodes = VOYAGE_NODES.map((n) => n.id).filter((id) => verifiedNodeSet.has(id));
  const claimedNodes = state.completedNodes.filter((id) => !verifiedNodeSet.has(id));
  const bossIds = idSet(BOSS_AUDITS);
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

  const deck = HARBOR_DECK.map((c) => {
    const unlocked = verifiedSet.has(c.bossId);
    return { ...c, unlocked, rank: unlocked ? (xp >= 1400 ? 3 : xp >= 800 ? 2 : 1) : 0 };
  });

  const clk = (id: string, label: string, filled: number) => ({ id, label, filled, segments: 4 });
  const hasB = (i: number) => verifiedSet.has(bossId(i));
  const clocks = [
    clk('clock-cadence', 'Cadence', Math.min(4, state.weeklyStreak)),
    clk('clock-js', 'JS<=15KB', hasB(1) ? 4 : 1),
    clk('clock-secrets', 'Secrets/PQ', hasB(0) ? 4 : 1),
    clk('clock-edge', '$0 Edge', hasB(2) ? 4 : 1),
    clk('clock-aeo', 'AEO/LH95+', hasB(3) && hasB(4) ? 4 : hasB(3) || hasB(4) ? 2 : 1),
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
  if (!isObj(parsed) || (Number(parsed.schemaVersion) !== 1 && Number(parsed.schemaVersion) !== 2)) {
    throw new Error('Invalid .webseidon/harbor.json snapshot schemaVersion');
  }
  return evaluateHarbor(parsed);
}
