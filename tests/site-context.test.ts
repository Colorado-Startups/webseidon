import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

import { runCli } from '../packages/cli/index.ts';
import * as harbor from '../packages/core/runtime-entry.ts';
import { createMcpWorker } from '../packages/mcp-worker/handler.ts';

type Fetcher = { fetch: (req: Request) => Promise<Response> };

async function blueprint(worker: Fetcher, origin: string, body: unknown) {
  const res = await worker.fetch(new Request(`${origin}/api/blueprint`, { method: 'POST', body: JSON.stringify(body) }));
  assert.equal(res.status, 200);
  return res.json();
}

async function callTool(worker: Fetcher, origin: string, name: string, args?: unknown) {
  const params = args === undefined ? { name } : { name, arguments: args };
  return worker.fetch(new Request(`${origin}/mcp`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }) }));
}

async function exportBlueprint(worker: Fetcher, origin: string, args?: unknown) {
  const res = await callTool(worker, origin, 'export_blueprint', args);
  assert.equal(res.status, 200);
  const json = await res.json();
  return JSON.parse(json.result.content[0].text);
}

test('normalizeState respects an explicit empty completedNodes list and keeps the omitted default', () => {
  assert.deepEqual(harbor.normalizeState({ completedNodes: [] }).completedNodes, []);
  assert.equal(harbor.evaluateHarbor({ completedNodes: [] }).voyagePct, 0);
  assert.deepEqual(harbor.normalizeState({}).completedNodes, ['node-ai']);
});

test('generated site Worker defaults /api/blueprint and export_blueprint to its own snapshot', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-site-context-'));
  try {
    const target = join(tmp, 'regional-site');
    const origin = 'https://regional.example.org';
    const result = runCli(['create', 'Regional Site', '--dir', target, '--url', origin, '--json']);
    assert.equal(result.code, 0, result.stderr);
    const snapshot = JSON.parse(readFileSync(join(target, '.webseidon/harbor.json'), 'utf8'));
    assert.deepEqual(snapshot.completedNodes, []);
    assert.equal(snapshot.voyagePct, 0);

    const worker = (await import(pathToFileURL(join(target, 'src/worker.mjs')).href)).default as Fetcher;
    const ev = await blueprint(worker, 'https://preview.example.net', {});
    assert.equal(ev.state.siteName, 'regional-site');
    assert.equal(ev.state.workersUrl, origin);
    assert.deepEqual(ev.state.completedNodes, []);
    assert.match(JSON.stringify(ev.mcp), /regional\.example\.org\/mcp/);
    assert.doesNotMatch(JSON.stringify(ev.mcp), /my-startup-site/);

    const exported = await exportBlueprint(worker, 'https://preview.example.net');
    assert.equal(exported.snapshot.siteName, 'regional-site');
    assert.equal(exported.snapshot.workersUrl, origin);
    assert.deepEqual(exported.snapshot.completedNodes, []);

    const override = await exportBlueprint(worker, 'https://preview.example.net', { siteName: 'other-site', workersUrl: 'https://other.example.org', completedNodes: ['node-ai'] });
    assert.equal(override.snapshot.siteName, 'other-site');
    assert.equal(override.snapshot.workersUrl, 'https://other.example.org');
    assert.deepEqual(override.snapshot.completedNodes, ['node-ai']);

    for (const bad of [null, [], 'str', 42]) {
      const res = await callTool(worker, 'https://preview.example.net', 'export_blueprint', bad);
      assert.equal(res.status, 400);
      assert.equal((await res.json()).error.code, -32602);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('createMcpWorker site defaults stay per instance and yield to explicit caller state', async () => {
  const a = createMcpWorker(harbor, { siteName: 'alpha-site', workersUrl: 'https://alpha.example.org', completedNodes: [] });
  const b = createMcpWorker(harbor, { siteName: 'beta-site', workersUrl: 'https://beta.example.org', completedNodes: ['node-github'] });
  const plain = createMcpWorker(harbor);

  const mutated = await blueprint(a, 'https://x.example.net', { completedNodes: ['node-ai', 'node-github'], siteName: 'gamma-site' });
  assert.deepEqual(mutated.state.completedNodes, ['node-ai', 'node-github']);
  assert.equal(mutated.state.siteName, 'gamma-site');
  assert.equal(mutated.state.workersUrl, 'https://alpha.example.org');

  const evA = await blueprint(a, 'https://x.example.net', {});
  const evB = await blueprint(b, 'https://x.example.net', {});
  const evPlain = await blueprint(plain, 'https://x.example.net', {});
  assert.equal(evA.state.workersUrl, 'https://alpha.example.org');
  assert.deepEqual(evA.state.completedNodes, []);
  assert.equal(evB.state.workersUrl, 'https://beta.example.org');
  assert.deepEqual(evB.state.completedNodes, ['node-github']);
  assert.equal(evPlain.state.siteName, harbor.DEFAULT_HARBOR_STATE.siteName);
});

test('standalone starter ships a zero-progress template snapshot matching the canonical export', () => {
  const shipped = JSON.parse(readFileSync(new URL('../starter/.webseidon/harbor.json', import.meta.url), 'utf8'));
  const expected = harbor.exportHarborSnapshot({ siteName: 'my-webseidon-site', workersUrl: 'https://example.org', completedNodes: [] });
  assert.deepEqual(shipped, expected);
});
