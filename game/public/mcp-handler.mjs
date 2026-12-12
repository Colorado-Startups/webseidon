// GENERATED FROM packages/mcp-worker/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.
// packages/core/clients.ts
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

// packages/mcp-worker/preview.ts
function shortHash4(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 4).padStart(4, "0");
}
function cleanAliasPart(raw) {
  if (typeof raw !== "string") return "";
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  if (!cleaned) return "";
  return /^[a-z]/.test(cleaned) ? cleaned : `b-${cleaned}`;
}
function buildWorkersPreviewUrl(input = {}) {
  const explicitWorkersUrl = typeof input.workersUrl === "string" && input.workersUrl.trim() !== "" ? sanitizeWorkersUrl(input.workersUrl, "placeholder") : "";
  let workerName = "";
  let accountSub = "";
  if (explicitWorkersUrl && !explicitWorkersUrl.startsWith("https://placeholder.")) {
    const parsedHost = new URL(explicitWorkersUrl).hostname.toLowerCase();
    const labels = parsedHost.split(".");
    if (parsedHost.endsWith(".workers.dev") && labels.length === 4 && /^[a-z0-9-]+$/.test(labels[1])) {
      workerName = sanitizeSiteSlug(labels[0], "");
      accountSub = labels[1];
    }
  }
  if (!workerName && typeof input.siteName === "string" && input.siteName.trim() !== "") {
    workerName = sanitizeSiteSlug(input.siteName, "");
  }
  if (!accountSub && typeof input.accountSubdomain === "string" && input.accountSubdomain.trim() !== "") {
    accountSub = input.accountSubdomain.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  }
  if (!workerName || !accountSub) {
    throw new Error("Provide either a valid https://<worker>.<subdomain>.workers.dev URL or both siteName and accountSubdomain.");
  }
  const maxAliasLen = 63 - 1 - workerName.length;
  if (maxAliasLen < 1) {
    throw new Error(`Worker name "${workerName}" leaves no space for a preview alias within Cloudflare's 63-character label limit.`);
  }
  const hasPrInput = typeof input.prNumber === "number" || typeof input.prNumber === "string" && input.prNumber.trim() !== "";
  const prNum = hasPrInput ? Number(input.prNumber) : NaN;
  const hasValidPr = Number.isSafeInteger(prNum) && prNum > 0 && prNum <= 999999999;
  const branchSlug = cleanAliasPart(input.branch);
  const rawAlias = hasValidPr ? `pr-${prNum}` : branchSlug || "preview";
  let previewAlias;
  if (rawAlias.length <= maxAliasLen) {
    previewAlias = rawAlias;
  } else if (hasValidPr) {
    throw new Error(
      `Worker name "${workerName}" leaves only ${maxAliasLen} characters for alias, too short to preserve full PR alias "${rawAlias}".`
    );
  } else if (maxAliasLen < 6) {
    throw new Error(
      `Worker name "${workerName}" leaves only ${maxAliasLen} characters, too short for a unique branch preview alias.`
    );
  } else {
    const suffix = `-${shortHash4(rawAlias)}`;
    const prefix = rawAlias.slice(0, maxAliasLen - suffix.length).replace(/-+$/, "");
    previewAlias = prefix ? `${prefix}${suffix}` : `b${suffix}`;
  }
  if (!previewAlias || !/^[a-z]/.test(previewAlias)) {
    throw new Error(`Preview alias "${rawAlias}" could not fit within ${maxAliasLen} characters with a leading lowercase letter.`);
  }
  const previewUrl = `https://${previewAlias}-${workerName}.${accountSub}.workers.dev/`;
  return {
    siteName: workerName,
    previewAlias,
    previewUrl,
    workersCommand: `npx wrangler versions upload --preview-alias ${previewAlias}`,
    verificationChecklist: [
      "Confirm HTTP 200 and strict CSP header (no unsafe-inline)",
      "Verify #001970 Brand Light contrast and Pause motion button",
      "Check /llms.txt, /mcp health, and CLS <= 0.1 before merging PR"
    ]
  };
}

// packages/mcp-worker/telemetry.ts
function asObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val) ? val : null;
}
function finiteInRange(raw, min, max) {
  if (typeof raw !== "number" && (typeof raw !== "string" || raw.trim() === "")) return void 0;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? n : void 0;
}
function assembleTelemetry(input, lighthouseScore, cls) {
  const initialJsGzipBytes = finiteInRange(input.initialJsGzipBytes, 0, 5e6);
  const pageViewsMonthly = finiteInRange(input.pageViewsMonthly ?? input.monthlyPageViews, 0, 1e8);
  return {
    ...lighthouseScore !== void 0 ? { lighthouseScore } : {},
    ...cls !== void 0 ? { cls } : {},
    ...initialJsGzipBytes !== void 0 ? { initialJsGzipBytes } : {},
    ...pageViewsMonthly !== void 0 ? { pageViewsMonthly } : {},
    ...typeof input.hasLlmsTxt === "boolean" ? { hasLlmsTxt: input.hasLlmsTxt } : {},
    ...typeof input.hasServerJson === "boolean" ? { hasServerJson: input.hasServerJson } : {},
    ...typeof input.hasCspHeaders === "boolean" ? { hasCspHeaders: input.hasCspHeaders } : {},
    ...typeof input.scopedWorker === "boolean" ? { scopedWorker: input.scopedWorker } : {},
    measuredAtIso: typeof input.measuredAtIso === "string" && input.measuredAtIso ? input.measuredAtIso.slice(0, 64) : (/* @__PURE__ */ new Date()).toISOString()
  };
}
function ingestBossTelemetryPayload(raw) {
  const input = asObject(raw);
  if (!input) {
    throw new Error("Telemetry payload must be a JSON object");
  }
  const warnings = [];
  const lhr = asObject(input.lighthouseResult) ?? asObject(input.lhr) ?? (asObject(input.categories) ? input : null);
  const categories = lhr ? asObject(lhr.categories) : null;
  const audits = lhr ? asObject(lhr.audits) : null;
  if (lhr && categories) {
    const perfCat = asObject(categories.performance);
    const rawScore = finiteInRange(perfCat?.score, 0, 1);
    const lighthouseScore2 = rawScore !== void 0 ? Math.round(rawScore * 100) : finiteInRange(input.lighthouseScore ?? input.performanceScore, 0, 100);
    const clsAudit = audits ? asObject(audits["cumulative-layout-shift"]) : null;
    const cls2 = finiteInRange(clsAudit?.numericValue, 0, 10) ?? finiteInRange(input.cls, 0, 10);
    if (lighthouseScore2 === void 0) warnings.push("Missing categories.performance.score in Lighthouse LHR");
    return {
      source: "lighthouse-lhr",
      warnings,
      normalized: assembleTelemetry(input, lighthouseScore2, cls2)
    };
  }
  const lighthouseScore = finiteInRange(input.lighthouseScore ?? input.performanceScore, 0, 100);
  const cls = finiteInRange(input.cls, 0, 10);
  return {
    source: "structured-summary",
    warnings,
    normalized: assembleTelemetry(input, lighthouseScore, cls)
  };
}

// packages/mcp-worker/handler.ts
var SECURITY_HEADERS = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()"
};
var HARBOR_STATE_PROPERTIES = {
  siteClass: { type: "string", description: "portfolio | startup | docs | waitlist" },
  siteName: { type: "string" },
  workersUrl: { type: "string" },
  githubMode: { type: "string", description: "personal | organization | enterprise" },
  githubOwner: { type: "string" },
  cloudflareMode: { type: "string", description: "personal | business" },
  client: {
    type: "string",
    description: "chatgpt | vscode | claude | grok | devin | opencode | lmstudio | antigravity | anythingllm | goose | zed | m365 | generic"
  },
  expressMode: { type: "boolean" },
  completedNodes: { type: "array", items: { type: "string" } },
  clearedBosses: { type: "array", items: { type: "string" } },
  completedAdventureSteps: { type: "array", items: { type: "string" } },
  weeklyStreak: { type: "integer" },
  graceWeeksUsed: { type: "integer" }
};
var READ_ONLY_HINTS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};
function readOnlyAnnotations(title) {
  return { title, ...READ_ONLY_HINTS };
}
var MCP_TOOLS = [
  {
    name: "audit_harbor",
    title: "Audit Harbor State",
    description: "Evaluate Webseidon 5 Hull Shields, Boss HP Audits, Adventures, Tier, and Site Clocks from Harbor state.",
    annotations: readOnlyAnnotations("Audit Harbor State"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "get_voyage_status",
    title: "Get Voyage Status",
    description: "Return AI-first 5-Node Setup Voyage progress (20% endowed base) and Express Mode status.",
    annotations: readOnlyAnnotations("Get Voyage Status"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "suggest_next_node",
    title: "Suggest Next Quest Step",
    description: "Return the single highest-priority next Voyage node, Adventure step, or Boss Audit.",
    annotations: readOnlyAnnotations("Suggest Next Quest Step"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "list_adventures",
    title: "List 8-Branch Adventures",
    description: "Return the 8-Branch Adventure Skill Tree (Structure, Theme, Brand, SEO, AEO, Security, Domain, Launch Loop).",
    annotations: readOnlyAnnotations("List 8-Branch Adventures"),
    inputSchema: {
      type: "object",
      properties: {
        completedAdventureSteps: { type: "array", items: { type: "string" } }
      }
    }
  },
  {
    name: "export_blueprint",
    title: "Export Harbor Blueprint & MCP Config",
    description: "Export .webseidon/harbor.json snapshot and 13+ desktop AI MCP client configuration.",
    annotations: readOnlyAnnotations("Export Harbor Blueprint & MCP Config"),
    inputSchema: { type: "object", properties: HARBOR_STATE_PROPERTIES }
  },
  {
    name: "get_preview_url",
    title: "Compute Cloudflare Workers Preview URL",
    description: "Compute deterministic Cloudflare Workers Preview URL and pre-merge visual audit checklist.",
    annotations: readOnlyAnnotations("Compute Cloudflare Workers Preview URL"),
    inputSchema: {
      type: "object",
      properties: {
        siteName: { type: "string" },
        accountSubdomain: { type: "string" },
        workersUrl: { type: "string" },
        branch: { type: "string" },
        prNumber: { type: "integer" }
      }
    }
  },
  {
    name: "ingest_boss_telemetry",
    title: "Ingest Boss Audit Telemetry",
    description: "Ingest Lighthouse LHR or Cloudflare Web Analytics summary JSON into Boss Audit HP evaluation.",
    annotations: readOnlyAnnotations("Ingest Boss Audit Telemetry"),
    inputSchema: {
      type: "object",
      properties: {
        lighthouseResult: { type: "object" },
        lighthouseScore: { type: "number" },
        cls: { type: "number" },
        initialJsGzipBytes: { type: "number" },
        pageViewsMonthly: { type: "number" },
        hasLlmsTxt: { type: "boolean" },
        hasServerJson: { type: "boolean" },
        hasCspHeaders: { type: "boolean" },
        scopedWorker: { type: "boolean" },
        harborState: { type: "object", properties: HARBOR_STATE_PROPERTIES }
      }
    }
  }
];
function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
function jsonResponse(data, status = 200, extraHeaders = {}) {
  return withSecurityHeaders(
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", ...extraHeaders }
    })
  );
}
function textResponse(body, status = 200) {
  return withSecurityHeaders(
    new Response(body, {
      status,
      headers: { "content-type": "text/markdown; charset=utf-8" }
    })
  );
}
function isPlainObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}
function buildLlmsTxt(harbor, origin, full) {
  const mcpUrl = `${origin}/mcp`;
  const lines = [
    "# Webseidon",
    "",
    "> Open-source website-building AI harbor warden by Colorado Startups. Pairs 13+ desktop AI apps over Streamable HTTP `/mcp` on `$0` Cloudflare Workers + Static Assets.",
    "",
    "## Key Endpoints",
    `- Remote Streamable HTTP MCP: ${mcpUrl}`,
    `- MCP Metadata: ${origin}/api/mcp`,
    `- Health Check: ${origin}/api/health`,
    "- Official Registry ID: `io.github.Colorado-Startups/webseidon`",
    "- Source Repository: https://github.com/Colorado-Startups/webseidon",
    "",
    "## 5-Node AI-First Setup Voyage",
    ...harbor.VOYAGE_NODES.map((n) => `- ${n.order}. **${n.title}** (${n.requirement}): ${n.summary}`),
    "",
    "## 8 Post-Setup Adventures",
    ...harbor.ADVENTURES.map((a) => `- ${a.order}. **${a.title}** (${a.wing}, ${a.requirement}): ${a.summary}`)
  ];
  if (full) {
    lines.push(
      "",
      "## 5 Sea-Monster Boss Audits",
      ...harbor.BOSS_AUDITS.map((b) => `- **${b.monster}** (${b.shield}, +${b.xp} XP): ${b.summary}`),
      "",
      "## Supported AI Clients (13+)",
      ...harbor.DESKTOP_CLIENTS.map((c) => `- **${c.label}** (\`${c.id}\`): \`${c.mcpConfigPath}\``),
      "",
      "## Exposed MCP Tools",
      ...MCP_TOOLS.map((t) => `- \`${t.name}\`: ${t.description}`)
    );
  }
  return `${lines.join("\n")}
`;
}
var SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26"];
var DEFAULT_PROTOCOL_VERSION = "2025-03-26";
function createMcpWorker(harbor) {
  const { BOSS_AUDITS, VOYAGE_NODES, evaluateHarbor, exportHarborSnapshot } = harbor;
  function negotiateProtocolVersion(requested) {
    if (typeof requested === "string" && SUPPORTED_PROTOCOL_VERSIONS.includes(requested)) {
      return requested;
    }
    return DEFAULT_PROTOCOL_VERSION;
  }
  function buildRecommendation(ev) {
    if (ev.nextNode) {
      return {
        kind: "voyage",
        nodeId: ev.nextNode.id,
        title: ev.nextNode.title,
        summary: ev.nextNode.summary,
        prompt: `Complete Voyage step ${ev.nextNode.title}: ${ev.nextNode.summary}`
      };
    }
    const nextAdv = ev.adventures.find((a) => !a.completed) ?? null;
    if (nextAdv) {
      const nextStep = nextAdv.steps.find((s) => !s.done) ?? nextAdv.steps[0];
      return {
        kind: "adventure-step",
        adventureId: nextAdv.id,
        adventureTitle: nextAdv.title,
        stepId: nextStep.id,
        stepTitle: nextStep.label,
        outputFile: nextStep.outputFile,
        prompt: `Complete Adventure step "${nextStep.label}" (${nextStep.outputFile}) for ${nextAdv.title}: ${nextAdv.summary}`
      };
    }
    if (ev.nextBoss) {
      return {
        kind: "boss",
        bossId: ev.nextBoss.id,
        monster: ev.nextBoss.monster,
        shield: ev.nextBoss.shield,
        summary: ev.nextBoss.summary,
        prompt: ev.nextBoss.weakSpotPrompt
      };
    }
    return {
      kind: "complete",
      title: ev.tier.label,
      summary: "Harbor Voyage, Adventures, and Boss Audits complete."
    };
  }
  function handleMcp(rpc, headerVersion) {
    const id = isPlainObject(rpc) ? rpc.id ?? null : null;
    const defaultHeaders = { "mcp-protocol-version": headerVersion };
    if (!isPlainObject(rpc) || rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
      return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid JSON-RPC request" } }, 400, defaultHeaders);
    }
    if (rpc.method === "initialize") {
      const reqVersion = isPlainObject(rpc.params) ? rpc.params.protocolVersion : void 0;
      const negotiated = negotiateProtocolVersion(typeof reqVersion === "string" ? reqVersion : headerVersion);
      return jsonResponse(
        {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: negotiated,
            serverInfo: { name: "webseidon-mcp", version: "2.0.0" },
            capabilities: { tools: {} }
          }
        },
        200,
        { "mcp-protocol-version": negotiated }
      );
    }
    const mcpHeaders = defaultHeaders;
    if (rpc.method === "ping") {
      return jsonResponse({ jsonrpc: "2.0", id, result: {} }, 200, mcpHeaders);
    }
    if (rpc.method === "notifications/initialized") {
      return withSecurityHeaders(new Response(null, { status: 202, headers: mcpHeaders }));
    }
    if (rpc.method === "tools/list") {
      return jsonResponse({ jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } }, 200, mcpHeaders);
    }
    if (rpc.method === "tools/call") {
      if (!isPlainObject(rpc.params) || typeof rpc.params.name !== "string") {
        return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid params object" } }, 400, mcpHeaders);
      }
      const rawArgs = rpc.params.arguments === void 0 ? {} : rpc.params.arguments;
      if (!isPlainObject(rawArgs)) {
        return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32602, message: "Tool arguments must be an object" } }, 400, mcpHeaders);
      }
      const name = rpc.params.name;
      let payload;
      let isError = false;
      if (name === "audit_harbor") {
        payload = evaluateHarbor(rawArgs);
      } else if (name === "get_voyage_status") {
        const ev = evaluateHarbor(rawArgs);
        payload = { voyagePct: ev.voyagePct, nodes: VOYAGE_NODES, completedNodes: ev.state.completedNodes, expressMode: ev.state.expressMode };
      } else if (name === "suggest_next_node") {
        const ev = evaluateHarbor(rawArgs);
        const nextAdv = ev.adventures.find((a) => !a.completed) ?? null;
        payload = {
          recommendation: buildRecommendation(ev),
          nextNode: ev.nextNode,
          nextAdventure: nextAdv,
          nextBoss: ev.nextBoss,
          tier: ev.tier
        };
      } else if (name === "list_adventures") {
        const ev = evaluateHarbor(rawArgs);
        payload = { completedAdventures: ev.completedAdventures, totalAdventures: ev.totalAdventures, adventureXp: ev.adventureXp, adventures: ev.adventures };
      } else if (name === "export_blueprint") {
        payload = { snapshot: exportHarborSnapshot(rawArgs), mcp: evaluateHarbor(rawArgs).mcp };
      } else if (name === "get_preview_url") {
        try {
          payload = buildWorkersPreviewUrl(rawArgs);
        } catch (err) {
          isError = true;
          payload = { error: err instanceof Error ? err.message : "Invalid preview request" };
        }
      } else if (name === "ingest_boss_telemetry") {
        try {
          const ingested = ingestBossTelemetryPayload(rawArgs);
          const baseState = isPlainObject(rawArgs.harborState) ? rawArgs.harborState : {};
          const ev = evaluateHarbor({ ...baseState, telemetry: ingested.normalized });
          payload = { source: ingested.source, warnings: ingested.warnings, telemetry: ingested.normalized, evaluation: ev };
        } catch (err) {
          return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32602, message: err instanceof Error ? err.message : "Invalid telemetry" } }, 400, mcpHeaders);
        }
      } else {
        return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } }, 404, mcpHeaders);
      }
      return jsonResponse(
        {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(payload) }],
            ...isError ? { isError: true } : {}
          }
        },
        200,
        mcpHeaders
      );
    }
    return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${rpc.method}` } }, 404, mcpHeaders);
  }
  return {
    async fetch(request, env = {}) {
      const url = new URL(request.url);
      if (url.pathname === "/.well-known/openai-apps-challenge" && request.method === "GET") {
        const challenge = typeof env.OPENAI_APPS_CHALLENGE === "string" ? env.OPENAI_APPS_CHALLENGE.trim() : "";
        if (challenge !== "") {
          return withSecurityHeaders(
            new Response(challenge, {
              status: 200,
              headers: { "content-type": "text/plain; charset=utf-8" }
            })
          );
        }
      }
      if (url.pathname === "/api/health" && request.method === "GET") {
        return jsonResponse({
          ok: true,
          character: "Webseidon",
          version: "2.0.0",
          voyageNodes: VOYAGE_NODES.length,
          adventures: harbor.ADVENTURES.length,
          bossAudits: BOSS_AUDITS.length,
          clients: harbor.DESKTOP_CLIENTS.length
        });
      }
      if (url.pathname === "/api/blueprint" && request.method === "POST") {
        let body;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ error: "Invalid JSON body" }, 400);
        }
        if (!isPlainObject(body)) {
          return jsonResponse({ error: "JSON body must be an object" }, 400);
        }
        return jsonResponse(evaluateHarbor(body));
      }
      if (url.pathname === "/api/mcp" && request.method === "GET") {
        return jsonResponse({
          protocol: "mcp-streamable-http",
          endpoint: "/mcp",
          server: "webseidon-mcp",
          registryName: "io.github.Colorado-Startups/webseidon",
          tools: MCP_TOOLS.map((t) => t.name)
        });
      }
      if (url.pathname === "/llms.txt" && request.method === "GET") {
        return textResponse(buildLlmsTxt(harbor, url.origin, false));
      }
      if (url.pathname === "/llms-full.txt" && request.method === "GET") {
        return textResponse(buildLlmsTxt(harbor, url.origin, true));
      }
      if (url.pathname === "/mcp") {
        const rawHeaderVersion = request.headers.get("mcp-protocol-version");
        const hasExplicitHeader = rawHeaderVersion !== null && rawHeaderVersion.trim() !== "";
        const isSupportedHeader = hasExplicitHeader && SUPPORTED_PROTOCOL_VERSIONS.includes(rawHeaderVersion.trim());
        const protocolVersion = isSupportedHeader ? rawHeaderVersion.trim() : DEFAULT_PROTOCOL_VERSION;
        const mcpHeaders = { "mcp-protocol-version": protocolVersion };
        if (request.method === "OPTIONS") {
          return withSecurityHeaders(new Response(null, { status: 204, headers: { allow: "POST, OPTIONS", ...mcpHeaders } }));
        }
        if (request.method === "POST") {
          let rpc;
          try {
            rpc = await request.json();
          } catch {
            return jsonResponse({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400, mcpHeaders);
          }
          const isInit = isPlainObject(rpc) && rpc.method === "initialize";
          if (hasExplicitHeader && !isSupportedHeader && !isInit) {
            return jsonResponse(
              { jsonrpc: "2.0", id: isPlainObject(rpc) ? rpc.id ?? null : null, error: { code: -32600, message: `Unsupported Mcp-Protocol-Version: ${rawHeaderVersion}` } },
              400,
              mcpHeaders
            );
          }
          return handleMcp(rpc, protocolVersion);
        }
        return jsonResponse({ error: "Method not allowed; use POST /mcp or GET /api/mcp" }, 405, { allow: "POST, OPTIONS", ...mcpHeaders });
      }
      if (env.ASSETS?.fetch) {
        return withSecurityHeaders(await env.ASSETS.fetch(request));
      }
      return jsonResponse({ error: "Not found" }, 404);
    }
  };
}
export {
  DEFAULT_PROTOCOL_VERSION,
  MCP_TOOLS,
  SUPPORTED_PROTOCOL_VERSIONS,
  createMcpWorker,
  withSecurityHeaders
};
