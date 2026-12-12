import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildDirectoryPackage } from '../tools/package-directories.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const starterWorker = (
  (await import(new URL('../starter/src/worker.mjs', import.meta.url).href)) as {
    default: { fetch: (req: Request) => Promise<Response> };
  }
).default;

test('starter wrangler.jsonc scopes run_worker_first to /mcp and /api/* on $0 edge', () => {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'starter/wrangler.jsonc'), 'utf8'));
  assert.deepEqual(cfg.assets.run_worker_first, ['/mcp', '/api/*']);
  assert.equal(cfg.r2_buckets, undefined);
  assert.equal(cfg.d1_databases, undefined);
  assert.equal(cfg.account_id, undefined);
});

test('starter /mcp handles Streamable HTTP v2 tools, annotations, /llms.txt, #4 telemetry, and #5 preview', async () => {
  const initRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '2025-06-18' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
    }),
  );
  assert.equal(initRes.status, 200);
  assert.equal(initRes.headers.get('mcp-protocol-version'), '2025-06-18');
  const initJson = await initRes.json();
  assert.equal(initJson.result.serverInfo.name, 'webseidon-mcp');
  assert.equal(initJson.result.serverInfo.version, '2.0.0');
  assert.match(initRes.headers.get('content-security-policy') ?? '', /script-src 'self'/);

  const listRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    }),
  );
  const listJson = await listRes.json();
  const names = listJson.result.tools.map((t: { name: string }) => t.name);
  assert.deepEqual(names, [
    'audit_harbor',
    'get_voyage_status',
    'suggest_next_node',
    'list_adventures',
    'export_blueprint',
    'get_preview_url',
    'ingest_boss_telemetry',
  ]);
  for (const tool of listJson.result.tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.annotations.idempotentHint, true);
  }

  const callRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'audit_harbor', arguments: { clearedBosses: ['siren-secrets', 'hydra-bloat'] } },
      }),
    }),
  );
  const payload = JSON.parse((await callRes.json()).result.content[0].text);
  assert.equal(payload.hullShields, 2);
  assert.equal(payload.xp, 440);
  assert.equal(payload.tier.label, 'Breakwater');

  const previewRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'get_preview_url',
          arguments: { siteName: 'my-site', workersUrl: 'https://my-site.co-acct.workers.dev', prNumber: 42 },
        },
      }),
    }),
  );
  const previewPayload = JSON.parse((await previewRes.json()).result.content[0].text);
  assert.equal(previewPayload.previewUrl, 'https://pr-42-my-site.co-acct.workers.dev/');
  assert.match(previewPayload.workersCommand, /wrangler versions upload --preview-alias pr-42/);

  const teleRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'ingest_boss_telemetry',
          arguments: {
            lighthouseResult: {
              categories: { performance: { score: 0.98 } },
              audits: { 'cumulative-layout-shift': { numericValue: 0.02 } },
            },
            hasLlmsTxt: true,
            hasServerJson: true,
          },
        },
      }),
    }),
  );
  const telePayload = JSON.parse((await teleRes.json()).result.content[0].text);
  assert.equal(telePayload.source, 'lighthouse-lhr');
  assert.equal(telePayload.telemetry.lighthouseScore, 98);
  assert.equal(telePayload.evaluation.hullShields, 2);

  const exportRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 6,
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
    }),
  );
  const exportPayload = JSON.parse((await exportRes.json()).result.content[0].text);
  assert.equal(exportPayload.snapshot.voyagePct, 60);
  assert.equal(exportPayload.snapshot.expressMode, true);
  assert.equal(exportPayload.mcp.config.mcp.webseidon.type, 'remote');

  const llms = await starterWorker.fetch(new Request('https://example.org/llms.txt'));
  assert.equal(llms.status, 200);
  assert.match(await llms.text(), /io\.github\.Colorado-Startups\/webseidon/);

  const llmsFull = await starterWorker.fetch(new Request('https://example.org/llms-full.txt'));
  assert.equal(llmsFull.status, 200);
  assert.match(await llmsFull.text(), /ingest_boss_telemetry/);
});

test('server.json and directory packager cover all 13+ AI surfaces with valid annotations', () => {
  const server = JSON.parse(readFileSync(join(ROOT, 'server.json'), 'utf8'));
  assert.equal(server.name, 'io.github.Colorado-Startups/webseidon');
  assert.ok(server.description.length <= 100);
  assert.equal(server.remotes[0].type, 'streamable-http');
  assert.equal(server.remotes[0].url, 'https://webseidon-game.coloradostartups.workers.dev/mcp');

  const pkg = buildDirectoryPackage();
  assert.equal(Object.keys(pkg.clientConfigs).length, 13);
  assert.equal(pkg.claudeDirectorySubmission.toolHintsVerified, true);
  assert.equal((pkg.openaiAppsManifest.testCases as unknown[]).length, 3);
});

test('get_preview_url caps DNS subdomain label at 63 chars without trailing hyphen', async () => {
  const longBranch = 'feat/' + 'very-long-branch-name-segment-'.repeat(3);
  const res = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: {
          name: 'get_preview_url',
          arguments: {
            siteName: 'colorado-startups-flagship-portal-site',
            workersUrl: 'https://colorado-startups-flagship-portal-site.co-acct.workers.dev',
            branch: longBranch,
          },
        },
      }),
    }),
  );
  const payload = JSON.parse((await res.json()).result.content[0].text);
  const label = new URL(payload.previewUrl).hostname.split('.')[0];
  assert.ok(label.length <= 63);
  assert.ok(!label.endsWith('-'));
});
