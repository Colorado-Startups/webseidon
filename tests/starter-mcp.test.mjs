import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import starterWorker from '../starter/src/worker.mjs';
import { ROOT } from './lib.mjs';

test('starter wrangler.jsonc scopes run_worker_first to /mcp and /api/* on $0 edge', () => {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'starter/wrangler.jsonc'), 'utf8'));
  assert.deepEqual(cfg.assets.run_worker_first, ['/mcp', '/api/*']);
  assert.equal(cfg.r2_buckets, undefined);
  assert.equal(cfg.d1_databases, undefined);
  assert.equal(cfg.account_id, undefined);
});

test('starter /mcp handles Streamable HTTP JSON-RPC initialize, tools/list, and tools/call', async () => {
  const initRes = await starterWorker.fetch(new Request('https://example.org/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
  }));
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.result.serverInfo.name, 'webseidon-mcp');
  assert.match(initRes.headers.get('content-security-policy'), /script-src 'self'/);

  const listRes = await starterWorker.fetch(new Request('https://example.org/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  }));
  const listJson = await listRes.json();
  const names = listJson.result.tools.map((t) => t.name);
  assert.deepEqual(names, ['audit_harbor', 'get_voyage_status', 'suggest_next_node', 'export_blueprint']);

  const callRes = await starterWorker.fetch(new Request('https://example.org/mcp', {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'audit_harbor', arguments: { clearedBosses: ['siren-secrets', 'hydra-bloat'] } },
    }),
  }));
  const callJson = await callRes.json();
  const payload = JSON.parse(callJson.result.content[0].text);
  assert.equal(payload.hullShields, 2);
  assert.equal(payload.xp, 440);
  assert.equal(payload.tier.label, 'Breakwater');

  const pingRes = await starterWorker.fetch(new Request('https://example.org/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'ping' }),
  }));
  assert.equal(pingRes.status, 200);
  assert.deepEqual(await pingRes.json(), { jsonrpc: '2.0', id: 4, result: {} });

  const sseGet = await starterWorker.fetch(new Request('https://example.org/mcp', { method: 'GET' }));
  assert.equal(sseGet.status, 405);
  assert.equal(sseGet.headers.get('allow'), 'POST, OPTIONS');

  const infoGet = await starterWorker.fetch(new Request('https://example.org/api/mcp', { method: 'GET' }));
  assert.equal(infoGet.status, 200);
  assert.equal((await infoGet.json()).endpoint, '/mcp');

  const bpTool = listJson.result.tools.find((t) => t.name === 'export_blueprint');
  assert.ok(bpTool.inputSchema.properties.completedNodes);
  assert.ok(bpTool.inputSchema.properties.clearedBosses);
  assert.ok(bpTool.inputSchema.properties.expressMode);

  const exportRes = await starterWorker.fetch(new Request('https://example.org/mcp', {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'export_blueprint',
        arguments: {
          client: 'opencode',
          expressMode: true,
          completedNodes: ['node-anchor', 'node-harbor', 'node-forge'],
          clearedBosses: ['siren-secrets', 'hydra-bloat'],
        },
      },
    }),
  }));
  const exportPayload = JSON.parse((await exportRes.json()).result.content[0].text);
  assert.equal(exportPayload.snapshot.voyagePct, 60);
  assert.equal(exportPayload.snapshot.expressMode, true);
  assert.equal(exportPayload.snapshot.clearedBosses.length, 2);
  assert.equal(exportPayload.mcp.config.mcp.webseidon.type, 'remote');
});
