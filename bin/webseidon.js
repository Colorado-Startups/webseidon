#!/usr/bin/env node

// packages/cli/index.ts
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// packages/core/clients.ts
var DESKTOP_CLIENTS = [
  { id: "chatgpt", label: "ChatGPT / Codex", category: "cloud", mcpConfigPath: ".codex/config.toml", format: "toml" },
  { id: "vscode", label: "VS Code / Copilot", category: "ide", mcpConfigPath: ".vscode/mcp.json", format: "json", supportsLoopback: true },
  { id: "claude", label: "Claude Desktop / Code", category: "desktop", mcpConfigPath: ".mcp.json", format: "json", supportsLoopback: true },
  { id: "grok", label: "Grok Build / Cursor", category: "ide", mcpConfigPath: ".cursor/mcp.json", format: "json", supportsLoopback: true },
  { id: "devin", label: "Devin Desktop / CLI", category: "desktop", mcpConfigPath: ".devin/mcp_config.json", format: "json", supportsLoopback: true },
  { id: "opencode", label: "OpenCode", category: "desktop", mcpConfigPath: "opencode.json", format: "json", supportsLoopback: true },
  { id: "lmstudio", label: "LM Studio", category: "desktop", mcpConfigPath: "mcp-configs/lmstudio/mcp.json", format: "json", supportsLoopback: true },
  { id: "antigravity", label: "Antigravity", category: "desktop", mcpConfigPath: "mcp-configs/antigravity/mcp_config.json", format: "json", supportsLoopback: true },
  { id: "anythingllm", label: "AnythingLLM", category: "desktop", mcpConfigPath: "mcp-configs/anythingllm/anythingllm_mcp_servers.json", format: "json", supportsLoopback: true },
  { id: "goose", label: "Goose Desktop", category: "desktop", mcpConfigPath: "mcp-configs/goose/config.yaml", format: "yaml", supportsLoopback: true },
  { id: "zed", label: "Zed Desktop", category: "ide", mcpConfigPath: "mcp-configs/zed/settings.json", format: "json", supportsLoopback: true },
  { id: "m365", label: "Microsoft 365 Copilot", category: "enterprise", mcpConfigPath: "mcp-configs/m365/declarative-agent.json", format: "json" },
  { id: "generic", label: "Any Streamable HTTP AI", category: "generic", mcpConfigPath: "mcp-configs/generic/mcp.json", format: "json", supportsLoopback: true }
];
var CLIENT_ALIASES = {
  cursor: "grok",
  codex: "chatgpt",
  copilot: "vscode"
};
function resolveClientId(rawClient) {
  const key = String(rawClient ?? "").trim().toLowerCase();
  const mapped = CLIENT_ALIASES[key] ?? key;
  return DESKTOP_CLIENTS.some((c) => c.id === mapped) ? mapped : "claude";
}
function sanitizeSiteSlug(rawName, fallback = "my-startup-site") {
  const clean = String(rawName ?? fallback).toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "");
  return clean || fallback;
}
function sanitizeWorkersUrl(rawUrl, fallbackSiteName = "my-startup-site") {
  const fallback = `https://${sanitizeSiteSlug(fallbackSiteName)}.workers.dev`;
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl);
    const isLocalHttp = parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    if (parsed.protocol === "https:" || isLocalHttp) {
      return parsed.origin;
    }
  } catch {
    return fallback;
  }
  return fallback;
}
function buildMcpSnippet(workersUrl, clientId) {
  const resolvedId = resolveClientId(clientId);
  const safeOrigin = sanitizeWorkersUrl(workersUrl);
  const endpoint = `${safeOrigin.replace(/\/+$/, "")}/mcp`;
  const client = DESKTOP_CLIENTS.find((c) => c.id === resolvedId) ?? DESKTOP_CLIENTS[0];
  if (client.id === "chatgpt") {
    const config2 = {
      mcp_servers: {
        webseidon: {
          url: endpoint,
          transport: "streamable_http"
        }
      }
    };
    const configText = [
      "[mcp_servers.webseidon]",
      `url = "${endpoint}"`,
      'transport = "streamable_http"'
    ].join("\n");
    return { clientId: client.id, configPath: client.mcpConfigPath, format: "toml", endpoint, config: config2, configText };
  }
  if (client.id === "vscode") {
    const config2 = { servers: { webseidon: { type: "http", url: endpoint } } };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: "json", endpoint, config: config2, configText: JSON.stringify(config2, null, 2) };
  }
  if (client.id === "opencode") {
    const config2 = {
      $schema: "https://opencode.ai/config.json",
      mcp: { webseidon: { type: "remote", url: endpoint, enabled: true } }
    };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: "json", endpoint, config: config2, configText: JSON.stringify(config2, null, 2) };
  }
  if (client.id === "zed") {
    const config2 = { context_servers: { webseidon: { url: endpoint } } };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: "json", endpoint, config: config2, configText: JSON.stringify(config2, null, 2) };
  }
  if (client.id === "goose") {
    const config2 = {
      extensions: {
        webseidon: {
          name: "Webseidon Harbor",
          type: "streamable_http",
          uri: endpoint,
          enabled: true,
          timeout: 300
        }
      }
    };
    const configText = [
      "extensions:",
      "  webseidon:",
      "    name: Webseidon Harbor",
      "    type: streamable_http",
      `    uri: ${endpoint}`,
      "    enabled: true",
      "    timeout: 300"
    ].join("\n");
    return { clientId: client.id, configPath: client.mcpConfigPath, format: "yaml", endpoint, config: config2, configText };
  }
  if (client.id === "antigravity") {
    const config2 = { mcpServers: { webseidon: { serverUrl: endpoint } } };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: "json", endpoint, config: config2, configText: JSON.stringify(config2, null, 2) };
  }
  if (client.id === "m365") {
    const config2 = {
      $schema: "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.4/schema.json",
      version: "v1.4",
      name: "Webseidon Harbor",
      description: "Audit website structure, theme, SEO, AEO, and Cloudflare Free Edge over Remote /mcp.",
      instructions: "Connect to the Webseidon Streamable HTTP /mcp action to inspect Voyage nodes, Adventure skills, Boss Audits, preview URLs, and blueprints without modifying user credentials.",
      actions: [{ id: "webseidon", file: "mcp-plugin.json" }]
    };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: "json", endpoint, config: config2, configText: JSON.stringify(config2, null, 2) };
  }
  const config = { mcpServers: { webseidon: { type: "http", url: endpoint } } };
  return { clientId: client.id, configPath: client.mcpConfigPath, format: "json", endpoint, config, configText: JSON.stringify(config, null, 2) };
}
function buildM365PluginManifest(workersUrl) {
  const endpoint = `${sanitizeWorkersUrl(workersUrl).replace(/\/+$/, "")}/mcp`;
  return {
    $schema: "https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json",
    schema_version: "v2.4",
    name_for_human: "Webseidon Harbor",
    description_for_human: "Read-only website Voyage, 8 Adventures, Boss Audits, and Cloudflare Workers preview links.",
    namespace: "webseidon",
    functions: [
      { name: "audit_harbor", description: "Evaluate Harbor state and boss readiness." },
      { name: "suggest_next_node", description: "Recommend the next Voyage, Adventure, or Boss step." },
      { name: "get_preview_url", description: "Build a Cloudflare Workers preview URL and audit checklist." }
    ],
    runtimes: [
      {
        type: "RemoteMCPServer",
        auth: { type: "None" },
        spec: { url: endpoint },
        run_for_functions: ["audit_harbor", "suggest_next_node", "get_preview_url"]
      }
    ]
  };
}

// packages/core/adventures.ts
var ADVENTURES = [
  {
    id: "adv-structure",
    order: 1,
    wing: "craft",
    requirement: "F",
    title: "Website Structure",
    summary: "Assign one outcome and one signature move per URL, then generate semantic Astro routes.",
    bossId: "siren-secrets",
    xpReward: 120,
    steps: [
      { id: "struct-roles", label: "Define Home, Product, Pricing, and Docs page roles", outputFile: "docs/page-roles.md" },
      { id: "struct-nav", label: "Lock clean semantic landmarks and zero orphan grid rows", outputFile: "src/layouts/BaseLayout.astro" }
    ]
  },
  {
    id: "adv-theme",
    order: 2,
    wing: "craft",
    requirement: "G",
    title: "Website Theme",
    summary: "Configure Colorado Light (#001970 ink floor), accessible contrast, type scale, and Pause Motion.",
    bossId: "leviathan-lag",
    xpReward: 140,
    steps: [
      { id: "theme-tokens", label: "Lock #001970 ink floor and WCAG AA light surface tokens", outputFile: "src/styles/tokens.css" },
      { id: "theme-motion", label: "Wire Pause motion button with prefers-reduced-motion persistence", outputFile: "src/components/MotionToggle.astro" }
    ]
  },
  {
    id: "adv-brand",
    order: 3,
    wing: "craft",
    requirement: "H",
    title: "Brand Guidelines",
    summary: "Codify voice rules, zero em dashes, AI disclosures, and <25k-tri GLB asset provenance.",
    bossId: "siren-secrets",
    xpReward: 140,
    steps: [
      { id: "brand-design", label: "Write DESIGN.md + art record + zero em-dash voice rules", outputFile: "DESIGN.md" },
      { id: "brand-disclosure", label: "Add transparent AI provenance and XMP metadata checks", outputFile: "docs/art-record.md" }
    ]
  },
  {
    id: "adv-seo",
    order: 4,
    wing: "reach",
    requirement: "I",
    title: "SEO Mastery",
    summary: "Ship canonical meta, OpenGraph, sitemap.xml, Organization JSON-LD, <=15 KB JS, and CLS <= 0.1.",
    bossId: "hydra-bloat",
    xpReward: 180,
    steps: [
      { id: "seo-meta", label: "Generate canonical tags, OpenGraph metadata, and @astrojs/sitemap", outputFile: "astro.config.mjs" },
      { id: "seo-cwv", label: "Verify startup JS <= 15 KB gzip and Lighthouse Performance >= 95", outputFile: "tests/e2e/budget.spec.ts" }
    ]
  },
  {
    id: "adv-aeo",
    order: 5,
    wing: "reach",
    requirement: "J",
    title: "AEO & AI Findability",
    summary: "Serve /llms.txt, /llms-full.txt, read-only /mcp, server.json, FAQPage schema, and 40-60w answers.",
    bossId: "phantom-fog",
    xpReward: 220,
    steps: [
      { id: "aeo-llms", label: "Publish /llms.txt, /llms-full.txt, and open AI crawler robots.txt", outputFile: "src/pages/llms.txt.ts" },
      { id: "aeo-mcp", label: "Expose read-only /mcp + server.json + FAQPage JSON-LD schema", outputFile: "server.json" }
    ]
  },
  {
    id: "adv-security",
    order: 6,
    wing: "fortress",
    requirement: "K",
    title: "Security & Privacy Shield",
    summary: "Enforce strict SHA-256 script CSP, zero secrets in git, same-origin assets, and GPC/DNT privacy.",
    bossId: "siren-secrets",
    xpReward: 160,
    steps: [
      { id: "sec-csp", label: "Generate deterministic SHA-256 CSP hashes and public/_headers", outputFile: "public/_headers" },
      { id: "sec-privacy", label: "Verify zero third-party trackers, stripped EXIF, and GPC support", outputFile: "tests/e2e/origin.spec.ts" }
    ]
  },
  {
    id: "adv-domain",
    order: 7,
    wing: "fortress",
    requirement: "K",
    title: "Custom Domain, DNSSEC & Email",
    summary: "Connect custom domain on Cloudflare, enable DNSSEC, and verify SPF, DKIM, and DMARC records.",
    bossId: "kraken-drift",
    xpReward: 160,
    steps: [
      { id: "dom-dns", label: 'Route custom domain with scoped run_worker_first ["/mcp", "/api/*"]', outputFile: "wrangler.jsonc" },
      { id: "dom-dnssec", label: "Enable DNSSEC and verify SPF/DKIM/DMARC mail posture", outputFile: "docs/dns-checklist.md" }
    ]
  },
  {
    id: "adv-launch",
    order: 8,
    wing: "fortress",
    requirement: "K",
    title: "Launch Loop & Repo Governance",
    summary: "Enable Workers Preview URLs, GitHub Project Board, Visual Wiki, and Weekly Flame cadence.",
    bossId: "phantom-fog",
    xpReward: 180,
    steps: [
      { id: "launch-board", label: "Initialize GitHub Project Board and Mermaid Visual Wiki", outputFile: "docs/wiki/Home.md" },
      { id: "launch-preview", label: "Enable pre-merge Workers Preview URLs and Weekly Flame checks", outputFile: ".github/workflows/deploy.yml" }
    ]
  }
];
function validAdventureStepIds() {
  return new Set(ADVENTURES.flatMap((a) => a.steps.map((s) => s.id)));
}
function evaluateAdventures(completedSteps) {
  const doneSet = new Set(completedSteps);
  let adventureXp = 0;
  let completedAdventures = 0;
  const adventures = ADVENTURES.map((adv) => {
    const steps = adv.steps.map((s) => ({ ...s, done: doneSet.has(s.id) }));
    const completedCount = steps.filter((s) => s.done).length;
    const completed = completedCount === steps.length;
    if (completed) {
      adventureXp += adv.xpReward;
      completedAdventures += 1;
    }
    return {
      ...adv,
      completedCount,
      totalCount: steps.length,
      completed,
      steps
    };
  });
  return { adventures, adventureXp, completedAdventures };
}

// packages/core/harbor-model.ts
var SITE_CLASSES = [
  { id: "portfolio", label: "Harbor Folio", summary: "Founder profile, work showcase, and contact card." },
  { id: "startup", label: "Launch Beacon", summary: "Startup product hero, trust ledger, and CTA flow." },
  { id: "docs", label: "Atlas Wiki", summary: "Visual architecture docs, API tables, and guides." },
  { id: "waitlist", label: "Signal Gate", summary: "Focused single-goal waitlist and release tracker." }
];
var VOYAGE_NODES = [
  { id: "node-ai", order: 1, requirement: "A", title: "Pair AI Desktop", summary: "Connect any of 13+ AI desktop or cloud clients via Remote /mcp + SKILL.md (20% endowed)." },
  { id: "node-github", order: 2, requirement: "B-E", title: "GitHub Forge", summary: "Configure Personal, Org, or Enterprise Cloud account and seed Astro + Board + Wiki repo." },
  { id: "node-cloudflare", order: 3, requirement: "C2-E2", title: "Cloudflare Harbor", summary: "Connect Personal ($0 Free) or Business Cloudflare account via PKCE and click Approve." },
  { id: "node-live", order: 4, requirement: "A+E2", title: "Harbor Live & Sync", summary: "Publish live on Cloudflare Workers and auto-upgrade AI client to your .workers.dev/mcp." },
  { id: "node-adventures", order: 5, requirement: "F-K", title: "Unlock 8 Adventures", summary: "Master Structure, Theme, Brand, SEO, AEO, Security, Domain, and Launch Loop." }
];
var BOSS_AUDITS = [
  {
    id: "siren-secrets",
    order: 1,
    shield: "Shield 1: Clean Hull",
    monster: "Siren of Secrets",
    xp: 180,
    hpMax: 100,
    summary: "Zero secrets in git, zero inline scripts, strict SHA-256 CSP, cookie-free GPC headers.",
    weakSpotPrompt: "Audit my repo for secret patterns, inline scripts, and generate strict public/_headers CSP."
  },
  {
    id: "hydra-bloat",
    order: 2,
    shield: "Shield 2: Lean Rig",
    monster: "Hydra of Bloat",
    xp: 260,
    hpMax: 100,
    summary: "Startup JavaScript <= 15 KB gzip, WebP/AVIF media, and lazy 3D asset loading.",
    weakSpotPrompt: "Measure initial JS gzip bytes and code-split heavy modules with dynamic import() under 15 KB."
  },
  {
    id: "kraken-drift",
    order: 3,
    shield: "Shield 3: Zero-Card Edge",
    monster: "Kraken of Drift",
    xp: 320,
    hpMax: 100,
    summary: 'run_worker_first scoped strictly to ["/mcp", "/api/*"] on $0 Free Workers.',
    weakSpotPrompt: "Check wrangler.jsonc so static assets bypass Worker invocations and stay on $0 unlimited delivery."
  },
  {
    id: "leviathan-lag",
    order: 4,
    shield: "Shield 4: Navy Beacon",
    monster: "Leviathan of Lag",
    xp: 560,
    hpMax: 100,
    summary: "CLS <= 0.1, Lighthouse >= 95, #001970 light-first contrast, and Pause motion switch.",
    weakSpotPrompt: "Inspect Lighthouse performance, CLS, contrast against #001970, and verify the Pause motion button."
  },
  {
    id: "phantom-fog",
    order: 5,
    shield: "Shield 5: Open Chart",
    monster: "Phantom of the Fog",
    xp: 880,
    hpMax: 100,
    summary: "/llms.txt, /mcp + server.json, JSON-LD schema, sitemap live, and zero broken links.",
    weakSpotPrompt: "Verify /llms.txt, /mcp health, Organization/FAQPage JSON-LD, sitemap.xml, and open AI robots.txt."
  }
];
var HARBOR_TIERS = [
  { id: "tidepool", label: "Tidepool", minXp: 0, visualUpgrade: "base-mooring" },
  { id: "cove", label: "Cove", minXp: 150, visualUpgrade: "dock-lantern" },
  { id: "breakwater", label: "Breakwater", minXp: 400, visualUpgrade: "shield-ring" },
  { id: "drydock", label: "Drydock", minXp: 800, visualUpgrade: "cranes-radar" },
  { id: "bastion", label: "Bastion", minXp: 1400, visualUpgrade: "twin-beacons" },
  { id: "citadel", label: "Citadel of the Tides", minXp: 2200, visualUpgrade: "citadel-fortress" }
];
var HARBOR_DECK = [
  { id: "card-role", wing: "Craft", label: "Page Role Charter", bossId: "siren-secrets" },
  { id: "card-navy", wing: "Craft", label: "Brand Navy Plate", bossId: "leviathan-lag" },
  { id: "card-csp", wing: "Craft", label: "Strict CSP Barrier", bossId: "siren-secrets" },
  { id: "card-budget", wing: "Speed", label: "15 KB JS Budget", bossId: "hydra-bloat" },
  { id: "card-cls", wing: "Speed", label: "Zero Layout Shift", bossId: "leviathan-lag" },
  { id: "card-worker", wing: "Edge", label: "Scoped Worker Route", bossId: "kraken-drift" },
  { id: "card-headers", wing: "Edge", label: "Edge Cache Header", bossId: "kraken-drift" },
  { id: "card-mcp", wing: "MCP", label: "Remote /mcp Beacon", bossId: "hydra-bloat" },
  { id: "card-aeo", wing: "AEO", label: "llms.txt & JSON-LD Chart", bossId: "phantom-fog" },
  { id: "card-sitemap", wing: "SEO", label: "Sitemap and Origin Lock", bossId: "phantom-fog" }
];
var DEFAULT_HARBOR_STATE = Object.freeze({
  schemaVersion: 2,
  siteClass: "startup",
  siteName: "my-startup-site",
  workersUrl: "https://my-startup-site.workers.dev",
  githubMode: "personal",
  githubOwner: "",
  cloudflareMode: "personal",
  client: "claude",
  expressMode: false,
  completedNodes: ["node-ai"],
  clearedBosses: [],
  completedAdventureSteps: [],
  telemetry: {},
  weeklyStreak: 1,
  graceWeeksUsed: 0,
  lastShippedIso: null
});
var V1_NODE_MAP = {
  "node-anchor": "node-ai",
  "node-trident": "node-ai",
  "node-forge": "node-github",
  "node-harbor": "node-cloudflare",
  "node-lantern": "node-live"
};
function uniqueValid(list, validSet, legacyMap) {
  if (!Array.isArray(list)) return [];
  const seen = /* @__PURE__ */ new Set();
  for (const rawItem of list) {
    if (typeof rawItem !== "string") continue;
    const item = legacyMap?.[rawItem] ?? rawItem;
    if (validSet.has(item)) seen.add(item);
  }
  return [...seen];
}
function clampTelemetry(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const src = raw;
  const num = (v, min, max) => {
    if (typeof v !== "number" && (typeof v !== "string" || v.trim() === "")) return void 0;
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : void 0;
  };
  const bool = (v) => typeof v === "boolean" ? v : void 0;
  return {
    ...num(src.lighthouseScore, 0, 100) !== void 0 ? { lighthouseScore: num(src.lighthouseScore, 0, 100) } : {},
    ...num(src.cls, 0, 10) !== void 0 ? { cls: num(src.cls, 0, 10) } : {},
    ...num(src.initialJsGzipBytes, 0, 5e6) !== void 0 ? { initialJsGzipBytes: num(src.initialJsGzipBytes, 0, 5e6) } : {},
    ...num(src.pageViewsMonthly, 0, 1e8) !== void 0 ? { pageViewsMonthly: num(src.pageViewsMonthly, 0, 1e8) } : {},
    ...bool(src.hasLlmsTxt) !== void 0 ? { hasLlmsTxt: bool(src.hasLlmsTxt) } : {},
    ...bool(src.hasServerJson) !== void 0 ? { hasServerJson: bool(src.hasServerJson) } : {},
    ...bool(src.hasCspHeaders) !== void 0 ? { hasCspHeaders: bool(src.hasCspHeaders) } : {},
    ...bool(src.scopedWorker) !== void 0 ? { scopedWorker: bool(src.scopedWorker) } : {},
    ...typeof src.measuredAtIso === "string" && src.measuredAtIso ? { measuredAtIso: src.measuredAtIso.slice(0, 64) } : {}
  };
}
function normalizeState(raw = {}) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? src.siteClass : DEFAULT_HARBOR_STATE.siteClass;
  const client = resolveClientId(src.client);
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const advStepIds = validAdventureStepIds();
  const nodes = uniqueValid(["node-ai", ...Array.isArray(src.completedNodes) ? src.completedNodes : []], nodeIds, V1_NODE_MAP);
  const bosses = uniqueValid(src.clearedBosses, bossIds);
  const adventureSteps = uniqueValid(src.completedAdventureSteps, advStepIds);
  const rawSiteName = typeof src.siteName === "string" && src.siteName.trim() ? src.siteName : DEFAULT_HARBOR_STATE.siteName;
  const cleanName = sanitizeSiteSlug(rawSiteName, DEFAULT_HARBOR_STATE.siteName);
  const githubMode = src.githubMode === "organization" || src.githubMode === "enterprise" ? src.githubMode : "personal";
  const cloudflareMode = src.cloudflareMode === "business" ? "business" : "personal";
  const githubOwner = typeof src.githubOwner === "string" ? src.githubOwner.trim().replace(/[^a-zA-Z0-9-]/g, "").slice(0, 39) : "";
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
    lastShippedIso: typeof src.lastShippedIso === "string" && src.lastShippedIso ? src.lastShippedIso : null
  };
}
function computeTier(xp) {
  let current = HARBOR_TIERS[0];
  for (const t of HARBOR_TIERS) {
    if (xp >= t.minXp) current = t;
  }
  const idx = HARBOR_TIERS.findIndex((t) => t.id === current.id);
  const nextTier = HARBOR_TIERS[idx + 1] ?? null;
  return { current, nextTier, xpToNext: nextTier ? Math.max(0, nextTier.minXp - xp) : 0 };
}
function autoClearedFromTelemetry(t) {
  const out = /* @__PURE__ */ new Set();
  if (t.hasCspHeaders) out.add("siren-secrets");
  if (t.initialJsGzipBytes !== void 0 && t.initialJsGzipBytes <= 15360) out.add("hydra-bloat");
  if (t.scopedWorker) out.add("kraken-drift");
  if (t.lighthouseScore !== void 0 && t.lighthouseScore >= 95 && (t.cls === void 0 || t.cls <= 0.1)) {
    out.add("leviathan-lag");
  }
  if (t.hasLlmsTxt && t.hasServerJson) out.add("phantom-fog");
  return out;
}
function evaluateHarbor(raw = {}) {
  const state = normalizeState(raw);
  const nodeSet = new Set(state.completedNodes);
  const telemetryCleared = autoClearedFromTelemetry(state.telemetry);
  const bossSet = /* @__PURE__ */ new Set([...state.clearedBosses, ...telemetryCleared]);
  const voyagePct = Math.round(state.completedNodes.length / VOYAGE_NODES.length * 100);
  const bossXp = BOSS_AUDITS.reduce((sum, b) => sum + (bossSet.has(b.id) ? b.xp : 0), 0);
  const maxXp = BOSS_AUDITS.reduce((sum, b) => sum + b.xp, 0);
  const advEval = evaluateAdventures(state.completedAdventureSteps);
  const xp = bossXp;
  const totalScoreXp = bossXp + advEval.adventureXp;
  const hullShields = bossSet.size;
  const tierInfo = computeTier(xp);
  const nextNode = VOYAGE_NODES.find((n) => !nodeSet.has(n.id)) ?? null;
  const nextBoss = BOSS_AUDITS.find((b) => !bossSet.has(b.id)) ?? null;
  const mcp = buildMcpSnippet(state.workersUrl, state.client);
  const bosses = BOSS_AUDITS.map((b) => {
    const cleared = bossSet.has(b.id);
    return {
      ...b,
      cleared,
      hpRemaining: cleared ? 0 : b.hpMax,
      telemetryAutoCleared: telemetryCleared.has(b.id)
    };
  });
  const deck = HARBOR_DECK.map((card) => ({
    ...card,
    unlocked: bossSet.has(card.bossId),
    rank: bossSet.has(card.bossId) ? xp >= 1400 ? 3 : xp >= 800 ? 2 : 1 : 0
  }));
  const clocks = [
    { id: "clock-cadence", label: "Shipping Cadence", filled: Math.min(4, state.weeklyStreak), segments: 4 },
    { id: "clock-js", label: "JS Budget <= 15 KB", filled: bossSet.has("hydra-bloat") ? 4 : 1, segments: 4 },
    { id: "clock-secrets", label: "Clean Secrets & CSP", filled: bossSet.has("siren-secrets") ? 4 : 1, segments: 4 },
    { id: "clock-edge", label: "$0 Edge Route Lock", filled: bossSet.has("kraken-drift") ? 4 : 1, segments: 4 },
    { id: "clock-aeo", label: "AEO & Lighthouse 95+", filled: bossSet.has("leviathan-lag") && bossSet.has("phantom-fog") ? 4 : bossSet.has("leviathan-lag") || bossSet.has("phantom-fog") ? 2 : 1, segments: 4 }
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
      status: state.weeklyStreak > 0 ? "lit" : "ember"
    },
    mcp,
    repoLinks: {
      webseidon: "https://github.com/Colorado-Startups/webseidon",
      brand: "https://github.com/Colorado-Startups/brand",
      storeApp: "https://coloradostartups.org/webseidon-app/"
    }
  };
}
function exportHarborSnapshot(raw = {}) {
  const ev = evaluateHarbor(raw);
  return {
    schemaVersion: 2,
    character: "Webseidon",
    generatedAt: ev.state.lastShippedIso || "snapshot-local",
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
    graceWeeksUsed: ev.state.graceWeeksUsed
  };
}
function parseHarborSnapshot(jsonText) {
  const parsed = JSON.parse(String(jsonText));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || Number(parsed.schemaVersion) !== 1 && Number(parsed.schemaVersion) !== 2) {
    throw new Error("Invalid .webseidon/harbor.json snapshot schemaVersion");
  }
  return evaluateHarbor(parsed);
}

// packages/core/zip.ts
var CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 4294967295;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ c >>> 8;
  return (c ^ 4294967295) >>> 0;
}
function createStoredZip(files) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [rawName, rawContent] of Object.entries(files)) {
    const nameBytes = enc.encode(rawName);
    const data = rawContent instanceof Uint8Array ? rawContent : enc.encode(String(rawContent));
    const crc = crc32(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 67324752, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 33639248, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    localParts.push(lh, data);
    centralParts.push(ch);
    offset += lh.length + data.length;
  }
  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 101010256, true);
  ev.setUint16(8, centralParts.length, true);
  ev.setUint16(10, centralParts.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const total = offset + centralSize + 22;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of [...localParts, ...centralParts, eocd]) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}
function mcpMergeGuide(endpoint) {
  return `# Desktop AI MCP Setup (13+ Surfaces)

Remote Streamable HTTP endpoint: ${endpoint}

Workspace configs at the ZIP root (\`.mcp.json\`, \`.vscode/mcp.json\`, \`.cursor/mcp.json\`, \`opencode.json\`, \`.devin/mcp_config.json\`, \`.codex/config.toml\`) load directly in project folders. Global clients merge cleanly without overwriting existing settings:

- **ChatGPT / Codex**: Add \`${endpoint}\` in OpenAI Apps / Codex \`~/.codex/config.toml\`.
- **Claude Desktop / Claude.ai**: Open **Settings -> Connectors -> Add custom connector** and enter \`${endpoint}\` (CLI uses \`.mcp.json\`).
- **VS Code / Copilot**: Place \`.vscode/mcp.json\` in your workspace or add HTTP server \`${endpoint}\`.
- **Grok Build / Cursor**: Place \`.cursor/mcp.json\` in your workspace.
- **Devin / OpenCode / LM Studio / AnythingLLM / Zed / Goose / Antigravity**: Copy or merge the matching file under \`mcp-configs/\`.
- **Microsoft 365 Copilot**: Use \`mcp-configs/m365/declarative-agent.json\`.
`;
}
function defaultSkillMd(siteName, endpoint) {
  return `---
name: webseidon-site
description: Guide AI assistants when building, auditing, and shipping ${siteName} on Cloudflare Free Workers with Remote /mcp.
---

# Webseidon Site Assistant (${siteName})

- Remote Streamable HTTP \`/mcp\`: \`${endpoint}\`
- Design Floor: Light-only ground (\`#FFFFFF\`, \`#EBF5FE\`), State Blue ink \`#001970\`, zero dark gradients
- Edge Rule: Keep \`assets.run_worker_first\` strictly scoped to \`["/mcp", "/api/*"]\`
- Adventures: Structure, Theme, Brand, SEO, AEO (\`/llms.txt\` + JSON-LD), Security CSP, Domain/DNSSEC, Launch Loop
`;
}
function buildSetupBundle({
  siteName,
  workersUrl,
  harborSnapshot
}) {
  const safe = normalizeState({ siteName, workersUrl });
  const endpoint = `${safe.workersUrl.replace(/\/+$/, "")}/mcp`;
  const snapshotPayload = harborSnapshot ?? exportHarborSnapshot(safe);
  const entries = {};
  for (const client of DESKTOP_CLIENTS) {
    const snippet = buildMcpSnippet(safe.workersUrl, client.id);
    entries[client.mcpConfigPath] = `${snippet.configText}
`;
    if (client.id === "m365") {
      entries["mcp-configs/m365/mcp-plugin.json"] = `${JSON.stringify(buildM365PluginManifest(safe.workersUrl), null, 2)}
`;
    }
  }
  entries["mcp-configs/README.md"] = mcpMergeGuide(endpoint);
  entries[".agents/skills/webseidon-site/SKILL.md"] = defaultSkillMd(safe.siteName, endpoint);
  entries[".github/copilot-instructions.md"] = `# Webseidon Site (${safe.siteName})

- Remote /mcp: ${endpoint}
- Light-only floor: #001970
- Scoped run_worker_first: ["/mcp", "/api/*"]
`;
  entries[".webseidon/harbor.json"] = `${JSON.stringify(snapshotPayload, null, 2)}
`;
  return createStoredZip(entries);
}

// packages/cli/index.ts
var VALUE_FLAGS = /* @__PURE__ */ new Set(["--dir", "--url", "--class", "--client", "--out", "--file", "--site"]);
var BOOL_FLAGS = /* @__PURE__ */ new Set(["--json", "--help", "-h", "--force"]);
function parseSubArgs(args) {
  const flags = /* @__PURE__ */ new Map();
  const bools = /* @__PURE__ */ new Set();
  const positionals = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (BOOL_FLAGS.has(arg)) {
      bools.add(arg);
      continue;
    }
    if (VALUE_FLAGS.has(arg)) {
      const next = args[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error(`Missing value for ${arg}`);
      }
      flags.set(arg, next);
      i += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`Unknown flag: ${arg}`);
    }
    positionals.push(arg);
  }
  return { flags, bools, positionals };
}
function formatHelp() {
  const clientIds = DESKTOP_CLIENTS.map((c) => c.id).join(", ");
  return [
    "Usage: webseidon <command> [options]",
    "",
    "Commands:",
    "  init [site-name] [--dir <path>] [--url <workers-url>] [--class <site-class>] [--force] [--json]",
    "      Create <dir>/.webseidon/harbor.json (schemaVersion 2) without overwriting existing progress unless --force.",
    "  pair [--client <id>] [--url <workers-url>] [--json]",
    `      Print Streamable HTTP /mcp setup snippet for any client (${clientIds}).`,
    "  bundle [--site <name>] [--url <workers-url>] [--out <file.zip>] [--json]",
    "      Generate 13-client Setup ZIP bundle (.mcp.json, M365 v1.4/v2.4, SKILL.md, harbor.json).",
    "  harbor [--file <path/to/harbor.json>] [--json]",
    "      Evaluate Harbor tier, Voyage %, 8 Adventures, and 5 Sea-Monster Boss shields."
  ].join("\n");
}
function runCli(argv, cwd = process.cwd()) {
  const [sub, ...rest] = argv;
  if (!sub || sub === "--help" || sub === "-h" || sub === "help") {
    return { code: 0, stdout: formatHelp(), stderr: "" };
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    return { code: 0, stdout: formatHelp(), stderr: "" };
  }
  let parsed;
  try {
    parsed = parseSubArgs(rest);
  } catch (err) {
    return { code: 2, stdout: "", stderr: `webseidon argument error: ${err instanceof Error ? err.message : String(err)}

${formatHelp()}` };
  }
  const asJson = parsed.bools.has("--json");
  try {
    if (sub === "init") {
      const rawSite = parsed.flags.get("--site") ?? parsed.positionals[0] ?? "my-webseidon-site";
      const siteName = sanitizeSiteSlug(rawSite);
      const targetDir = resolve(cwd, parsed.flags.get("--dir") ?? ".");
      const workersUrl = sanitizeWorkersUrl(
        parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev",
        siteName
      );
      const siteClass = parsed.flags.get("--class") ?? "startup";
      const state = normalizeState({ siteName, workersUrl, siteClass });
      const snapshot = exportHarborSnapshot(state);
      const outDir = join(targetDir, ".webseidon");
      const outFile = join(outDir, "harbor.json");
      mkdirSync(outDir, { recursive: true });
      const writeFlag = parsed.bools.has("--force") ? "w" : "wx";
      try {
        writeFileSync(outFile, `${JSON.stringify(snapshot, null, 2)}
`, { flag: writeFlag });
      } catch (err) {
        if (err?.code === "EEXIST") {
          return {
            code: 1,
            stdout: "",
            stderr: `Existing Harbor state preserved at ${outFile}. Pass --force to overwrite.`
          };
        }
        throw err;
      }
      const summary = {
        file: outFile,
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        mcpEndpoint: `${state.workersUrl.replace(/\/+$/, "")}/mcp`,
        clientsSupported: DESKTOP_CLIENTS.length,
        harbor: snapshot
      };
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(summary, null, 2) : `Initialized ${outFile} (site=${state.siteName}, mcp=${summary.mcpEndpoint}, clients=${DESKTOP_CLIENTS.length})`,
        stderr: ""
      };
    }
    if (sub === "pair") {
      const clientId = parsed.flags.get("--client") ?? "antigravity";
      const url = sanitizeWorkersUrl(parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev");
      const snippet = buildMcpSnippet(url, clientId);
      const clientMeta = DESKTOP_CLIENTS.find((c) => c.id === snippet.clientId);
      const companionFile = snippet.clientId === "m365" ? {
        path: "mcp-configs/m365/mcp-plugin.json",
        config: buildM365PluginManifest(url)
      } : void 0;
      if (asJson) {
        const payload = companionFile ? { ...snippet, companionFile } : snippet;
        return { code: 0, stdout: JSON.stringify(payload, null, 2), stderr: "" };
      }
      const lines = [
        `${clientMeta?.label ?? snippet.clientId} (${snippet.clientId}) -> ${snippet.endpoint}`,
        `Config file: ${snippet.configPath}`,
        snippet.configText,
        ...companionFile ? ["", `Companion file: ${companionFile.path}`, JSON.stringify(companionFile.config, null, 2)] : []
      ];
      return { code: 0, stdout: lines.join("\n"), stderr: "" };
    }
    if (sub === "bundle") {
      const siteName = sanitizeSiteSlug(parsed.flags.get("--site") ?? parsed.positionals[0] ?? "my-webseidon-site");
      const workersUrl = sanitizeWorkersUrl(
        parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev",
        siteName
      );
      const outPath = resolve(cwd, parsed.flags.get("--out") ?? `${siteName}-webseidon-setup.zip`);
      const state = normalizeState({ siteName, workersUrl });
      const snapshot = exportHarborSnapshot(state);
      const endpoint = `${state.workersUrl.replace(/\/+$/, "")}/mcp`;
      const clientCount = DESKTOP_CLIENTS.length;
      const zipBytes = buildSetupBundle({
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        harborSnapshot: snapshot
      });
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, zipBytes);
      const summary = { outPath, endpoint, clientCount, byteLength: zipBytes.byteLength };
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(summary, null, 2) : `Wrote ${outPath} (${zipBytes.byteLength} bytes, ${clientCount} AI clients)`,
        stderr: ""
      };
    }
    if (sub === "harbor") {
      const filePath = resolve(cwd, parsed.flags.get("--file") ?? ".webseidon/harbor.json");
      if (!existsSync(filePath)) {
        return { code: 1, stdout: "", stderr: `Harbor file not found: ${filePath}` };
      }
      const rawText = readFileSync(filePath, "utf8");
      const evaluation = parseHarborSnapshot(rawText);
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(evaluation, null, 2), stderr: "" };
      }
      return {
        code: 0,
        stdout: [
          `Site: ${evaluation.state.siteName} (${evaluation.state.siteClass})`,
          `Tier: ${evaluation.tier.label} | XP: ${evaluation.xp}/${evaluation.maxXp} | Voyage: ${evaluation.voyagePct}%`,
          `Adventures: ${evaluation.completedAdventures}/${evaluation.totalAdventures} | Cleared Bosses: ${evaluation.hullShields}/${evaluation.maxShields}`
        ].join("\n"),
        stderr: ""
      };
    }
    return { code: 2, stdout: "", stderr: `Unknown command: ${sub}

${formatHelp()}` };
  } catch (err) {
    return { code: 1, stdout: "", stderr: `webseidon error: ${err instanceof Error ? err.message : String(err)}` };
  }
}
function isCliEntry() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}
if (isCliEntry()) {
  const res = runCli(process.argv.slice(2));
  if (res.stdout) process.stdout.write(`${res.stdout}
`);
  if (res.stderr) process.stderr.write(`${res.stderr}
`);
  process.exitCode = res.code;
}
export {
  runCli
};
