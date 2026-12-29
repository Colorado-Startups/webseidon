/**
 * Shared Cloudflare Worker handler for Streamable HTTP /mcp v2, /llms.txt, /llms-full.txt,
 * /api/health, and /api/blueprint. Includes MCP tool annotations, #4 telemetry, and #5 preview URLs.
 */
import {
  DEFAULT_PROTOCOL_VERSION,
  LEGACY_PROTOCOL_VERSION,
  SUPPORTED_PROTOCOL_VERSIONS,
} from '@colorado-startups/character-kit/worker';
import { DESKTOP_CLIENTS, lookupClientId, sanitizeSiteSlug, strictHttpsRootOrigin } from '../core/clients.ts';
import { verifyMeasuredEvidence } from '../core/pq-edge-audit.ts';
import type * as HarborModule from '../core/runtime-entry.ts';
import { buildWorkersPreviewUrl } from './preview.ts';
import {
  PAIRING_NONCE_RE,
  PAIRING_SESSION_ID_RE,
  PAIRING_TOOL_NAME,
  buildBootstrapHandshakeReceipt,
  decodeMcpSessionId,
  encodeMcpSessionId,
  isDisallowedProbeClientName,
  isDisallowedProbeUserAgent,
  normalizeBootstrapMcpEndpoint,
  sanitizePairingText,
  sanitizeReportedMetadata,
} from './pairing.ts';
import { ingestBossTelemetryPayload } from './telemetry.ts';

const SECURITY_HEADERS: Record<string, string> = {
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

function readRuntimePqTlsGroup(request?: Request): string | undefined {
  const cf = (request as { cf?: { tlsClientKeyExchangeGroup?: unknown } } | undefined)?.cf;
  return typeof cf?.tlsClientKeyExchangeGroup === 'string' ? cf.tlsClientKeyExchangeGroup : undefined;
}

function pqTlsStatusHeader(request?: Request): string {
  const group = readRuntimePqTlsGroup(request);
  if (!group) return 'unavailable:none';
  if (group === 'X25519MLKEM768') return `pq:${group}`;
  if (group === 'UNK') return 'unknown:UNK';
  return `classical:${group}`;
}

let cachedPqProbe: Promise<{
  webcryptoModernAlgorithms: boolean;
  pqTokenAlgorithm: string;
  pqTokenVerified: boolean;
}> | null = null;

function probePqTokenSigning(): Promise<{
  webcryptoModernAlgorithms: boolean;
  pqTokenAlgorithm: string;
  pqTokenVerified: boolean;
}> {
  if (!cachedPqProbe) {
    cachedPqProbe = runPqTokenSelfCheck();
  }
  return cachedPqProbe;
}

async function runPqTokenSelfCheck(): Promise<{
  webcryptoModernAlgorithms: boolean;
  pqTokenAlgorithm: string;
  pqTokenVerified: boolean;
}> {
  const ctor = (globalThis as { SubtleCrypto?: { supports?: (op: string, alg: string) => boolean } }).SubtleCrypto;
  if (typeof ctor?.supports === 'function') {
    try {
      if (
        !ctor.supports('sign', 'ML-DSA-65') ||
        !ctor.supports('verify', 'ML-DSA-65') ||
        !ctor.supports('encapsulateBits', 'ML-KEM-768')
      ) {
        return { webcryptoModernAlgorithms: false, pqTokenAlgorithm: 'none', pqTokenVerified: false };
      }
    } catch {
      return { webcryptoModernAlgorithms: false, pqTokenAlgorithm: 'none', pqTokenVerified: false };
    }
  }
  try {
    const pair = (await crypto.subtle.generateKey('ML-DSA-65' as AlgorithmIdentifier, false, [
      'sign',
      'verify',
    ])) as CryptoKeyPair;
    const msg = new TextEncoder().encode('webseidon-pq-edge-self-check');
    const sig = await crypto.subtle.sign('ML-DSA-65' as AlgorithmIdentifier, pair.privateKey, msg);
    const verified = await crypto.subtle.verify('ML-DSA-65' as AlgorithmIdentifier, pair.publicKey, sig, msg);
    return {
      webcryptoModernAlgorithms: true,
      pqTokenAlgorithm: verified ? 'ML-DSA-65' : 'none',
      pqTokenVerified: verified,
    };
  } catch {
    return { webcryptoModernAlgorithms: false, pqTokenAlgorithm: 'none', pqTokenVerified: false };
  }
}

const HARBOR_STATE_PROPERTIES = {
  siteClass: { type: 'string', description: 'portfolio | startup | docs | waitlist' },
  siteName: { type: 'string' },
  workersUrl: { type: 'string' },
  githubMode: { type: 'string', description: 'personal | organization | enterprise' },
  githubOwner: { type: 'string' },
  cloudflareMode: { type: 'string', description: 'personal | business' },
  client: {
    type: 'string',
    description: `Supported desktop or enterprise AI client ID (${DESKTOP_CLIENTS.map((c) => c.id).join(' | ')})`,
  },
  expressMode: { type: 'boolean' },
  completedNodes: { type: 'array', items: { type: 'string' } },
  nodeEvidence: { type: 'object', description: 'Scoped per-node verification evidence keyed by VoyageNodeId' },
  clearedBosses: { type: 'array', items: { type: 'string' } },
  completedAdventureSteps: { type: 'array', items: { type: 'string' } },
  weeklyStreak: { type: 'integer' },
  graceWeeksUsed: { type: 'integer' },
};

const READ_ONLY_HINTS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function readOnlyAnnotations(title: string) {
  return { title, ...READ_ONLY_HINTS } as const;
}

export const MCP_TOOLS = [
  {
    name: 'audit_harbor',
    title: 'Audit Harbor State',
    description: 'Evaluate Webseidon 5 Hull Shields, Boss HP Audits, Adventures, Tier, and Site Clocks from Harbor state.',
    annotations: readOnlyAnnotations('Audit Harbor State'),
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: 'get_voyage_status',
    title: 'Get Voyage Status',
    description: 'Return AI-first 5-Node Setup Voyage verified progress and Express Mode status.',
    annotations: readOnlyAnnotations('Get Voyage Status'),
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: 'suggest_next_node',
    title: 'Suggest Next Quest Step',
    description: 'Return the single highest-priority next Voyage node, Adventure step, or Boss Audit.',
    annotations: readOnlyAnnotations('Suggest Next Quest Step'),
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: 'list_adventures',
    title: 'List 8-Branch Adventures',
    description: 'Return the 8-Branch Adventure Skill Tree (Structure, Theme, Brand, SEO, AEO, Security, Domain, Launch Loop).',
    annotations: readOnlyAnnotations('List 8-Branch Adventures'),
    inputSchema: {
      type: 'object',
      properties: {
        completedAdventureSteps: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'export_blueprint',
    title: 'Export Harbor Blueprint & MCP Config',
    description: 'Export .webseidon/harbor.json snapshot and 13+ desktop AI MCP client configuration.',
    annotations: readOnlyAnnotations('Export Harbor Blueprint & MCP Config'),
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: 'get_preview_url',
    title: 'Compute Cloudflare Workers Preview URL',
    description: 'Compute deterministic Cloudflare Workers Preview URL and pre-merge visual audit checklist.',
    annotations: readOnlyAnnotations('Compute Cloudflare Workers Preview URL'),
    inputSchema: {
      type: 'object',
      properties: {
        siteName: { type: 'string' },
        accountSubdomain: { type: 'string' },
        workersUrl: { type: 'string' },
        branch: { type: 'string' },
        prNumber: { type: 'integer' },
      },
    },
  },
  {
    name: 'audit_pq_edge',
    title: 'Audit Post-Quantum Edge Gate',
    description:
      'Verify runtime X25519MLKEM768 TLS, HSTS preload, strict CSP, webcrypto_modern_algorithms, and ML-DSA-65 token signing without trusting caller telemetry.',
    annotations: readOnlyAnnotations('Audit Post-Quantum Edge Gate'),
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: PAIRING_TOOL_NAME,
    title: 'Verify Bootstrap MCP Handshake',
    description:
      'Record an observable self-reported desktop-client handshake receipt for a pending pairing session on /mcp. Does not assert cryptographic client identity; raw curl/probe clients are rejected.',
    annotations: readOnlyAnnotations('Verify Bootstrap MCP Handshake'),
    inputSchema: {
      type: 'object',
      required: ['sessionId', 'nonce', 'client', 'clientVersion', 'clientOs'],
      properties: {
        sessionId: { type: 'string', description: 'Pending pairing session ID (wspair_<hex>)' },
        nonce: { type: 'string', description: 'Single-use pairing challenge nonce (hex)' },
        client: {
          type: 'string',
          description: `Supported desktop or enterprise AI client ID (${DESKTOP_CLIENTS.map((c) => c.id).join(' | ')})`,
        },
        clientVersion: { type: 'string', description: 'Client version string (self-reported)' },
        clientOs: { type: 'string', description: 'Client OS and architecture (e.g. darwin-arm64, linux-x64, win32-x64)' },
        expectedEndpoint: { type: 'string', description: 'Optional canonical /mcp endpoint URL to cross-check' },
      },
    },
  },
  {
    name: 'ingest_boss_telemetry',
    title: 'Ingest Boss Audit Telemetry (Advisory)',
    description:
      'Normalize Lighthouse LHR or Cloudflare Web Analytics JSON as advisory metrics. Never awards verified Boss shields from caller-supplied telemetry.',
    annotations: readOnlyAnnotations('Ingest Boss Audit Telemetry (Advisory)'),
    inputSchema: {
      type: 'object',
      properties: {
        lighthouseResult: { type: 'object' },
        lighthouseScore: { type: 'number' },
        cls: { type: 'number' },
        initialJsGzipBytes: { type: 'number' },
        pageViewsMonthly: { type: 'number' },
        hasLlmsTxt: { type: 'boolean' },
        hasServerJson: { type: 'boolean' },
        hasCspHeaders: { type: 'boolean' },
        scopedWorker: { type: 'boolean' },
        harborState: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
      },
    },
  },
] as const;

export function withSecurityHeaders(response: Response, request?: Request): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  if (request) headers.set('x-pq-tls-status', pqTlsStatusHeader(request));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return withSecurityHeaders(
    new Response(JSON.stringify(data), {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
    }),
  );
}

function textResponse(body: string, status = 200): Response {
  return withSecurityHeaders(
    new Response(body, {
      status,
      headers: { 'content-type': 'text/markdown; charset=utf-8' },
    }),
  );
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function buildLlmsTxt(harbor: typeof HarborModule, origin: string, full: boolean): string {
  const mcpUrl = `${origin}/mcp`;
  const lines = [
    '# Webseidon',
    '',
    '> Open-source AI-powered Hero Agent (website-building harbor warden) by Colorado Startups. Runs in your own AI tool and can make mistakes, so inspect previews and review Cloudflare or DNS changes before shipping. Pairs 13+ desktop AI apps over Streamable HTTP `/mcp` on `$0` Cloudflare Workers + Static Assets.',
    '',
    '## Key Endpoints',
    `- Remote Streamable HTTP MCP: ${mcpUrl}`,
    `- MCP Metadata: ${origin}/api/mcp`,
    `- Health Check: ${origin}/api/health`,
    '- Official Registry ID: `io.github.Colorado-Startups/webseidon`',
    '- Source Repository: https://github.com/Colorado-Startups/webseidon',
    '',
    '## 5-Node AI-First Setup Voyage',
    ...harbor.VOYAGE_NODES.map((n) => `- ${n.order}. **${n.title}** (${n.requirement}): ${n.summary}`),
    '',
    '## 8 Post-Setup Adventures',
    ...harbor.ADVENTURES.map((a) => `- ${a.order}. **${a.title}** (${a.wing}, ${a.requirement}): ${a.summary}`),
  ];
  if (full) {
    lines.push(
      '',
      '## 5 Sea-Monster Boss Audits',
      ...harbor.BOSS_AUDITS.map((b) => `- **${b.monster}** (${b.shield}, +${b.xp} XP): ${b.summary}`),
      '',
      '## Supported AI Clients (13+)',
      ...harbor.DESKTOP_CLIENTS.map((c) => `- **${c.label}** (\`${c.id}\`): \`${c.mcpConfigPath}\``),
      '',
      '## Exposed MCP Tools',
      ...MCP_TOOLS.map((t) => `- \`${t.name}\`: ${t.description}`),
    );
  }
  return `${lines.join('\n')}\n`;
}

export const HEADERLESS_FALLBACK_VERSION = SUPPORTED_PROTOCOL_VERSIONS.at(-2) ?? LEGACY_PROTOCOL_VERSION;
export { DEFAULT_PROTOCOL_VERSION, LEGACY_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS };

const PUBLIC_SITE_KEYS = ['siteName', 'workersUrl', 'siteClass'] as const;
const STATE_TOOLS = new Set(['audit_harbor', 'audit_pq_edge', 'get_voyage_status', 'suggest_next_node', 'list_adventures', 'export_blueprint', 'ingest_boss_telemetry']);
const SITE_IDENTITY_ERROR = 'Changing siteName or workersUrl requires workersUrl to be an explicit HTTPS root origin without credentials, path, query or fragment.';

function freezeSiteDefaults(siteDefaults: unknown): Readonly<Record<string, unknown>> {
  if (!isPlainObject(siteDefaults)) return Object.freeze({});
  const picked: Record<string, unknown> = { completedNodes: [] };
  for (const key of PUBLIC_SITE_KEYS) {
    if (typeof siteDefaults[key] === 'string') picked[key] = siteDefaults[key];
  }
  return Object.freeze(picked);
}

export function createMcpWorker(harbor: typeof HarborModule, siteDefaults?: unknown) {
  const { BOSS_AUDITS, VOYAGE_NODES, evaluateHarbor, exportHarborSnapshot } = harbor;
  const defaults = freezeSiteDefaults(siteDefaults);

  const defaultSiteName = harbor.DEFAULT_HARBOR_STATE.siteName;
  const effectiveSiteName = (raw: unknown) => (typeof raw === 'string' && raw.trim() ? sanitizeSiteSlug(raw, defaultSiteName) : defaultSiteName);

  function siteIdentityError(args: Record<string, unknown>): string | null {
    if (typeof defaults.workersUrl !== 'string') return null;
    if (args.workersUrl !== undefined) return strictHttpsRootOrigin(args.workersUrl) === null ? SITE_IDENTITY_ERROR : null;
    const changesName = args.siteName !== undefined && effectiveSiteName(args.siteName) !== effectiveSiteName(defaults.siteName);
    return changesName ? SITE_IDENTITY_ERROR : null;
  }

  function withSiteDefaults(args: Record<string, unknown>): Record<string, unknown> {
    const base: Record<string, unknown> = structuredClone(defaults);
    return { ...base, ...args };
  }

  function negotiateProtocolVersion(requested: unknown): string {
    if (typeof requested === 'string' && (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)) {
      return requested;
    }
    return DEFAULT_PROTOCOL_VERSION;
  }

  function buildRecommendation(ev: ReturnType<typeof evaluateHarbor>) {
    if (ev.nextNode) {
      return {
        kind: 'voyage' as const,
        nodeId: ev.nextNode.id,
        title: ev.nextNode.title,
        summary: ev.nextNode.summary,
        prompt: `Complete Voyage step ${ev.nextNode.title}: ${ev.nextNode.summary}`,
      };
    }
    const nextAdv = ev.adventures.find((a) => !a.completed) ?? null;
    if (nextAdv) {
      const nextStep = nextAdv.steps.find((s) => !s.done) ?? nextAdv.steps[0];
      return {
        kind: 'adventure-step' as const,
        adventureId: nextAdv.id,
        adventureTitle: nextAdv.title,
        stepId: nextStep.id,
        stepTitle: nextStep.label,
        outputFile: nextStep.outputFile,
        prompt: `Complete Adventure step "${nextStep.label}" (${nextStep.outputFile}) for ${nextAdv.title}: ${nextAdv.summary}`,
      };
    }
    if (ev.nextBoss) {
      return {
        kind: 'boss' as const,
        bossId: ev.nextBoss.id,
        monster: ev.nextBoss.monster,
        shield: ev.nextBoss.shield,
        summary: ev.nextBoss.summary,
        prompt: ev.nextBoss.weakSpotPrompt,
      };
    }
    return {
      kind: 'complete' as const,
      title: ev.tier.label,
      summary: 'Harbor Voyage, Adventures, and Boss Audits complete.',
    };
  }

  function validateClientParam(args: Record<string, unknown>): string | null {
    const raw = args.client;
    if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) return null;
    if (typeof raw !== 'string' || lookupClientId(raw) === null) {
      return `Unsupported client "${String(raw)}". Supported client IDs: ${DESKTOP_CLIENTS.map((c) => c.id).join(', ')}`;
    }
    return null;
  }

  async function handleMcp(
    rpc: unknown,
    headerVersion: string,
    hasSupportedHeader: boolean,
    request?: Request,
  ): Promise<Response> {
    const id = isPlainObject(rpc) ? (rpc.id ?? null) : null;
    const defaultHeaders = { 'mcp-protocol-version': headerVersion };

    if (!isPlainObject(rpc) || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
      return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid JSON-RPC request' } }, 400, defaultHeaders);
    }
    if (rpc.method === 'initialize') {
      const params = isPlainObject(rpc.params) ? rpc.params : {};
      const reqVersion = params.protocolVersion;
      const negotiated = negotiateProtocolVersion(
        typeof reqVersion === 'string' ? reqVersion : hasSupportedHeader ? headerVersion : DEFAULT_PROTOCOL_VERSION,
      );
      const clientInfo = isPlainObject(params.clientInfo) ? params.clientInfo : {};
      const mcpSessionId = encodeMcpSessionId({
        initializedAtIso: new Date().toISOString(),
        protocolVersion: negotiated,
        clientName: sanitizePairingText(clientInfo.name, 64),
        clientVersion: sanitizePairingText(clientInfo.version, 64),
      });
      return jsonResponse(
        {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: negotiated,
            serverInfo: { name: 'webseidon-mcp', version: '2.0.0' },
            capabilities: { tools: {} },
          },
        },
        200,
        { 'mcp-protocol-version': negotiated, 'mcp-session-id': mcpSessionId },
      );
    }
    const rawSessionId = request?.headers.get('mcp-session-id') ?? null;
    const decodedSession = decodeMcpSessionId(rawSessionId);
    const effectiveProtocolVersion = hasSupportedHeader
      ? headerVersion
      : (decodedSession?.protocolVersion ?? headerVersion);
    const mcpHeaders: Record<string, string> = decodedSession && rawSessionId
      ? { 'mcp-protocol-version': effectiveProtocolVersion, 'mcp-session-id': rawSessionId.trim() }
      : { 'mcp-protocol-version': effectiveProtocolVersion };
    if (rpc.method === 'ping') {
      return jsonResponse({ jsonrpc: '2.0', id, result: {} }, 200, mcpHeaders);
    }
    if (rpc.method === 'notifications/initialized') {
      return withSecurityHeaders(new Response(null, { status: 202, headers: mcpHeaders }));
    }
    if (rpc.method === 'tools/list') {
      return jsonResponse({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } }, 200, mcpHeaders);
    }
    if (rpc.method === 'tools/call') {
      if (!isPlainObject(rpc.params) || typeof rpc.params.name !== 'string') {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params object' } }, 400, mcpHeaders);
      }
      const rawArgs = rpc.params.arguments === undefined ? {} : rpc.params.arguments;
      if (!isPlainObject(rawArgs)) {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Tool arguments must be an object' } }, 400, mcpHeaders);
      }
      const name = rpc.params.name;
      const clientErr =
        name === 'ingest_boss_telemetry'
          ? isPlainObject(rawArgs.harborState)
            ? validateClientParam(rawArgs.harborState)
            : null
          : validateClientParam(rawArgs);
      if (clientErr) {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: clientErr } }, 400, mcpHeaders);
      }
      const identityErr = STATE_TOOLS.has(name)
        ? siteIdentityError(name === 'ingest_boss_telemetry' ? (isPlainObject(rawArgs.harborState) ? rawArgs.harborState : {}) : rawArgs)
        : null;
      if (identityErr) {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: identityErr } }, 400, mcpHeaders);
      }
      const sanitizedArgs: Record<string, unknown> = { ...rawArgs };
      delete sanitizedArgs.verifiedEvidence;
      delete sanitizedArgs.pqEdge;
      const stateArgs = withSiteDefaults(sanitizedArgs);
      let payload: unknown;
      let isError = false;
      if (name === 'audit_harbor') {
        payload = evaluateHarbor(stateArgs);
      } else if (name === 'audit_pq_edge') {
        const pqProbe = await probePqTokenSigning();
        const origin = request ? new URL(request.url).origin : '';
        const edgeStateArgs =
          stateArgs.workersUrl === undefined && origin ? { ...stateArgs, workersUrl: origin } : stateArgs;
        const evidence = {
          source: 'independent-probe' as const,
          origin,
          measuredAtIso: new Date().toISOString(),
          pqEdge: {
            tlsKeyExchangeGroup: readRuntimePqTlsGroup(request),
            strictTransportSecurity: SECURITY_HEADERS['strict-transport-security'],
            contentSecurityPolicy: SECURITY_HEADERS['content-security-policy'],
            ...pqProbe,
          },
        };
        const verified = verifyMeasuredEvidence(harbor.normalizeState(edgeStateArgs), [evidence]);
        const ev = evaluateHarbor(edgeStateArgs, verified);
        payload = {
          pqEdgeAudit: verified.pqEdgeAudit,
          evidenceAudit: verified.evidenceAudit,
          verifiedShields: ev.verifiedShields,
          hullShields: ev.hullShields,
          bosses: ev.bosses,
        };
      } else if (name === 'get_voyage_status') {
        const ev = evaluateHarbor(stateArgs);
        payload = {
          voyagePct: ev.voyagePct,
          verifiedVoyagePct: ev.verifiedVoyagePct,
          verifiedNodes: ev.verifiedNodes,
          claimedNodes: ev.claimedNodes,
          nodes: VOYAGE_NODES,
          completedNodes: ev.verifiedNodes,
          expressMode: ev.state.expressMode,
        };
      } else if (name === 'suggest_next_node') {
        const ev = evaluateHarbor(stateArgs);
        const nextAdv = ev.adventures.find((a) => !a.completed) ?? null;
        payload = {
          recommendation: buildRecommendation(ev),
          nextNode: ev.nextNode,
          nextAdventure: nextAdv,
          nextBoss: ev.nextBoss,
          tier: ev.tier,
        };
      } else if (name === 'list_adventures') {
        const ev = evaluateHarbor(stateArgs);
        payload = { completedAdventures: ev.completedAdventures, totalAdventures: ev.totalAdventures, adventureXp: ev.adventureXp, adventures: ev.adventures };
      } else if (name === 'export_blueprint') {
        payload = { snapshot: exportHarborSnapshot(stateArgs), mcp: evaluateHarbor(stateArgs).mcp };
      } else if (name === 'get_preview_url') {
        try {
          payload = buildWorkersPreviewUrl(rawArgs);
        } catch (err) {
          isError = true;
          payload = { error: err instanceof Error ? err.message : 'Invalid preview request' };
        }
      } else if (name === PAIRING_TOOL_NAME) {
        if (isDisallowedProbeUserAgent(request?.headers.get('user-agent'))) {
          return jsonResponse(
            {
              jsonrpc: '2.0',
              id,
              error: {
                code: -32602,
                message: 'Raw curl or HTTP probe user agents cannot satisfy a desktop bootstrap handshake.',
              },
            },
            400,
            mcpHeaders,
          );
        }
        const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId.trim() : '';
        const nonce = typeof rawArgs.nonce === 'string' ? rawArgs.nonce.trim() : '';
        const rawClient = typeof rawArgs.client === 'string' ? rawArgs.client.trim() : '';
        const resolvedClient = lookupClientId(rawClient);
        const clientVersion = sanitizeReportedMetadata(rawArgs.clientVersion, 64);
        const clientOs = sanitizeReportedMetadata(rawArgs.clientOs, 64);
        if (!PAIRING_SESSION_ID_RE.test(sessionId)) {
          return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid pairing sessionId format (expected wspair_<hex>).' } }, 400, mcpHeaders);
        }
        if (!PAIRING_NONCE_RE.test(nonce)) {
          return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid pairing nonce format (expected hex).' } }, 400, mcpHeaders);
        }
        if (!resolvedClient) {
          return jsonResponse(
            { jsonrpc: '2.0', id, error: { code: -32602, message: `Unsupported client "${rawClient}". Provide a supported desktop client ID.` } },
            400,
            mcpHeaders,
          );
        }
        if (!clientVersion || !clientOs) {
          return jsonResponse(
            { jsonrpc: '2.0', id, error: { code: -32602, message: 'clientVersion and clientOs are required non-empty observed values.' } },
            400,
            mcpHeaders,
          );
        }
        if (decodedSession && isDisallowedProbeClientName(decodedSession.clientName)) {
          return jsonResponse(
            { jsonrpc: '2.0', id, error: { code: -32602, message: 'MCP initialize clientInfo identified a disallowed probe client.' } },
            400,
            mcpHeaders,
          );
        }
        const reqNormalized = request
          ? normalizeBootstrapMcpEndpoint(new URL(request.url).origin + '/mcp', { allowLoopbackHttp: true })
          : null;
        if (!reqNormalized) {
          return jsonResponse(
            { jsonrpc: '2.0', id, error: { code: -32602, message: 'Bootstrap handshake requires HTTPS /mcp (or loopback HTTP in local tests).' } },
            400,
            mcpHeaders,
          );
        }
        if (rawArgs.expectedEndpoint !== undefined) {
          const expectedNormalized = normalizeBootstrapMcpEndpoint(rawArgs.expectedEndpoint, { allowLoopbackHttp: true });
          if (!expectedNormalized || expectedNormalized.endpoint !== reqNormalized.endpoint) {
            return jsonResponse(
              { jsonrpc: '2.0', id, error: { code: -32602, message: 'expectedEndpoint does not match this /mcp endpoint.' } },
              400,
              mcpHeaders,
            );
          }
        }
        try {
          payload = await buildBootstrapHandshakeReceipt({
            bootstrapMode: typeof defaults.workersUrl !== 'string',
            transportSecurity: reqNormalized.transportSecurity,
            sessionId,
            nonce,
            endpoint: reqNormalized.endpoint,
            mcpProtocolVersion: effectiveProtocolVersion,
            mcpSessionId: decodedSession && rawSessionId ? rawSessionId.trim() : null,
            initializeObserved: decodedSession !== null,
            receivedAtIso: new Date().toISOString(),
            clientId: resolvedClient,
            clientVersion,
            clientOs,
            initializeClientName: decodedSession?.clientName ?? null,
            initializeClientVersion: decodedSession?.clientVersion ?? null,
          });
        } catch (err) {
          return jsonResponse(
            { jsonrpc: '2.0', id, error: { code: -32602, message: err instanceof Error ? err.message : 'Invalid handshake request' } },
            400,
            mcpHeaders,
          );
        }
      } else if (name === 'ingest_boss_telemetry') {
        try {
          const ingested = ingestBossTelemetryPayload(rawArgs);
          const rawHarbor = isPlainObject(rawArgs.harborState) ? { ...rawArgs.harborState } : {};
          delete rawHarbor.verifiedEvidence;
          delete rawHarbor.pqEdge;
          const baseState = withSiteDefaults(rawHarbor);
          const ev = evaluateHarbor({ ...baseState, telemetry: ingested.normalized });
          payload = {
            source: ingested.source,
            verified: false,
            advisoryMatches: ev.advisoryTelemetryMatches,
            warnings: ingested.warnings,
            telemetry: ingested.normalized,
            evaluation: ev,
          };
        } catch (err) {
          return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: err instanceof Error ? err.message : 'Invalid telemetry' } }, 400, mcpHeaders);
        }
      } else {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } }, 404, mcpHeaders);
      }
      return jsonResponse(
        {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(payload) }],
            ...(isError ? { isError: true } : {}),
          },
        },
        200,
        mcpHeaders,
      );
    }
    return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${rpc.method}` } }, 404, mcpHeaders);
  }

  return {
    async fetch(
      request: Request,
      env: { ASSETS?: { fetch: (req: Request) => Promise<Response> }; OPENAI_APPS_CHALLENGE?: string } = {},
    ): Promise<Response> {
      const response = await handleFetch(request, env);
      return withSecurityHeaders(response, request);
    },
  };

  async function handleFetch(
    request: Request,
    env: { ASSETS?: { fetch: (req: Request) => Promise<Response> }; OPENAI_APPS_CHALLENGE?: string } = {},
  ): Promise<Response> {
      const url = new URL(request.url);
      if (url.pathname === '/.well-known/openai-apps-challenge' && request.method === 'GET') {
        const challenge = typeof env.OPENAI_APPS_CHALLENGE === 'string' ? env.OPENAI_APPS_CHALLENGE.trim() : '';
        if (challenge !== '') {
          return withSecurityHeaders(
            new Response(challenge, {
              status: 200,
              headers: { 'content-type': 'text/plain; charset=utf-8' },
            }),
            request,
          );
        }
      }
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse({
          ok: true,
          character: 'Webseidon',
          version: '2.0.0',
          voyageNodes: VOYAGE_NODES.length,
          adventures: harbor.ADVENTURES.length,
          bossAudits: BOSS_AUDITS.length,
          clients: harbor.DESKTOP_CLIENTS.length,
        });
      }
      if (url.pathname === '/api/blueprint' && request.method === 'POST') {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ error: 'Invalid JSON body' }, 400);
        }
        if (!isPlainObject(body)) {
          return jsonResponse({ error: 'JSON body must be an object' }, 400);
        }
        const identityErr = siteIdentityError(body);
        if (identityErr) {
          return jsonResponse({ error: identityErr }, 400);
        }
        const safeBody = { ...body };
        delete safeBody.verifiedEvidence;
        delete safeBody.pqEdge;
        return jsonResponse(evaluateHarbor(withSiteDefaults(safeBody)));
      }
      if (url.pathname === '/api/mcp' && request.method === 'GET') {
        return jsonResponse({
          protocol: 'mcp-streamable-http',
          endpoint: '/mcp',
          server: 'webseidon-mcp',
          registryName: 'io.github.Colorado-Startups/webseidon',
          tools: MCP_TOOLS.map((t) => t.name),
        });
      }
      if (url.pathname === '/llms.txt' && request.method === 'GET') {
        return textResponse(buildLlmsTxt(harbor, url.origin, false));
      }
      if (url.pathname === '/llms-full.txt' && request.method === 'GET') {
        return textResponse(buildLlmsTxt(harbor, url.origin, true));
      }
      if (url.pathname === '/mcp') {
        const rawHeaderVersion = request.headers.get('mcp-protocol-version');
        const hasExplicitHeader = rawHeaderVersion !== null && rawHeaderVersion.trim() !== '';
        const isSupportedHeader =
          hasExplicitHeader && (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(rawHeaderVersion.trim());
        const protocolVersion = isSupportedHeader ? rawHeaderVersion.trim() : HEADERLESS_FALLBACK_VERSION;
        const mcpHeaders = { 'mcp-protocol-version': protocolVersion };
        if (request.method === 'OPTIONS') {
          return withSecurityHeaders(new Response(null, { status: 204, headers: { allow: 'POST, OPTIONS', ...mcpHeaders } }), request);
        }
        if (request.method === 'POST') {
          let rpc: unknown;
          try {
            rpc = await request.json();
          } catch {
            return jsonResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400, mcpHeaders);
          }
          const isInit = isPlainObject(rpc) && rpc.method === 'initialize';
          if (hasExplicitHeader && !isSupportedHeader && !isInit) {
            return jsonResponse(
              { jsonrpc: '2.0', id: isPlainObject(rpc) ? (rpc.id ?? null) : null, error: { code: -32600, message: `Unsupported Mcp-Protocol-Version: ${rawHeaderVersion}` } },
              400,
              mcpHeaders,
            );
          }
          return await handleMcp(rpc, protocolVersion, isSupportedHeader, request);
        }
        return jsonResponse({ error: 'Method not allowed; use POST /mcp or GET /api/mcp' }, 405, { allow: 'POST, OPTIONS', ...mcpHeaders });
      }
      if (env.ASSETS?.fetch) {
        return withSecurityHeaders(await env.ASSETS.fetch(request), request);
      }
      return jsonResponse({ error: 'Not found' }, 404);
  }
}
