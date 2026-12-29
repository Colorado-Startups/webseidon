#!/usr/bin/env node

// packages/cli/index.ts
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// node_modules/@colorado-startups/character-kit/registry/ai-clients.json
var ai_clients_default = {
  schemaVersion: "1.0.0",
  checkedAt: "2026-12-14",
  clients: [
    {
      id: "devin",
      aliases: [],
      name: "Devin Desktop",
      configPath: "~/.config/devin/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.devin.ai",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "devin mcp add -s user {slug} {url}",
      stdioCliTemplate: "devin mcp add -s user {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Copy and run devin mcp add in your terminal.",
        "Register {name} under user scope for Devin Desktop.",
        "Approve sign-in in the {name} app window when prompted."
      ]
    },
    {
      id: "claude",
      aliases: ["claude-desktop", "claude-code", "cowork"],
      name: "Claude Desktop / Cowork / Code",
      configPath: "claude_desktop_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://support.claude.com",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "claude mcp add --transport http {slug} {url}",
      stdioCliTemplate: "claude mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open Customize, Connectors, and Add custom connector.",
        "Paste your {name} MCP URL and keep OAuth with DCR enabled.",
        "Click Connect and approve sign-in in the {name} app window."
      ]
    },
    {
      id: "antigravity",
      aliases: ["gemini", "agy"],
      name: "Antigravity / Gemini",
      configPath: "~/.gemini/config/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://antigravity.google/docs",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "agy mcp add --type http {slug} {url}",
      stdioCliTemplate: "agy mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Run agy mcp add or open Connected Apps.",
        "Paste your {name} MCP URL and continue OAuth sign-in.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "zed",
      aliases: [],
      name: "Zed",
      configPath: "~/.config/zed/settings.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://zed.dev/docs/assistant/model-context-protocol",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "zedContextServers",
      stepsTemplate: [
        "Open ~/.config/zed/settings.json in Zed.",
        "Paste context_servers.{slug} with your {name} MCP URL.",
        "Open Agent Panel and approve sign-in when prompted."
      ]
    },
    {
      id: "opencode",
      aliases: [],
      name: "OpenCode",
      configPath: "~/.config/opencode/opencode.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://opencode.ai/docs/mcp-servers",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "opencode mcp add --global --url {url} {slug}",
      stdioCliTemplate: "opencode mcp add --global {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "opencodeMcp",
      stepsTemplate: [
        "Run opencode mcp add or edit mcp.{slug} in opencode.json.",
        "Keep type remote for OAuth connections.",
        "Approve OAuth sign-in in the {name} app window."
      ]
    },
    {
      id: "goose",
      aliases: [],
      name: "Goose",
      configPath: "~/.config/goose/config.yaml",
      configFormat: "yaml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://block.github.io/goose/docs/getting-started/using-extensions",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: "goose://extension?url={encodedUrl}&type=streamable_http&id={slug}&name={encodedName}",
      remoteConfigKind: "gooseYaml",
      stepsTemplate: [
        "Click Launch in Goose or copy the YAML snippet into ~/.config/goose/config.yaml.",
        "Confirm type streamable_http with uri set to your {name} MCP URL.",
        "Approve sign-in in the {name} app window when Goose connects."
      ]
    },
    {
      id: "ollama",
      aliases: ["ollmcp"],
      name: "Ollama",
      configPath: "~/.ollama/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://ollama.com",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "ollmcp mcp add --transport http {slug} {url}",
      stdioCliTemplate: "ollmcp mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Run ollmcp mcp add or pair via your configured MCP host.",
        "Use your {name} MCP URL or stdio package command.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "m365-copilot",
      aliases: ["copilot"],
      name: "Microsoft 365 Copilot",
      configPath: "Teams Developer Portal",
      configFormat: "portal",
      transports: ["streamable-http"],
      storeSafe: true,
      docUrl: "https://learn.microsoft.com/microsoft-365-copilot/extensibility/",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Register OAuth in Teams Developer Portal using your {name} metadata.",
        "Build and upload the Microsoft 365 Copilot agent ZIP package.",
        "Approve sign-in in the {name} app window."
      ]
    },
    {
      id: "openai",
      aliases: ["chatgpt", "codex"],
      name: "OpenAI ChatGPT / Codex CLI",
      configPath: "~/.codex/config.toml",
      configFormat: "toml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://developers.openai.com/codex/mcp",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "codex mcp add {slug} --url {url}",
      stdioCliTemplate: "codex mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "tomlMcpServers",
      stepsTemplate: [
        "Run codex mcp add or add an MCP connector in ChatGPT Settings.",
        "Point the connector to your {name} /mcp address.",
        "Approve OAuth sign-in in the {name} app window."
      ]
    },
    {
      id: "grok",
      aliases: ["grok-build"],
      name: "xAI Grok Build",
      configPath: "~/.grok/config.toml",
      configFormat: "toml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.x.ai",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "grok mcp add --transport http {slug} {url}",
      stdioCliTemplate: "grok mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "tomlMcpServers",
      stepsTemplate: [
        "Run grok mcp add --transport http {slug} <url> or edit ~/.grok/config.toml.",
        "Keep [mcp_servers.{slug}] pointed at your {name} /mcp URL.",
        "Approve sign-in in the {name} app window when Grok connects."
      ]
    },
    {
      id: "github-copilot",
      aliases: ["vscode", "copilot-vscode"],
      name: "GitHub Copilot",
      configPath: ".vscode/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://code.visualstudio.com/docs/copilot/chat/mcp-servers",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "vscodeServers",
      stepsTemplate: [
        "Open .vscode/mcp.json or your VS Code MCP settings.",
        "Add servers.{slug} with type http and your {name} MCP URL.",
        "Start the server and approve sign-in when prompted."
      ]
    },
    {
      id: "cursor",
      aliases: [],
      name: "Cursor",
      configPath: "~/.cursor/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.cursor.com/context/model-context-protocol",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open Cursor Settings, MCP, and edit ~/.cursor/mcp.json.",
        "Paste mcpServers.{slug} with your {name} /mcp URL.",
        "Approve sign-in in the {name} app window when Cursor connects."
      ]
    },
    {
      id: "windsurf",
      aliases: [],
      name: "Windsurf",
      configPath: "~/.codeium/windsurf/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.windsurf.com/windsurf/mcp",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "windsurfServerUrl",
      stepsTemplate: [
        "Open ~/.codeium/windsurf/mcp_config.json in Windsurf.",
        "Paste mcpServers.{slug} with serverUrl set to your {name} URL.",
        "Approve sign-in on first connection."
      ]
    },
    {
      id: "lmstudio",
      aliases: ["anythingllm"],
      name: "LM Studio / AnythingLLM",
      configPath: "~/.lmstudio/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://lmstudio.ai/docs/app/plugins/mcp",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open ~/.lmstudio/mcp.json or AnythingLLM MCP settings.",
        "Paste mcpServers.{slug} with your {name} URL or stdio command.",
        "Approve sign-in when your local host connects."
      ]
    }
  ]
};

// node_modules/@colorado-startups/character-kit/registry/index.mjs
var REGISTRY_VERSION = ai_clients_default.schemaVersion;
var CHECKED_AT = ai_clients_default.checkedAt;
var AI_CLIENTS = Object.freeze(ai_clients_default.clients);
var PRC_BLOCKED_DOMAINS = Object.freeze([
  "deepseek.com",
  "moonshot.ai",
  "moonshot.cn",
  "zhipuai.cn",
  "bigmodel.cn",
  "baichuan-ai.com",
  "minimax.chat",
  "minimaxi.com",
  "01.ai",
  "aliyun.com",
  "alibabacloud.com",
  "aliyuncs.com",
  "volces.com",
  "bytedance.com",
  "baidu.com",
  "tencent.com",
  "sensetime.com",
  "lingyiwanwu.com"
]);
function buildLookup(clients) {
  const byId = /* @__PURE__ */ new Map();
  const aliasToId = /* @__PURE__ */ new Map();
  for (const client of clients) {
    byId.set(client.id, client);
    aliasToId.set(client.id, client.id);
    if (Array.isArray(client.aliases)) {
      for (const alias of client.aliases) {
        aliasToId.set(alias, client.id);
      }
    }
  }
  return { byId, aliasToId };
}
var DEFAULT_LOOKUP = buildLookup(AI_CLIENTS);
function resolveClientId(idOrAlias) {
  const clean = String(idOrAlias || "").trim().toLowerCase();
  if (!clean) return null;
  return DEFAULT_LOOKUP.aliasToId.get(clean) || null;
}
function getClient(idOrAlias) {
  const canonical = resolveClientId(idOrAlias);
  return canonical ? DEFAULT_LOOKUP.byId.get(canonical) || null : null;
}

// packages/core/clients.ts
function basenameOf(pathStr) {
  const idx = pathStr.lastIndexOf("/");
  return idx >= 0 ? pathStr.slice(idx + 1) : pathStr;
}
function isBlockedPrcDomain(hostname) {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, "");
  return PRC_BLOCKED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
function buildClientDescriptors() {
  const descriptors = [];
  const extraDescriptors = /* @__PURE__ */ new Map();
  const kitIdMap = /* @__PURE__ */ new Map();
  const localAliasMap = /* @__PURE__ */ new Map();
  const cursorEntry = getClient("cursor");
  const push = (id, label, category, mcpConfigPath, format, kind, supportsLoopback = true, docOrigin) => {
    descriptors.push({
      client: { id, label, category, mcpConfigPath, format, ...supportsLoopback ? { supportsLoopback: true } : {} },
      kind,
      ...docOrigin ? { docOrigin } : {}
    });
  };
  for (const entry of AI_CLIENTS) {
    if (entry.id.startsWith("oll") || entry.id === "cursor" || entry.remoteConfigKind === "windsurfServerUrl") continue;
    try {
      if (isBlockedPrcDomain(new URL(entry.docUrl).hostname)) continue;
    } catch {
      continue;
    }
    const base = basenameOf(entry.configPath);
    if (entry.configFormat === "portal") {
      const id = "m365";
      kitIdMap.set(entry.id, id);
      push(id, entry.name, "enterprise", `mcp-configs/${id}/declarative-agent.json`, "json", "portal", false);
    } else if (entry.id === "grok") {
      kitIdMap.set(entry.id, entry.id);
      if (cursorEntry) localAliasMap.set(cursorEntry.id, entry.id);
      push(
        entry.id,
        `${entry.name} / ${cursorEntry?.name ?? "Cursor"}`,
        "ide",
        (cursorEntry?.configPath ?? ".cursor/mcp.json").replace(/^~\//, ""),
        "json",
        cursorEntry?.remoteConfigKind ?? "mcpServers"
      );
      const tomlAlias = entry.aliases[0];
      if (tomlAlias) {
        extraDescriptors.set(tomlAlias, {
          client: {
            id: tomlAlias,
            label: entry.name,
            category: "desktop",
            mcpConfigPath: entry.configPath.replace(/^~\//, ""),
            format: "toml",
            supportsLoopback: true
          },
          kind: entry.remoteConfigKind
        });
      }
    } else if (entry.configFormat === "toml" && entry.aliases.length > 0) {
      const id = entry.aliases[0];
      kitIdMap.set(entry.id, id);
      push(id, entry.name, "cloud", entry.configPath.replace(/^~\//, ""), "toml", entry.remoteConfigKind, false);
    } else if (entry.remoteConfigKind === "vscodeServers") {
      const id = entry.aliases[0] ?? entry.id;
      kitIdMap.set(entry.id, id);
      const shortAlias = entry.id.split("-")[1];
      if (shortAlias) localAliasMap.set(shortAlias, id);
      push(id, entry.name, "ide", entry.configPath, "json", entry.remoteConfigKind);
    } else if (entry.remoteConfigKind === "zedContextServers") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "ide", `mcp-configs/${entry.id}/${base}`, "json", entry.remoteConfigKind);
    } else if (entry.remoteConfigKind === "opencodeMcp") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", base, "json", entry.remoteConfigKind, true, new URL(entry.docUrl).origin);
    } else if (entry.remoteConfigKind === "gooseYaml") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "yaml", entry.remoteConfigKind);
    } else if (entry.configPath.includes(".gemini")) {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "json", "windsurfServerUrl");
    } else {
      kitIdMap.set(entry.id, entry.id);
      const mcpConfigPath = !entry.configPath.startsWith("~") && !entry.configPath.startsWith(".") ? ".mcp.json" : entry.configPath.startsWith("~/.config/") ? entry.configPath.replace(/^~\/\.config\//, ".") : `mcp-configs/${entry.id}/${base}`;
      const primaryLabel = entry.aliases.length === 1 ? entry.name.split("/")[0].trim() : entry.name;
      push(entry.id, primaryLabel, "desktop", mcpConfigPath, "json", entry.remoteConfigKind);
      if (entry.aliases.length === 1 && entry.remoteConfigKind === "mcpServers") {
        const aliasId = entry.aliases[0];
        const aliasLabel = entry.name.split("/")[1]?.trim() ?? aliasId;
        push(aliasId, aliasLabel, "desktop", `mcp-configs/${aliasId}/${aliasId}_mcp_servers.json`, "json", entry.remoteConfigKind);
      }
    }
  }
  push("generic", "Any Streamable HTTP AI", "generic", "mcp-configs/generic/mcp.json", "json", "mcpServers");
  return { descriptors, extraDescriptors, kitIdMap, localAliasMap };
}
var REGISTRY_STATE = buildClientDescriptors();
var DESCRIPTOR_BY_ID = new Map(REGISTRY_STATE.descriptors.map((d) => [d.client.id, d]));
var DESKTOP_CLIENTS = REGISTRY_STATE.descriptors.map((d) => d.client);
function lookupClientId(rawClient) {
  const key = String(rawClient ?? "").trim().toLowerCase();
  if (!key) return null;
  if (DESCRIPTOR_BY_ID.has(key) || REGISTRY_STATE.extraDescriptors.has(key)) return key;
  const localMapped = REGISTRY_STATE.localAliasMap.get(key);
  if (localMapped && DESCRIPTOR_BY_ID.has(localMapped)) return localMapped;
  const kitEntry = getClient(key);
  const mapped = kitEntry ? REGISTRY_STATE.kitIdMap.get(kitEntry.id) : void 0;
  return mapped && DESCRIPTOR_BY_ID.has(mapped) ? mapped : null;
}
function resolveClientId2(rawClient) {
  return lookupClientId(rawClient) ?? "claude";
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
function strictHttpsRootOrigin(raw) {
  if (typeof raw !== "string" || !/^https:\/\/[^/?#\\\s@]+\/?$/i.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}
function buildMcpSnippet(workersUrl, clientId) {
  const resolvedId = resolveClientId2(clientId);
  const safeOrigin = sanitizeWorkersUrl(workersUrl);
  const endpoint = `${safeOrigin.replace(/\/+$/, "")}/mcp`;
  const { client, kind, docOrigin } = DESCRIPTOR_BY_ID.get(resolvedId) ?? REGISTRY_STATE.extraDescriptors.get(resolvedId) ?? REGISTRY_STATE.descriptors[0];
  let config;
  let configText;
  if (kind === "tomlMcpServers") {
    config = { mcp_servers: { webseidon: { url: endpoint, transport: "streamable_http" } } };
    configText = ["[mcp_servers.webseidon]", `url = "${endpoint}"`, 'transport = "streamable_http"'].join("\n");
  } else if (kind === "vscodeServers") {
    config = { servers: { webseidon: { type: "http", url: endpoint } } };
  } else if (kind === "opencodeMcp") {
    config = { $schema: `${docOrigin ?? ""}/config.json`, mcp: { webseidon: { type: "remote", url: endpoint, enabled: true } } };
  } else if (kind === "zedContextServers") {
    config = { context_servers: { webseidon: { url: endpoint } } };
  } else if (kind === "gooseYaml") {
    config = { extensions: { webseidon: { name: "Webseidon", type: "streamable_http", uri: endpoint, enabled: true, timeout: 300 } } };
    configText = [
      "extensions:",
      "  webseidon:",
      "    name: Webseidon",
      "    type: streamable_http",
      `    uri: ${endpoint}`,
      "    enabled: true",
      "    timeout: 300"
    ].join("\n");
  } else if (kind === "windsurfServerUrl") {
    config = { mcpServers: { webseidon: { serverUrl: endpoint } } };
  } else if (kind === "portal") {
    config = {
      $schema: "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.4/schema.json",
      version: "v1.4",
      name: "Webseidon",
      description: "Audit website structure, theme, SEO, AEO, and Cloudflare Free Edge over Remote /mcp.",
      instructions: "Connect to the Webseidon Streamable HTTP /mcp action to inspect Voyage nodes, Adventure skills, Boss Audits, preview URLs, and blueprints without modifying user credentials.",
      actions: [{ id: "webseidon", file: "mcp-plugin.json" }]
    };
  } else {
    config = { mcpServers: { webseidon: { type: "http", url: endpoint } } };
  }
  return {
    clientId: client.id,
    configPath: client.mcpConfigPath,
    format: client.format,
    endpoint,
    config,
    configText: configText ?? JSON.stringify(config, null, 2)
  };
}
function buildM365PluginManifest(workersUrl) {
  const endpoint = `${sanitizeWorkersUrl(workersUrl).replace(/\/+$/, "")}/mcp`;
  return {
    $schema: "https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json",
    schema_version: "v2.4",
    name_for_human: "Webseidon",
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
  { id: "portfolio", label: "Harbor Folio", summary: "Profile, work, and contact." },
  { id: "startup", label: "Launch Beacon", summary: "Product hero, trust, and CTA." },
  { id: "docs", label: "Atlas Wiki", summary: "Architecture docs and guides." },
  { id: "waitlist", label: "Signal Gate", summary: "Waitlist and release tracker." }
];
var VOYAGE_NODES = [
  { id: "node-ai", order: 1, requirement: "A", title: "Pair AI Desktop", summary: "Connect 13+ AI clients via /mcp + SKILL.md (scoped MCP evidence)." },
  { id: "node-github", order: 2, requirement: "B-E", title: "GitHub Forge", summary: "Connect Personal, Org, or Enterprise account and seed Astro repo." },
  { id: "node-cloudflare", order: 3, requirement: "C2-E2", title: "Cloudflare Harbor", summary: "Connect Personal ($0 Free) or Business account via PKCE." },
  { id: "node-live", order: 4, requirement: "A+E2", title: "Harbor Live & Sync", summary: "Publish on Workers and upgrade client to .workers.dev/mcp." },
  { id: "node-adventures", order: 5, requirement: "F-K", title: "Unlock 8 Adventures", summary: "Structure, Theme, Brand, SEO, AEO, Security, Domain, Launch." }
];
var BOSS_AUDITS = [
  { id: "siren-secrets", order: 1, shield: "Shield 1: Clean Hull", monster: "Siren of Secrets", xp: 180, hpMax: 100, summary: "Zero secrets, strict CSP, HSTS preload, X25519MLKEM768 TLS, ML-DSA-65 signing." },
  { id: "hydra-bloat", order: 2, shield: "Shield 2: Lean Rig", monster: "Hydra of Bloat", xp: 260, hpMax: 100, summary: "Startup JS <= 15 KB gzip, WebP/AVIF media, and lazy 3D asset loading." },
  { id: "kraken-drift", order: 3, shield: "Shield 3: Zero-Card Edge", monster: "Kraken of Drift", xp: 320, hpMax: 100, summary: 'run_worker_first scoped to ["/mcp", "/api/*"] on $0 Free Workers.' },
  { id: "leviathan-lag", order: 4, shield: "Shield 4: Navy Beacon", monster: "Leviathan of Lag", xp: 560, hpMax: 100, summary: "CLS <= 0.1, Lighthouse >= 95, #001970 light contrast, and Pause motion." },
  { id: "phantom-fog", order: 5, shield: "Shield 5: Open Chart", monster: "Phantom of the Fog", xp: 880, hpMax: 100, summary: "/llms.txt, /mcp + server.json, JSON-LD, sitemap live, zero broken links." }
].map((b) => ({ ...b, weakSpotPrompt: `Audit: ${b.summary}` }));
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
  completedNodes: [],
  nodeEvidence: {},
  clearedBosses: [],
  completedAdventureSteps: [],
  telemetry: {},
  weeklyStreak: 1,
  graceWeeksUsed: 0,
  lastShippedIso: null
});
var VOYAGE_SOURCE_NODE = {
  "mcp-handshake": "node-ai",
  "github-oauth": "node-github",
  "cloudflare-oauth": "node-cloudflare",
  "live-publish": "node-live",
  "adventures-verified": "node-adventures"
};
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
function sanitizeNodeEvidence(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    const e = val;
    if (!e || typeof e !== "object") continue;
    const { source: src, verifiedAtIso: iso, target } = e;
    if (typeof src !== "string" || !Object.hasOwn(VOYAGE_SOURCE_NODE, src) || key !== VOYAGE_SOURCE_NODE[src]) continue;
    if (typeof iso !== "string" || !ISO_DATE_RE.test(iso)) continue;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms) || iso.endsWith("Z") && new Date(ms).toISOString().slice(0, 19) !== iso.slice(0, 19)) continue;
    out[key] = {
      verifiedAtIso: iso,
      source: src,
      ...typeof target === "string" && target.trim() ? { target: target.trim().slice(0, 256) } : {}
    };
  }
  return out;
}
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
  const s = raw;
  const out = {};
  const setN = (k, max) => {
    const v = s[k];
    if (typeof v !== "number" && (typeof v !== "string" || !v.trim())) return;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0 && n <= max) out[k] = n;
  };
  setN("lighthouseScore", 100);
  setN("cls", 10);
  setN("initialJsGzipBytes", 5e6);
  setN("pageViewsMonthly", 1e8);
  for (const k of ["hasLlmsTxt", "hasServerJson", "hasCspHeaders", "scopedWorker"]) {
    if (typeof s[k] === "boolean") out[k] = s[k];
  }
  if (typeof s.measuredAtIso === "string" && s.measuredAtIso) out.measuredAtIso = s.measuredAtIso.slice(0, 64);
  return out;
}
function normalizeState(raw = {}) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? src.siteClass : DEFAULT_HARBOR_STATE.siteClass;
  const client = resolveClientId2(src.client);
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const advStepIds = validAdventureStepIds();
  const nodes = uniqueValid(src.completedNodes, nodeIds, V1_NODE_MAP);
  const nodeEvidence = sanitizeNodeEvidence(src.nodeEvidence);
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
    nodeEvidence,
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
function advisoryFromTelemetry(t) {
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
function evaluateHarbor(raw = {}, verified) {
  const state = normalizeState(raw);
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const verifiedNodeSet = /* @__PURE__ */ new Set([
    ...Object.keys(state.nodeEvidence),
    ...uniqueValid(verified?.verifiedNodeIds, nodeIds, V1_NODE_MAP)
  ]);
  const verifiedNodes = VOYAGE_NODES.map((n) => n.id).filter((id) => verifiedNodeSet.has(id));
  const claimedNodes = state.completedNodes.filter((id) => !verifiedNodeSet.has(id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const manualSet = new Set(state.clearedBosses);
  const advisorySet = advisoryFromTelemetry(state.telemetry);
  const verifiedSet = new Set(uniqueValid(verified?.verifiedBossIds, bossIds));
  const verifiedVoyagePct = Math.round(verifiedNodes.length / VOYAGE_NODES.length * 100);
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
  const mcp = buildMcpSnippet(state.workersUrl, state.client);
  const bosses = BOSS_AUDITS.map((b) => {
    const isVerified = verifiedSet.has(b.id);
    const claimed = manualSet.has(b.id);
    const advisoryMatch = advisorySet.has(b.id);
    const verificationStatus = isVerified ? "verified" : claimed || advisoryMatch ? "unverified" : "guarding";
    return {
      ...b,
      cleared: isVerified,
      verified: isVerified,
      claimed,
      advisoryMatch,
      verificationStatus,
      hpRemaining: isVerified ? 0 : b.hpMax,
      telemetryAutoCleared: false
    };
  });
  const deck = HARBOR_DECK.map((card) => ({
    ...card,
    unlocked: verifiedSet.has(card.bossId),
    rank: verifiedSet.has(card.bossId) ? xp >= 1400 ? 3 : xp >= 800 ? 2 : 1 : 0
  }));
  const clk = (id, label, filled) => ({ id, label, filled, segments: 4 });
  const clocks = [
    clk("clock-cadence", "Shipping Cadence", Math.min(4, state.weeklyStreak)),
    clk("clock-js", "JS Budget <= 15 KB", verifiedSet.has("hydra-bloat") ? 4 : 1),
    clk("clock-secrets", "Clean Secrets & PQ Edge", verifiedSet.has("siren-secrets") ? 4 : 1),
    clk("clock-edge", "$0 Edge Route Lock", verifiedSet.has("kraken-drift") ? 4 : 1),
    clk("clock-aeo", "AEO & Lighthouse 95+", verifiedSet.has("leviathan-lag") && verifiedSet.has("phantom-fog") ? 4 : verifiedSet.has("leviathan-lag") || verifiedSet.has("phantom-fog") ? 2 : 1)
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
    ...verified?.pqEdgeAudit !== void 0 ? { pqEdgeAudit: verified.pqEdgeAudit } : {},
    ...verified?.evidenceAudit !== void 0 ? { evidenceAudit: verified.evidenceAudit } : {},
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
    completedNodes: ev.verifiedNodes,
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

// node_modules/@colorado-startups/character-kit/packages/app/ipc.mjs
var COMMAND_NAMES = Object.freeze([
  "secret_has",
  "secret_set",
  "secret_delete",
  "secret_clear_all",
  "secret_get",
  "approve_ready",
  "approve_answer",
  "cf_connect",
  "cf_disconnect",
  "cf_accounts",
  "cf_deploy",
  "cf_set_secrets",
  "cf_remove",
  "gh_device_start",
  "gh_device_poll",
  "gh_disconnect",
  "gh_orgs",
  "gh_create_repo",
  "oauth_loopback_start",
  "oauth_loopback_wait",
  "http_request",
  "fetch_public_https",
  "save_download",
  "state_load",
  "state_save"
]);

// node_modules/@colorado-startups/character-kit/packages/app/wizard.mjs
var WIZARD_STEPS = Object.freeze([
  "connect-ai",
  "github",
  "cloudflare",
  "pairing",
  "play"
]);

// node_modules/@colorado-startups/character-kit/packages/app/persist.mjs
var PROTOTYPE_FORBIDDEN_KEYS = Object.freeze(["__proto__", "constructor", "prototype"]);
var SENSITIVE_FIELD_KEYS = Object.freeze([
  "token",
  "access_token",
  "accessToken",
  "refresh_token",
  "refreshToken",
  "client_secret",
  "clientSecret",
  "cf_api_token",
  "cfApiToken",
  "api_token",
  "apiToken",
  "secret_key",
  "secretKey",
  "device_code",
  "deviceCode"
]);
var FORBIDDEN_KEY_SET = /* @__PURE__ */ new Set([...PROTOTYPE_FORBIDDEN_KEYS, ...SENSITIVE_FIELD_KEYS]);
var SENSITIVE_KEY_SET = new Set(SENSITIVE_FIELD_KEYS);

// packages/core/onboarding.ts
var ONBOARDING_BOUNDARIES = Object.freeze({
  noPasswords: "Webseidon never asks for, reads, or stores GitHub or Cloudflare passwords.",
  providerOwnedIdentity: "Account creation, email verification, 2FA/passkeys, recovery codes, and provider terms stay directly on github.com and dash.cloudflare.com.",
  noAutomaticBilling: "Webseidon never adds payment cards, enables paid plans, buys directory listings, or charges for AI subscriptions automatically.",
  noCloudSyncPromise: "Harbor state stays local or in your exported .webseidon/harbor.json file; no optional cloud sync is promised or enabled.",
  openAiDirectoryRefusal: "Identity/Persona-based OpenAI directory submission is declined by owner policy; direct Streamable HTTP /mcp pairing remains required.",
  noRuntimeNode: "Desktop onboarding uses native OS browser and keychain plumbing via Character Kit without requiring runtime Node.js."
});
var PROVIDER_ONBOARDING = Object.freeze({
  github: Object.freeze({
    id: "github",
    label: "GitHub",
    signupUrl: "https://github.com/signup",
    authorizeUrl: "https://github.com/login/device",
    allowedHosts: Object.freeze(["github.com"]),
    authMethod: "GitHub App Device Flow (fine-grained, zero client secret)",
    primaryActionLabel: "Start GitHub Device Flow",
    billingSummary: "GitHub Free supports public and private repositories at $0. Optional paid GitHub plans stay in GitHub billing; Webseidon never bills or subscribes automatically.",
    newAccountSteps: Object.freeze([
      "Open github.com/signup in your browser and create your GitHub account directly.",
      "Complete email verification, 2FA or passkey setup, recovery codes, and GitHub terms on GitHub.",
      "Return here and start GitHub Device Flow to authorize only the repositories you choose."
    ]),
    existingAccountSteps: Object.freeze([
      "Start GitHub Device Flow in Webseidon to generate a one-time public device code.",
      "Open github.com/login/device in your browser and review the fine-grained permissions on GitHub.",
      "Approve or deny on GitHub, or click Cancel here anytime before completing authorization."
    ]),
    consentGuarantees: Object.freeze([
      "No passwords collected or stored.",
      "No identity, 2FA, recovery, or terms bypass.",
      "No automatic billing or paid plan activation.",
      "Authorized tokens remain in native code and OS keychain only."
    ])
  }),
  cloudflare: Object.freeze({
    id: "cloudflare",
    label: "Cloudflare",
    signupUrl: "https://dash.cloudflare.com/sign-up",
    authorizeUrl: "https://dash.cloudflare.com/oauth2/auth",
    allowedHosts: Object.freeze(["dash.cloudflare.com"]),
    authMethod: "Cloudflare OAuth 2.0 PKCE S256 (loopback 127.0.0.1, zero client secret)",
    primaryActionLabel: "Connect Cloudflare ($0 PKCE)",
    billingSummary: "Cloudflare Workers Free ($0, no credit card required for static assets and scoped /mcp) is managed in Cloudflare. Paid Workers plans, domains, or add-ons are never enabled or billed automatically.",
    newAccountSteps: Object.freeze([
      "Open dash.cloudflare.com/sign-up in your browser and create your Cloudflare account directly.",
      "Complete email verification, 2FA or recovery setup, and Cloudflare terms on Cloudflare.",
      "Return here and connect via OAuth 2.0 PKCE S256 to review access on Cloudflare."
    ]),
    existingAccountSteps: Object.freeze([
      "Click Connect Cloudflare in Webseidon to launch the provider-owned PKCE sign-in page.",
      "Sign in directly on dash.cloudflare.com and review the workers-scripts.admin permission.",
      "Approve or deny on Cloudflare, or click Cancel here before the sign-in finishes."
    ]),
    consentGuarantees: Object.freeze([
      "No passwords collected or stored.",
      "No identity, 2FA, recovery, or terms bypass.",
      "No automatic paid bindings, domains, or billing.",
      "Authorized tokens remain in native code and OS keychain only."
    ])
  })
});
var UNTESTED_EXPORT_LABEL = "Untested config export: run a live /mcp tool call inside this client to verify pairing.";
var CLIENT_SUBSCRIPTION_METADATA = Object.freeze({
  chatgpt: {
    requirement: "separate-paid-or-account",
    label: "Requires your own separate OpenAI / ChatGPT account or subscription (not included with Webseidon).",
    directoryPolicyNote: ONBOARDING_BOUNDARIES.openAiDirectoryRefusal
  },
  claude: {
    requirement: "separate-paid-or-account",
    label: "Requires your own separate Anthropic / Claude account or subscription (not included with Webseidon)."
  },
  vscode: {
    requirement: "separate-paid-or-account",
    label: "Requires your own separate GitHub Copilot or VS Code model account/subscription."
  },
  grok: {
    requirement: "separate-paid-or-account",
    label: "Requires your own separate xAI / Grok or Cursor account/subscription."
  },
  devin: {
    requirement: "separate-paid-or-account",
    label: "Requires your own separate Devin account or subscription."
  },
  antigravity: {
    requirement: "separate-paid-or-account",
    label: "Requires your own separate Antigravity / Google AI account or subscription."
  },
  m365: {
    requirement: "separate-paid-or-account",
    label: "Requires your own separate Microsoft 365 Copilot license or organization subscription."
  },
  opencode: {
    requirement: "own-model-or-local",
    label: "Open-source client; connect your own separate model provider account or local model."
  },
  goose: {
    requirement: "own-model-or-local",
    label: "Open-source client; connect your own separate model provider account or local model."
  },
  zed: {
    requirement: "own-model-or-local",
    label: "Requires your own separate model provider account or local model configured in Zed."
  },
  lmstudio: {
    requirement: "own-model-or-local",
    label: "Runs local models on your own hardware; any remote provider plan is separate."
  },
  anythingllm: {
    requirement: "own-model-or-local",
    label: "Requires your own local model or separate model provider account."
  },
  generic: {
    requirement: "own-model-or-local",
    label: "Requires a compatible Streamable HTTP MCP client and your own model provider or local model."
  }
});
var CLIENT_DISCLOSURES = Object.freeze(
  DESKTOP_CLIENTS.map((client) => {
    const meta = CLIENT_SUBSCRIPTION_METADATA[client.id] ?? {
      requirement: "own-model-or-local",
      label: "Requires your own separate provider account, subscription, or local model."
    };
    return Object.freeze({
      clientId: client.id,
      label: client.label,
      verificationStatus: "untested-export",
      verificationLabel: UNTESTED_EXPORT_LABEL,
      subscriptionRequirement: meta.requirement,
      subscriptionLabel: meta.label,
      directMcpRequired: true,
      ...meta.directoryPolicyNote ? { directoryPolicyNote: meta.directoryPolicyNote } : {}
    });
  })
);
var DISCLOSURE_BY_ID = new Map(CLIENT_DISCLOSURES.map((d) => [d.clientId, d]));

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
  const rows = DESKTOP_CLIENTS.map((c) => `- **${c.label}** (\`${c.id}\`, \`${c.format}\`): \`${c.mcpConfigPath}\` (untested export)`);
  return [
    `# Untested MCP Config Exports (${DESKTOP_CLIENTS.length} Surfaces)`,
    "",
    `Remote endpoint: ${endpoint}`,
    "",
    "Generated config files are untested exports; run an actual `/mcp` tool call in your client to verify pairing.",
    "",
    "## Provider Subscriptions & Policy",
    "",
    "- Cloud and commercial AI clients require your own separate account or subscription with that provider; Webseidon never bills or subscribes automatically.",
    "- Direct Streamable HTTP `/mcp` pairing remains required; identity/Persona-based OpenAI directory submission is declined by owner policy.",
    "- GitHub and Cloudflare account creation, 2FA/recovery, terms, and any billing stay provider-owned (`https://github.com/signup` and `https://dash.cloudflare.com/sign-up`).",
    "- Requests go only to your connected AI app and Worker; blocked domains use isBlockedPrcDomain().",
    "",
    "Workspace configs at the ZIP root load directly in project folders; files under `mcp-configs/` merge cleanly into global client configs:",
    "",
    ...rows,
    ""
  ].join("\n");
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
var BOOL_FLAGS = /* @__PURE__ */ new Set(["--json", "--help", "-h", "--force", "--with-auth"]);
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
    "  create [site-name] --url <https-site-origin> [--dir <empty-path>] [--class <site-class>] [--with-auth] [--json]",
    "      Generate a complete Astro + Worker site in an empty directory (static-only by default; pass --with-auth for opt-in D1 login and /account/ portal). Never overwrites existing files.",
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
function requireSiteOrigin(raw) {
  if (!raw) throw new Error("create requires --url with your actual HTTPS site origin.");
  const origin = strictHttpsRootOrigin(raw);
  if (origin === null) {
    throw new Error("create requires an HTTPS root origin without credentials, path, query or fragment.");
  }
  return origin;
}
function scaffoldStarter(targetDir, siteName, origin, options = {}) {
  const withAuth = options.withAuth === true;
  if (existsSync(targetDir) && (lstatSync(targetDir).isSymbolicLink() || !lstatSync(targetDir).isDirectory() || readdirSync(targetDir).length > 0)) {
    throw new Error(`Site directory must be empty and not a symlink: ${targetDir}`);
  }
  const moduleDir = dirname(realpathSync(fileURLToPath(import.meta.url)));
  const starter = [resolve(moduleDir, "../starter"), resolve(moduleDir, "../../starter")].find((candidate) => existsSync(join(candidate, "astro.config.mjs")));
  if (!starter) throw new Error("Complete starter is missing from the Webseidon installation.");
  const files = /* @__PURE__ */ new Map();
  const collect = (dir, prefix = "", skipDirs) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const relative = join(prefix, entry.name);
      if (entry.isDirectory()) collect(join(dir, entry.name), relative, skipDirs);
      else if (entry.isFile()) files.set(relative, readFileSync(join(dir, entry.name)));
      else throw new Error(`Unsupported starter entry: ${relative}`);
    }
  };
  const baseSkip = /* @__PURE__ */ new Set(["node_modules", "dist", ".astro", ".git", ".wrangler", ".webseidon", "auth"]);
  collect(starter, "", baseSkip);
  if (withAuth) {
    const authOverlay = join(starter, "auth");
    if (!existsSync(join(authOverlay, "migrations/0001_core_auth.sql"))) {
      throw new Error("Auth starter overlay is missing from the Webseidon installation.");
    }
    const authSkip = /* @__PURE__ */ new Set(["node_modules", "dist", ".astro", ".git", ".wrangler", ".webseidon"]);
    collect(authOverlay, "", authSkip);
  }
  files.set(".gitignore", Buffer.from("node_modules/\ndist/\n.astro/\n.wrangler/\n.env\n.env.*\n!.env.example\n.dev.vars\n.dev.vars.*\n"));
  for (const name of ["LICENSE", "NOTICE"]) files.set(name, readFileSync(join(starter, "..", name)));
  const manifest = JSON.parse(files.get("package.json").toString());
  manifest.name = siteName;
  if (withAuth) {
    manifest.scripts = {
      ...manifest.scripts,
      "db:migrate:local": "wrangler d1 migrations apply DB --local",
      "db:migrate:remote": "wrangler d1 migrations apply DB --remote"
    };
  }
  files.set("package.json", Buffer.from(`${JSON.stringify(manifest, null, 2)}
`));
  const lock = JSON.parse(files.get("package-lock.json").toString());
  lock.name = siteName;
  lock.packages[""].name = siteName;
  files.set("package-lock.json", Buffer.from(`${JSON.stringify(lock, null, 2)}
`));
  const wrangler = JSON.parse(files.get("wrangler.jsonc").toString());
  wrangler.name = siteName;
  if (withAuth) {
    wrangler.d1_databases = [
      {
        binding: "DB",
        database_name: `${siteName}-db`,
        database_id: "REPLACE_WITH_D1_DATABASE_ID",
        migrations_dir: "migrations"
      }
    ];
    wrangler.ratelimits = [
      {
        name: "AUTH_RATE_LIMIT",
        namespace_id: "1001",
        simple: { limit: 10, period: 60 }
      }
    ];
    wrangler.vars = {
      ...wrangler.vars ?? {},
      TURNSTILE_SITE_KEY: ""
    };
  }
  files.set("wrangler.jsonc", Buffer.from(`${JSON.stringify(wrangler, null, 2)}
`));
  const config = files.get("astro.config.mjs").toString();
  if (!config.includes("site: 'https://example.org'")) throw new Error("Starter site-origin configuration has changed.");
  files.set("astro.config.mjs", Buffer.from(config.replace("site: 'https://example.org'", `site: ${JSON.stringify(new URL(origin).origin)}`)));
  for (const [relative, bytes] of files) {
    const dest = join(targetDir, relative);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes, { flag: "wx" });
  }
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
  const withAuth = parsed.bools.has("--with-auth");
  if (withAuth && sub !== "create") {
    return {
      code: 2,
      stdout: "",
      stderr: `webseidon argument error: --with-auth is only supported with create

${formatHelp()}`
    };
  }
  try {
    if (sub === "init" || sub === "create") {
      const rawSite = parsed.flags.get("--site") ?? parsed.positionals[0] ?? "my-webseidon-site";
      const siteName = sanitizeSiteSlug(rawSite);
      const targetDir = resolve(cwd, parsed.flags.get("--dir") ?? (sub === "create" ? siteName : "."));
      const workersUrl = sub === "create" ? requireSiteOrigin(parsed.flags.get("--url")) : sanitizeWorkersUrl(parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev", siteName);
      if (sub === "create") scaffoldStarter(targetDir, siteName, workersUrl, { withAuth });
      const siteClass = parsed.flags.get("--class") ?? "startup";
      const state = normalizeState({ siteName, workersUrl, siteClass, ...sub === "create" ? { completedNodes: [] } : {} });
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
        harbor: snapshot,
        ...sub === "create" ? {
          directory: targetDir,
          ...withAuth ? { authEnabled: true } : {},
          nextSteps: withAuth ? ["npm install", "npm run db:migrate:local", "npm run build", "npm run preview"] : ["npm install", "npm run build", "npm run preview"]
        } : {}
      };
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(summary, null, 2) : sub === "create" ? withAuth ? `Created auth-enabled site at ${targetDir}. In that directory, run npm install, npm run db:migrate:local, npm run build, then npm run preview. Set PASSWORD_PEPPER, RESEND_API_KEY, AUTH_FROM_EMAIL, PQ_KEM_PRIVATE_SEED, and PQ_SIGNING_PRIVATE_SEED with wrangler secret put before deploying (and if enabling Turnstile, set both build-time PUBLIC_TURNSTILE_SITE_KEY before npm run build and Worker secret TURNSTILE_SECRET_KEY).` : `Created complete site at ${targetDir}. In that directory, run npm install, npm run build, then npm run preview. Confirm your actual site origin before deploying.` : `Initialized ${outFile} (site=${state.siteName}, mcp=${summary.mcpEndpoint}, clients=${DESKTOP_CLIENTS.length})`,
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
      const hostname = new URL(workersUrl).hostname;
      if (isBlockedPrcDomain(hostname)) {
        throw new Error(`Blocked host: ${hostname}`);
      }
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
