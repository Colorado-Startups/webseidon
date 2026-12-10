/**
 * Shared Cloudflare Worker handler for Streamable HTTP /mcp, /api/health, and /api/blueprint.
 * Rejects malformed or non-object JSON payloads cleanly with 400 / JSON-RPC -32602.
 */

const SECURITY_HEADERS = {
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

const HARBOR_STATE_PROPERTIES = {
  siteClass: { type: 'string', description: 'portfolio | startup | docs | waitlist' },
  siteName: { type: 'string' },
  workersUrl: { type: 'string' },
  client: { type: 'string', description: 'claude | vscode | cursor | goose | opencode | zed | antigravity' },
  expressMode: { type: 'boolean' },
  completedNodes: { type: 'array', items: { type: 'string' } },
  clearedBosses: { type: 'array', items: { type: 'string' } },
  weeklyStreak: { type: 'integer' },
  graceWeeksUsed: { type: 'integer' },
};

export const MCP_TOOLS = [
  {
    name: 'audit_harbor',
    description: 'Evaluate Webseidon 5 Hull Shields, Boss Audits, Tier, and Site Clocks from current Harbor state.',
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: 'get_voyage_status',
    description: 'Return 5-Node Setup Voyage progress (20% endowed base) and Express Mode status.',
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: 'suggest_next_node',
    description: 'Return the single highest-priority next Voyage node or Boss Audit.',
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
  {
    name: 'export_blueprint',
    description: 'Export .webseidon/harbor.json snapshot and desktop AI MCP client configuration.',
    inputSchema: { type: 'object', properties: HARBOR_STATE_PROPERTIES },
  },
];

export function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return withSecurityHeaders(new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
  }));
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

export function createMcpWorker(harbor) {
  const { BOSS_AUDITS, VOYAGE_NODES, evaluateHarbor, exportHarborSnapshot } = harbor;

  function handleMcp(rpc) {
    const id = isPlainObject(rpc) ? (rpc.id ?? null) : null;
    if (!isPlainObject(rpc) || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
      return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid JSON-RPC request' } }, 400);
    }
    if (rpc.method === 'initialize') {
      return jsonResponse({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          serverInfo: { name: 'webseidon-mcp', version: '1.0.0' },
          capabilities: { tools: {} },
        },
      });
    }
    if (rpc.method === 'ping') {
      return jsonResponse({ jsonrpc: '2.0', id, result: {} });
    }
    if (rpc.method === 'notifications/initialized') {
      return withSecurityHeaders(new Response(null, { status: 202 }));
    }
    if (rpc.method === 'tools/list') {
      return jsonResponse({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } });
    }
    if (rpc.method === 'tools/call') {
      if (!isPlainObject(rpc.params) || typeof rpc.params.name !== 'string') {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params object' } }, 400);
      }
      const rawArgs = rpc.params.arguments === undefined ? {} : rpc.params.arguments;
      if (!isPlainObject(rawArgs)) {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Tool arguments must be an object' } }, 400);
      }
      const name = rpc.params.name;
      let payload;
      if (name === 'audit_harbor') payload = evaluateHarbor(rawArgs);
      else if (name === 'get_voyage_status') {
        const ev = evaluateHarbor(rawArgs);
        payload = { voyagePct: ev.voyagePct, nodes: VOYAGE_NODES, completedNodes: ev.state.completedNodes, expressMode: ev.state.expressMode };
      } else if (name === 'suggest_next_node') {
        const ev = evaluateHarbor(rawArgs);
        payload = { nextNode: ev.nextNode, nextBoss: ev.nextBoss, tier: ev.tier };
      } else if (name === 'export_blueprint') {
        payload = { snapshot: exportHarborSnapshot(rawArgs), mcp: evaluateHarbor(rawArgs).mcp };
      } else {
        return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } }, 404);
      }
      return jsonResponse({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(payload) }] },
      });
    }
    return jsonResponse({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${rpc.method}` } }, 404);
  }

  return {
    async fetch(request, env = {}) {
      const url = new URL(request.url);
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse({
          ok: true,
          character: 'Webseidon',
          version: '1.0.0',
          voyageNodes: VOYAGE_NODES.length,
          bossAudits: BOSS_AUDITS.length,
        });
      }
      if (url.pathname === '/api/blueprint' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return jsonResponse({ error: 'Invalid JSON body' }, 400); }
        if (!isPlainObject(body)) {
          return jsonResponse({ error: 'JSON body must be an object' }, 400);
        }
        return jsonResponse(evaluateHarbor(body));
      }
      if (url.pathname === '/api/mcp' && request.method === 'GET') {
        return jsonResponse({
          protocol: 'mcp-streamable-http',
          endpoint: '/mcp',
          server: 'webseidon-mcp',
          tools: MCP_TOOLS.map((t) => t.name),
        });
      }
      if (url.pathname === '/mcp') {
        if (request.method === 'OPTIONS') {
          return withSecurityHeaders(new Response(null, { status: 204, headers: { allow: 'POST, OPTIONS' } }));
        }
        if (request.method === 'POST') {
          let rpc;
          try { rpc = await request.json(); } catch { return jsonResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
          return handleMcp(rpc);
        }
        return jsonResponse({ error: 'Method not allowed; use POST /mcp or GET /api/mcp' }, 405, { allow: 'POST, OPTIONS' });
      }
      if (env.ASSETS?.fetch) {
        return withSecurityHeaders(await env.ASSETS.fetch(request));
      }
      return jsonResponse({ error: 'Not found' }, 404);
    },
  };
}
