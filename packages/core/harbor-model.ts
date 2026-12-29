/**
 * Pure deterministic Webseidon Harbor engine (< 1.5 ms evaluation, zero DOM deps).
 * Implements AI-first 5-Node Setup Voyage (20% endowed), 8-Branch Adventure Skill Tree,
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
  { id: 'portfolio', label: 'Harbor Folio', summary: 'Founder profile, work showcase, and contact card.' },
  { id: 'startup', label: 'Launch Beacon', summary: 'Startup product hero, trust ledger, and CTA flow.' },
  { id: 'docs', label: 'Atlas Wiki', summary: 'Visual architecture docs, API tables, and guides.' },
  { id: 'waitlist', label: 'Signal Gate', summary: 'Focused single-goal waitlist and release tracker.' },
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
  { id: 'node-ai', order: 1, requirement: 'A', title: 'Pair AI Desktop', summary: 'Connect any of 13+ AI desktop or cloud clients via Remote /mcp + SKILL.md (20% endowed).' },
  { id: 'node-github', order: 2, requirement: 'B-E', title: 'GitHub Forge', summary: 'Configure Personal, Org, or Enterprise Cloud account and seed Astro + Board + Wiki repo.' },
  { id: 'node-cloudflare', order: 3, requirement: 'C2-E2', title: 'Cloudflare Harbor', summary: 'Connect Personal ($0 Free) or Business Cloudflare account via PKCE and click Approve.' },
  { id: 'node-live', order: 4, requirement: 'A+E2', title: 'Harbor Live & Sync', summary: 'Publish live on Cloudflare Workers and auto-upgrade AI client to your .workers.dev/mcp.' },
  { id: 'node-adventures', order: 5, requirement: 'F-K', title: 'Unlock 8 Adventures', summary: 'Master Structure, Theme, Brand, SEO, AEO, Security, Domain, and Launch Loop.' },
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
  {
    id: 'siren-secrets',
    order: 1,
    shield: 'Shield 1: Clean Hull',
    monster: 'Siren of Secrets',
    xp: 180,
    hpMax: 100,
    summary: 'Zero secrets in git, strict CSP, HSTS preload, X25519MLKEM768 PQ TLS, and ML-DSA-65 PQ token signing.',
    weakSpotPrompt: 'Audit secrets, strict CSP, HSTS preload, X25519MLKEM768 TLS, webcrypto_modern_algorithms, and ML-DSA-65 token signing.',
  },
  {
    id: 'hydra-bloat',
    order: 2,
    shield: 'Shield 2: Lean Rig',
    monster: 'Hydra of Bloat',
    xp: 260,
    hpMax: 100,
    summary: 'Startup JavaScript <= 15 KB gzip, WebP/AVIF media, and lazy 3D asset loading.',
    weakSpotPrompt: 'Measure initial JS gzip bytes and code-split heavy modules with dynamic import() under 15 KB.',
  },
  {
    id: 'kraken-drift',
    order: 3,
    shield: 'Shield 3: Zero-Card Edge',
    monster: 'Kraken of Drift',
    xp: 320,
    hpMax: 100,
    summary: 'run_worker_first scoped strictly to ["/mcp", "/api/*"] on $0 Free Workers.',
    weakSpotPrompt: 'Check wrangler.jsonc so static assets bypass Worker invocations and stay on $0 unlimited delivery.',
  },
  {
    id: 'leviathan-lag',
    order: 4,
    shield: 'Shield 4: Navy Beacon',
    monster: 'Leviathan of Lag',
    xp: 560,
    hpMax: 100,
    summary: 'CLS <= 0.1, Lighthouse >= 95, #001970 light-first contrast, and Pause motion switch.',
    weakSpotPrompt: 'Inspect Lighthouse performance, CLS, contrast against #001970, and verify the Pause motion button.',
  },
  {
    id: 'phantom-fog',
    order: 5,
    shield: 'Shield 5: Open Chart',
    monster: 'Phantom of the Fog',
    xp: 880,
    hpMax: 100,
    summary: '/llms.txt, /mcp + server.json, JSON-LD schema, sitemap live, and zero broken links.',
    weakSpotPrompt: 'Verify /llms.txt, /mcp health, Organization/FAQPage JSON-LD, sitemap.xml, and open AI robots.txt.',
  },
];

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

export interface VerifiedHarborInput {
  readonly verifiedBossIds?: readonly string[];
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
  completedNodes: ['node-ai'],
  clearedBosses: [],
  completedAdventureSteps: [],
  telemetry: {},
  weeklyStreak: 1,
  graceWeeksUsed: 0,
  lastShippedIso: null,
});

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
  const src = raw as Record<string, unknown>;
  const num = (v: unknown, min: number, max: number): number | undefined => {
    if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
  };
  const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
  return {
    ...(num(src.lighthouseScore, 0, 100) !== undefined ? { lighthouseScore: num(src.lighthouseScore, 0, 100) } : {}),
    ...(num(src.cls, 0, 10) !== undefined ? { cls: num(src.cls, 0, 10) } : {}),
    ...(num(src.initialJsGzipBytes, 0, 5_000_000) !== undefined ? { initialJsGzipBytes: num(src.initialJsGzipBytes, 0, 5_000_000) } : {}),
    ...(num(src.pageViewsMonthly, 0, 100_000_000) !== undefined ? { pageViewsMonthly: num(src.pageViewsMonthly, 0, 100_000_000) } : {}),
    ...(bool(src.hasLlmsTxt) !== undefined ? { hasLlmsTxt: bool(src.hasLlmsTxt) } : {}),
    ...(bool(src.hasServerJson) !== undefined ? { hasServerJson: bool(src.hasServerJson) } : {}),
    ...(bool(src.hasCspHeaders) !== undefined ? { hasCspHeaders: bool(src.hasCspHeaders) } : {}),
    ...(bool(src.scopedWorker) !== undefined ? { scopedWorker: bool(src.scopedWorker) } : {}),
    ...(typeof src.measuredAtIso === 'string' && src.measuredAtIso ? { measuredAtIso: src.measuredAtIso.slice(0, 64) } : {}),
  };
}

export function normalizeState(raw: unknown = {}): NormalizedHarborState {
  const src = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as HarborStateInput;
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? (src.siteClass as string) : DEFAULT_HARBOR_STATE.siteClass;
  const client = resolveClientId(src.client);
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const advStepIds = validAdventureStepIds();

  const nodes = uniqueValid(Array.isArray(src.completedNodes) ? src.completedNodes : DEFAULT_HARBOR_STATE.completedNodes, nodeIds, V1_NODE_MAP);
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
    clearedBosses: bosses,
    completedAdventureSteps: adventureSteps,
    telemetry: clampTelemetry(src.telemetry),
    weeklyStreak: Math.max(0, Math.min(520, Number(src.weeklyStreak ?? 1) || 0)),
    graceWeeksUsed: src.graceWeeksUsed ? 1 : 0,
    lastShippedIso: typeof src.lastShippedIso === 'string' && src.lastShippedIso ? src.lastShippedIso : null,
  };
}

export function toggleVoyageNode(completedNodes: readonly string[], nodeId: string): string[] {
  const valid = new Set(VOYAGE_NODES.map((n) => n.id));
  const mapped = V1_NODE_MAP[nodeId] ?? nodeId;
  if (mapped === 'node-ai') return [...normalizeState({ completedNodes }).completedNodes];
  if (!valid.has(mapped)) return [...normalizeState({ completedNodes }).completedNodes];
  const next = new Set(normalizeState({ completedNodes }).completedNodes);
  if (next.has(mapped)) next.delete(mapped);
  else next.add(mapped);
  next.add('node-ai');
  return [...next].filter((id) => valid.has(id));
}

export function toggleBossAudit(clearedBosses: readonly string[], bossId: string): string[] {
  const valid = new Set(BOSS_AUDITS.map((b) => b.id));
  if (!valid.has(bossId)) return uniqueValid(clearedBosses, valid);
  const next = new Set(uniqueValid(clearedBosses, valid));
  if (next.has(bossId)) next.delete(bossId);
  else next.add(bossId);
  return [...next];
}

export function toggleAdventureStep(completedSteps: readonly string[], stepId: string): string[] {
  const valid = validAdventureStepIds();
  if (!valid.has(stepId)) return uniqueValid(completedSteps, valid);
  const next = new Set(uniqueValid(completedSteps, valid));
  if (next.has(stepId)) next.delete(stepId);
  else next.add(stepId);
  return [...next];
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
  const nodeSet = new Set(state.completedNodes);
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const manualSet = new Set(state.clearedBosses);
  const advisorySet = advisoryFromTelemetry(state.telemetry);
  const verifiedSet = new Set(uniqueValid(verified?.verifiedBossIds, bossIds));

  const voyagePct = Math.round((state.completedNodes.length / VOYAGE_NODES.length) * 100);
  const bossXp = BOSS_AUDITS.reduce((sum, b) => sum + (verifiedSet.has(b.id) ? b.xp : 0), 0);
  const maxXp = BOSS_AUDITS.reduce((sum, b) => sum + b.xp, 0);
  const advEval = evaluateAdventures(state.completedAdventureSteps);
  const xp = bossXp;
  const totalScoreXp = bossXp + advEval.adventureXp;
  const hullShields = verifiedSet.size;
  const tierInfo = computeTier(xp);

  const nextNode = VOYAGE_NODES.find((n) => !nodeSet.has(n.id)) ?? null;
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

  const clocks = [
    { id: 'clock-cadence', label: 'Shipping Cadence', filled: Math.min(4, state.weeklyStreak), segments: 4 },
    { id: 'clock-js', label: 'JS Budget <= 15 KB', filled: verifiedSet.has('hydra-bloat') ? 4 : 1, segments: 4 },
    { id: 'clock-secrets', label: 'Clean Secrets & PQ Edge', filled: verifiedSet.has('siren-secrets') ? 4 : 1, segments: 4 },
    { id: 'clock-edge', label: '$0 Edge Route Lock', filled: verifiedSet.has('kraken-drift') ? 4 : 1, segments: 4 },
    { id: 'clock-aeo', label: 'AEO & Lighthouse 95+', filled: verifiedSet.has('leviathan-lag') && verifiedSet.has('phantom-fog') ? 4 : verifiedSet.has('leviathan-lag') || verifiedSet.has('phantom-fog') ? 2 : 1, segments: 4 },
  ];

  return {
    state,
    voyagePct,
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
    completedNodes: ev.state.completedNodes,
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
