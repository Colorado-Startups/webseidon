/**
 * Pure deterministic Webseidon 3D Harbor engine (< 1.5 ms evaluation, zero DOM deps).
 * Combines 5-Node Endowed Voyage (20% base), Express Mode, 5 Sea-Monster Boss Audits,
 * 5 Hull Shields, 10-Card Maritime Deck, Site Clocks, Weekly Flame, and $0 snapshot state.
 */

export const SITE_CLASSES = [
  { id: 'portfolio', label: 'Harbor Folio', summary: 'Founder profile, work showcase, and contact card.' },
  { id: 'startup', label: 'Launch Beacon', summary: 'Startup product hero, trust ledger, and CTA flow.' },
  { id: 'docs', label: 'Atlas Wiki', summary: 'Visual architecture docs, API tables, and guides.' },
  { id: 'waitlist', label: 'Signal Gate', summary: 'Focused single-goal waitlist and release tracker.' },
];

export const VOYAGE_NODES = [
  { id: 'node-anchor', order: 1, title: 'Anchor Class', summary: 'Pick site class and Brand Light canvas (endowed at install).' },
  { id: 'node-harbor', order: 2, title: 'Cloudflare Harbor', summary: 'Connect Cloudflare PKCE OAuth ($0 No-Card Free Tier).' },
  { id: 'node-forge', order: 3, title: 'GitHub Forge', summary: 'Provision public/private repo via Device Flow.' },
  { id: 'node-trident', order: 4, title: 'Trident MCP', summary: 'Pair desktop AI client via Streamable HTTP /mcp.' },
  { id: 'node-lantern', order: 5, title: 'Harbor Live', summary: 'Sail live on Cloudflare Workers and clear Boss Audits.' },
];

export const BOSS_AUDITS = [
  { id: 'siren-secrets', order: 1, shield: 'Shield 1: Clean Hull', monster: 'Siren of Secrets', xp: 180, summary: 'Zero secrets in git, zero inline scripts, strict CSP headers.' },
  { id: 'hydra-bloat', order: 2, shield: 'Shield 2: Lean Rig', monster: 'Hydra of Bloat', xp: 260, summary: 'Startup JavaScript <= 15 KB and optimized WebP/AVIF media.' },
  { id: 'kraken-drift', order: 3, shield: 'Shield 3: Zero-Card Edge', monster: 'Kraken of Drift', xp: 320, summary: 'run_worker_first scoped to ["/mcp", "/api/*"] on $0 Free Workers.' },
  { id: 'leviathan-lag', order: 4, shield: 'Shield 4: Navy Beacon', monster: 'Leviathan of Lag', xp: 560, summary: 'CLS <= 0.1, Lighthouse >= 95, #001970 light-first contrast.' },
  { id: 'phantom-fog', order: 5, shield: 'Shield 5: Open Chart', monster: 'Phantom of the Fog', xp: 880, summary: 'Sitemap live, custom domain verified, zero broken or stale links.' },
];

export const HARBOR_TIERS = [
  { id: 'tidepool', label: 'Tidepool', minXp: 0 },
  { id: 'cove', label: 'Cove', minXp: 150 },
  { id: 'breakwater', label: 'Breakwater', minXp: 400 },
  { id: 'drydock', label: 'Drydock', minXp: 800 },
  { id: 'bastion', label: 'Bastion', minXp: 1400 },
  { id: 'citadel', label: 'Citadel of the Tides', minXp: 2200 },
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
  { id: 'card-copilot', wing: 'MCP', label: 'AI Instruction Chart', bossId: 'phantom-fog' },
  { id: 'card-sitemap', wing: 'SEO', label: 'Sitemap and Origin Lock', bossId: 'phantom-fog' },
];

export const DESKTOP_CLIENTS = [
  { id: 'claude', label: 'Claude Desktop / Code', mcpConfigPath: 'claude_desktop_config.json' },
  { id: 'vscode', label: 'VS Code / Copilot', mcpConfigPath: '.vscode/mcp.json' },
  { id: 'cursor', label: 'Cursor', mcpConfigPath: '.cursor/mcp.json' },
  { id: 'goose', label: 'Goose Desktop', mcpConfigPath: 'config.yaml' },
  { id: 'opencode', label: 'OpenCode', mcpConfigPath: 'opencode.json' },
  { id: 'zed', label: 'Zed', mcpConfigPath: 'settings.json' },
  { id: 'antigravity', label: 'Antigravity', mcpConfigPath: 'mcp_config.json' },
];

export const DEFAULT_HARBOR_STATE = Object.freeze({
  schemaVersion: 1,
  siteClass: 'startup',
  siteName: 'my-startup-site',
  workersUrl: 'https://my-startup-site.workers.dev',
  client: 'claude',
  expressMode: false,
  completedNodes: ['node-anchor'],
  clearedBosses: [],
  weeklyStreak: 1,
  graceWeeksUsed: 0,
  lastShippedIso: null,
});

function uniqueValid(list, validSet) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item === 'string' && validSet.has(item)) seen.add(item);
  }
  return [...seen];
}

export function normalizeState(raw = {}) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? src.siteClass : DEFAULT_HARBOR_STATE.siteClass;
  const client = DESKTOP_CLIENTS.some((c) => c.id === src.client) ? src.client : DEFAULT_HARBOR_STATE.client;
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const nodes = uniqueValid(['node-anchor', ...(Array.isArray(src.completedNodes) ? src.completedNodes : [])], nodeIds);
  const bosses = uniqueValid(Array.isArray(src.clearedBosses) ? src.clearedBosses : [], bossIds);
  const cleanName = String(src.siteName || DEFAULT_HARBOR_STATE.siteName)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/^-+|-+$/g, '') || DEFAULT_HARBOR_STATE.siteName;
  let safeUrl = `https://${cleanName}.workers.dev`;
  try {
    const parsed = new URL(String(src.workersUrl || safeUrl));
    const isLocalHttp = parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
    if (parsed.protocol === 'https:' || isLocalHttp) {
      safeUrl = parsed.origin;
    }
  } catch {
    safeUrl = `https://${cleanName}.workers.dev`;
  }
  return {
    schemaVersion: 1,
    siteClass,
    siteName: cleanName,
    workersUrl: safeUrl,
    client,
    expressMode: Boolean(src.expressMode),
    completedNodes: nodes,
    clearedBosses: bosses,
    weeklyStreak: Math.max(0, Math.min(520, Number(src.weeklyStreak ?? 1) || 0)),
    graceWeeksUsed: src.graceWeeksUsed ? 1 : 0,
    lastShippedIso: typeof src.lastShippedIso === 'string' && src.lastShippedIso ? src.lastShippedIso : null,
  };
}

export function toggleVoyageNode(completedNodes, nodeId) {
  if (nodeId === 'node-anchor') return normalizeState({ completedNodes }).completedNodes;
  const valid = new Set(VOYAGE_NODES.map((n) => n.id));
  if (!valid.has(nodeId)) return normalizeState({ completedNodes }).completedNodes;
  const next = new Set(Array.isArray(completedNodes) ? completedNodes : []);
  if (next.has(nodeId)) next.delete(nodeId);
  else next.add(nodeId);
  next.add('node-anchor');
  return [...next].filter((id) => valid.has(id));
}

export function toggleBossAudit(clearedBosses, bossId) {
  const valid = new Set(BOSS_AUDITS.map((b) => b.id));
  if (!valid.has(bossId)) return uniqueValid(clearedBosses, valid);
  const next = new Set(uniqueValid(clearedBosses, valid));
  if (next.has(bossId)) next.delete(bossId);
  else next.add(bossId);
  return [...next];
}

export function buildMcpSnippet(workersUrl, clientId) {
  const safe = normalizeState({ workersUrl, client: clientId });
  const endpoint = `${safe.workersUrl.replace(/\/+$/, '')}/mcp`;
  const client = DESKTOP_CLIENTS.find((c) => c.id === safe.client) ?? DESKTOP_CLIENTS[0];
  if (client.id === 'vscode') {
    return {
      configPath: client.mcpConfigPath,
      format: 'json',
      config: { servers: { webseidon: { type: 'http', url: endpoint } } },
    };
  }
  if (client.id === 'opencode') {
    return {
      configPath: client.mcpConfigPath,
      format: 'json',
      config: {
        $schema: 'https://opencode.ai/config.json',
        mcp: { webseidon: { type: 'remote', url: endpoint, enabled: true } },
      },
    };
  }
  if (client.id === 'zed') {
    return {
      configPath: client.mcpConfigPath,
      format: 'json',
      config: { context_servers: { webseidon: { url: endpoint } } },
    };
  }
  if (client.id === 'goose') {
    const config = {
      extensions: {
        webseidon: {
          name: 'Webseidon Harbor',
          type: 'streamable_http',
          uri: endpoint,
          enabled: true,
          timeout: 300,
        },
      },
    };
    return {
      configPath: client.mcpConfigPath,
      format: 'yaml',
      config,
      configText: [
        'extensions:',
        '  webseidon:',
        '    name: Webseidon Harbor',
        '    type: streamable_http',
        `    uri: ${endpoint}`,
        '    enabled: true',
        '    timeout: 300',
      ].join('\n'),
    };
  }
  if (client.id === 'antigravity') {
    return {
      configPath: client.mcpConfigPath,
      format: 'json',
      config: { mcpServers: { webseidon: { serverUrl: endpoint } } },
    };
  }
  return {
    configPath: client.mcpConfigPath,
    format: 'json',
    config: { mcpServers: { webseidon: { type: 'http', url: endpoint } } },
  };
}

export function computeTier(xp) {
  let current = HARBOR_TIERS[0];
  for (const t of HARBOR_TIERS) {
    if (xp >= t.minXp) current = t;
  }
  const idx = HARBOR_TIERS.findIndex((t) => t.id === current.id);
  const nextTier = HARBOR_TIERS[idx + 1] ?? null;
  return { current, nextTier, xpToNext: nextTier ? Math.max(0, nextTier.minXp - xp) : 0 };
}

export function evaluateHarbor(raw = {}) {
  const state = normalizeState(raw);
  const nodeSet = new Set(state.completedNodes);
  const bossSet = new Set(state.clearedBosses);

  const voyagePct = Math.round((state.completedNodes.length / VOYAGE_NODES.length) * 100);
  const xp = BOSS_AUDITS.reduce((sum, b) => sum + (bossSet.has(b.id) ? b.xp : 0), 0);
  const maxXp = BOSS_AUDITS.reduce((sum, b) => sum + b.xp, 0);
  const hullShields = state.clearedBosses.length;
  const tierInfo = computeTier(xp);

  const nextNode = VOYAGE_NODES.find((n) => !nodeSet.has(n.id)) ?? null;
  const nextBoss = BOSS_AUDITS.find((b) => !bossSet.has(b.id)) ?? null;
  const mcp = buildMcpSnippet(state.workersUrl, state.client);

  const deck = HARBOR_DECK.map((card) => ({
    ...card,
    unlocked: bossSet.has(card.bossId),
    rank: bossSet.has(card.bossId) ? (xp >= 1400 ? 3 : xp >= 800 ? 2 : 1) : 0,
  }));

  const clocks = [
    { id: 'clock-cadence', label: 'Shipping Cadence', filled: Math.min(4, state.weeklyStreak), segments: 4 },
    { id: 'clock-js', label: 'JS Budget <= 15 KB', filled: bossSet.has('hydra-bloat') ? 4 : 1, segments: 4 },
    { id: 'clock-secrets', label: 'Clean Secrets & CSP', filled: bossSet.has('siren-secrets') ? 4 : 1, segments: 4 },
    { id: 'clock-edge', label: '$0 Edge Route Lock', filled: bossSet.has('kraken-drift') ? 4 : 1, segments: 4 },
  ];

  return {
    state,
    voyagePct,
    xp,
    maxXp,
    hullShields,
    maxShields: BOSS_AUDITS.length,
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

export function exportHarborSnapshot(raw = {}) {
  const ev = evaluateHarbor(raw);
  return {
    schemaVersion: 1,
    character: 'Webseidon',
    generatedAt: ev.state.lastShippedIso || 'snapshot-local',
    siteClass: ev.state.siteClass,
    siteName: ev.state.siteName,
    workersUrl: ev.state.workersUrl,
    expressMode: ev.state.expressMode,
    voyagePct: ev.voyagePct,
    completedNodes: ev.state.completedNodes,
    clearedBosses: ev.state.clearedBosses,
    hullShields: ev.hullShields,
    tier: ev.tier.id,
    xp: ev.xp,
    weeklyStreak: ev.state.weeklyStreak,
    graceWeeksUsed: ev.state.graceWeeksUsed,
  };
}

export function parseHarborSnapshot(jsonText) {
  const parsed = JSON.parse(String(jsonText));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Number(parsed.schemaVersion) !== 1) {
    throw new Error('Invalid .webseidon/harbor.json snapshot schemaVersion');
  }
  return evaluateHarbor(parsed);
}
