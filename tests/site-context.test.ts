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

test('normalizeState defaults omitted completedNodes to empty list', () => {
  assert.deepEqual(harbor.normalizeState({ completedNodes: [] }).completedNodes, []);
  assert.equal(harbor.evaluateHarbor({ completedNodes: [] }).voyagePct, 0);
  assert.deepEqual(harbor.normalizeState({}).completedNodes, []);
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
    assert.deepEqual(override.snapshot.completedNodes, []);
    assert.equal(override.snapshot.voyagePct, 0);

    const verifiedOverride = await exportBlueprint(worker, 'https://preview.example.net', {
      siteName: 'other-site',
      workersUrl: 'https://other.example.org',
      nodeEvidence: { 'node-ai': { source: 'mcp-handshake', verifiedAtIso: '2026-12-29T03:00:00.000Z' } },
    });
    assert.deepEqual(verifiedOverride.snapshot.completedNodes, ['node-ai']);
    assert.equal(verifiedOverride.snapshot.voyagePct, 20);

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

  const nameOnly = await a.fetch(new Request('https://x.example.net/api/blueprint', { method: 'POST', body: JSON.stringify({ completedNodes: ['node-ai', 'node-github'], siteName: 'gamma-site' }) }));
  assert.equal(nameOnly.status, 400);
  assert.match((await nameOnly.json()).error, /explicit HTTPS root origin/);

  const mutated = await blueprint(a, 'https://x.example.net', { completedNodes: ['node-ai', 'node-github'], siteName: 'gamma-site', workersUrl: 'https://gamma.example.org' });
  assert.deepEqual(mutated.state.completedNodes, ['node-ai', 'node-github']);
  assert.equal(mutated.state.siteName, 'gamma-site');
  assert.equal(mutated.state.workersUrl, 'https://gamma.example.org');

  const evA = await blueprint(a, 'https://x.example.net', {});
  const evB = await blueprint(b, 'https://x.example.net', {});
  const evPlain = await blueprint(plain, 'https://x.example.net', {});
  assert.equal(evA.state.workersUrl, 'https://alpha.example.org');
  assert.deepEqual(evA.state.completedNodes, []);
  assert.equal(evB.state.workersUrl, 'https://beta.example.org');
  assert.deepEqual(evB.state.completedNodes, []);
  assert.equal(evPlain.state.siteName, harbor.DEFAULT_HARBOR_STATE.siteName);
  assert.deepEqual(evPlain.state.completedNodes, []);

  const explicitB = await blueprint(b, 'https://x.example.net', { completedNodes: ['node-github'] });
  assert.deepEqual(explicitB.state.completedNodes, ['node-github']);
  assert.deepEqual((await blueprint(b, 'https://x.example.net', {})).state.completedNodes, []);
});

const SYNTHETIC_PRIVATE_SNAPSHOT = Object.freeze({
  schemaVersion: 2,
  siteName: 'fixture-site',
  workersUrl: 'https://fixture.example.org',
  siteClass: 'docs',
  githubMode: 'organization',
  githubOwner: 'synthetic-owner-zz9',
  cloudflareMode: 'business',
  client: 'cursor',
  expressMode: true,
  completedNodes: ['node-ai', 'node-github', 'node-cloudflare', 'node-live', 'node-adventures'],
  clearedBosses: ['siren-secrets', 'hydra-bloat'],
  completedAdventureSteps: ['struct-roles'],
  telemetry: { lighthouseScore: 99, cls: 0.01, hasLlmsTxt: true, hasServerJson: true, scopedWorker: true, measuredAtIso: '2001-02-03T04:05:06Z' },
  weeklyStreak: 417,
  graceWeeksUsed: 1,
  lastShippedIso: '2001-02-03T04:05:06Z',
});
const PRIVATE_MARKERS = ['synthetic-owner-zz9', '2001-02-03', '"weeklyStreak":417', '"githubMode":"organization"', '"cloudflareMode":"business"', '"completedAdventureSteps":["struct-roles"]', '"clearedBosses":["siren-secrets"'];

function assertNoPrivateDisclosure(label: string, payload: unknown) {
  const toolText = (payload as { result?: { content?: { text?: string }[] } }).result?.content?.[0]?.text;
  assert.ok(toolText !== undefined || !(payload as { result?: unknown }).result, `${label} returned no tool text`);
  const text = toolText ?? JSON.stringify(payload);
  for (const marker of PRIVATE_MARKERS) assert.ok(!text.includes(marker), `${label} disclosed ${marker}`);
}

test('a full private snapshot passed to createMcpWorker only projects public site identity', async () => {
  const worker = createMcpWorker(harbor, SYNTHETIC_PRIVATE_SNAPSHOT);
  const origin = 'https://anon.example.net';

  const ev = await blueprint(worker, origin, {});
  assertNoPrivateDisclosure('/api/blueprint', ev);
  assert.equal(ev.state.siteName, 'fixture-site');
  assert.equal(ev.state.workersUrl, 'https://fixture.example.org');
  assert.equal(ev.state.siteClass, 'docs');
  assert.deepEqual(ev.state.completedNodes, []);
  assert.equal(ev.voyagePct, 0);
  assert.deepEqual(ev.state.clearedBosses, []);
  assert.deepEqual(ev.state.completedAdventureSteps, []);
  assert.deepEqual(ev.state.telemetry, {});
  assert.equal(ev.state.githubOwner, '');
  assert.equal(ev.state.expressMode, false);
  assert.equal(ev.state.weeklyStreak, harbor.DEFAULT_HARBOR_STATE.weeklyStreak);
  assert.equal(ev.state.graceWeeksUsed, 0);
  assert.equal(ev.state.lastShippedIso, null);
  assert.equal(ev.hullShields, 0);

  for (const tool of ['audit_harbor', 'get_voyage_status', 'suggest_next_node', 'list_adventures', 'export_blueprint']) {
    for (const args of [undefined, {}]) {
      const res = await callTool(worker, origin, tool, args);
      assert.equal(res.status, 200, tool);
      assertNoPrivateDisclosure(tool, await res.json());
    }
  }
  const telemetryRes = await callTool(worker, origin, 'ingest_boss_telemetry', { lighthouseScore: 50 });
  assert.equal(telemetryRes.status, 200);
  assertNoPrivateDisclosure('ingest_boss_telemetry', await telemetryRes.json());

  const exported = await exportBlueprint(worker, origin);
  assert.equal(exported.snapshot.siteName, 'fixture-site');
  assert.equal(exported.snapshot.workersUrl, 'https://fixture.example.org');
  assert.equal(exported.snapshot.voyagePct, 0);

  const whatIf = await exportBlueprint(worker, origin, { githubOwner: 'whatif-owner', completedNodes: ['node-ai', 'node-github'], weeklyStreak: 3 });
  assert.equal(whatIf.snapshot.githubOwner, 'whatif-owner');
  assert.deepEqual(whatIf.snapshot.completedNodes, []);
  assert.equal(whatIf.snapshot.voyagePct, 0);
  assert.equal(whatIf.snapshot.weeklyStreak, 3);
  const whatIfVerified = await exportBlueprint(worker, origin, {
    githubOwner: 'whatif-owner',
    nodeEvidence: {
      'node-ai': { source: 'mcp-handshake', verifiedAtIso: '2026-12-29T03:00:00.000Z' },
      'node-github': { source: 'github-oauth', verifiedAtIso: '2026-12-29T03:00:00.000Z' },
    },
    weeklyStreak: 3,
  });
  assert.deepEqual(whatIfVerified.snapshot.completedNodes, ['node-ai', 'node-github']);
  assert.equal(whatIfVerified.snapshot.voyagePct, 40);
  const after = await exportBlueprint(worker, origin);
  assert.equal(after.snapshot.githubOwner, '');
  assert.deepEqual(after.snapshot.completedNodes, []);
  assert.equal(after.snapshot.weeklyStreak, harbor.DEFAULT_HARBOR_STATE.weeklyStreak);
});

test('standalone starter ships a zero-progress template snapshot matching the canonical export', () => {
  const shipped = JSON.parse(readFileSync(new URL('../starter/.webseidon/harbor.json', import.meta.url), 'utf8'));
  const expected = harbor.exportHarborSnapshot({ siteName: 'my-webseidon-site', workersUrl: 'https://example.org', completedNodes: [] });
  assert.deepEqual(shipped, expected);
});

const STATE_TOOLS = ['audit_harbor', 'get_voyage_status', 'suggest_next_node', 'list_adventures', 'export_blueprint'] as const;

async function expectIdentityRejected(worker: Fetcher, origin: string, state: Record<string, unknown>, secret: string) {
  const bp = await worker.fetch(new Request(`${origin}/api/blueprint`, { method: 'POST', body: JSON.stringify(state) }));
  assert.equal(bp.status, 400, `/api/blueprint ${JSON.stringify(state)}`);
  const bpText = await bp.text();
  assert.match(bpText, /explicit HTTPS root origin/);
  if (secret) assert.ok(!bpText.includes(secret), '/api/blueprint echoed the rejected value');
  const calls = [
    ...STATE_TOOLS.map((tool) => [tool, state] as const),
    ['ingest_boss_telemetry', { lighthouseScore: 90, harborState: state }] as const,
  ];
  for (const [tool, args] of calls) {
    const res = await callTool(worker, origin, tool, args);
    assert.equal(res.status, 400, `${tool} ${JSON.stringify(state)}`);
    const text = await res.text();
    const json = JSON.parse(text);
    assert.equal(json.error.code, -32602, tool);
    assert.match(json.error.message, /explicit HTTPS root origin/);
    if (secret) assert.ok(!text.includes(secret), `${tool} echoed the rejected value`);
  }
}

const LEXICAL_NON_ROOT_URLS = [
  'https://beta.example.org/zz9-guide/..',
  'https://beta.example.org/.',
  'https://beta.example.org/..',
  'https://beta.example.org/%2e%2e',
  'https://beta.example.org/zz9-guide/%2e%2e',
  'https://beta.example.org/zz9-guide/%2E%2E/',
  'https:\\\\beta.example.org',
  'https://beta.example.org\\',
  'https://beta.example.org\\zz9-guide\\..',
  'https://@beta.example.org',
  'https://:@beta.example.org',
  'https://zz9-user@beta.example.org',
  'https://beta.example.org/?',
  'https://beta.example.org/#',
  'https://beta example.org',
  'https://beta.example.org /',
  ' https://beta.example.org',
  'https://beta.example.org/ ',
  'https://beta.example.org//',
];

test('bound site rejects ambiguous identity changes on every public state route without guessing hosts', async () => {
  const worker = createMcpWorker(harbor, { siteName: 'alpha-site', workersUrl: 'https://alpha.example.org', siteClass: 'docs' });
  const origin = 'https://anon.example.net';

  await expectIdentityRejected(worker, origin, { siteName: 'beta' }, '');
  for (const badUrl of [null, 42, '', 'not a url', 'http://beta.example.org', 'https://user:pw-zz9@beta.example.org', 'https://beta.example.org/path-zz9', 'https://beta.example.org/?q=zz9', 'https://beta.example.org/#frag-zz9', 'https://beta.example.org/?', 'https://beta.example.org/#', 'https://beta.example.org?', 'https://beta.example.org:8443/path-zz9', 'https://beta.example.org:444/?q=zz9', ...LEXICAL_NON_ROOT_URLS]) {
    const secret = typeof badUrl === 'string' && badUrl.includes('zz9') ? 'zz9' : '';
    await expectIdentityRejected(worker, origin, { siteName: 'beta', workersUrl: badUrl }, secret);
    await expectIdentityRejected(worker, origin, { workersUrl: badUrl }, secret);
  }

  for (const sameName of ['alpha-site', 'Alpha Site']) {
    const ev = await blueprint(worker, origin, { siteName: sameName });
    assert.equal(ev.state.siteName, 'alpha-site');
    assert.equal(ev.state.workersUrl, 'https://alpha.example.org');
    for (const tool of STATE_TOOLS) assert.equal((await callTool(worker, origin, tool, { siteName: sameName })).status, 200, tool);
    assert.equal((await callTool(worker, origin, 'ingest_boss_telemetry', { lighthouseScore: 90, harborState: { siteName: sameName } })).status, 200);
  }
  assert.equal((await blueprint(worker, origin, { workersUrl: 'https://alpha.example.org/' })).state.workersUrl, 'https://alpha.example.org');

  const explicit = await exportBlueprint(worker, origin, { siteName: 'beta', workersUrl: 'https://beta.example.org' });
  assert.equal(explicit.snapshot.siteName, 'beta');
  assert.equal(explicit.snapshot.workersUrl, 'https://beta.example.org');
  assert.match(JSON.stringify(explicit.mcp), /beta\.example\.org\/mcp/);
  const ingest = await callTool(worker, origin, 'ingest_boss_telemetry', { lighthouseScore: 90, harborState: { siteName: 'beta', workersUrl: 'https://beta.example.org' } });
  assert.equal(ingest.status, 200);
  assert.equal(JSON.parse((await ingest.json()).result.content[0].text).evaluation.state.workersUrl, 'https://beta.example.org');

  for (const spelling of ['HTTPS://BETA.EXAMPLE.ORG:443/', 'https://Beta.Example.Org:443', 'HTTPS://BETA.EXAMPLE.ORG', 'https://beta.example.org/']) {
    const bp = await blueprint(worker, origin, { siteName: 'beta', workersUrl: spelling });
    assert.equal(bp.state.workersUrl, 'https://beta.example.org');
    assert.match(JSON.stringify(bp.mcp), /https:\/\/beta\.example\.org\/mcp/);
    for (const tool of STATE_TOOLS) {
      const res = await callTool(worker, origin, tool, { siteName: 'beta', workersUrl: spelling });
      assert.equal(res.status, 200, `${tool} ${spelling}`);
    }
    const spelled = await exportBlueprint(worker, origin, { siteName: 'beta', workersUrl: spelling });
    assert.equal(spelled.snapshot.workersUrl, 'https://beta.example.org');
    const nested = await callTool(worker, origin, 'ingest_boss_telemetry', { lighthouseScore: 90, harborState: { siteName: 'beta', workersUrl: spelling } });
    assert.equal(nested.status, 200);
    assert.equal(JSON.parse((await nested.json()).result.content[0].text).evaluation.state.workersUrl, 'https://beta.example.org');
  }
  assert.equal((await blueprint(worker, origin, { workersUrl: 'HTTPS://ALPHA.EXAMPLE.ORG:443/' })).state.workersUrl, 'https://alpha.example.org');
  assert.equal((await blueprint(worker, origin, { siteName: 'beta', workersUrl: 'https://beta.example.org:8443/' })).state.workersUrl, 'https://beta.example.org:8443');

  const own = await blueprint(worker, origin, {});
  assert.equal(own.state.siteName, 'alpha-site');
  assert.equal(own.state.workersUrl, 'https://alpha.example.org');
  assert.equal(own.state.siteClass, 'docs');
  assert.deepEqual(own.state.completedNodes, []);
  assert.equal(own.voyagePct, 0);

  const preview = await callTool(worker, origin, 'get_preview_url', { siteName: 'beta', accountSubdomain: 'acct' });
  assert.equal(preview.status, 200);

  const legacy = createMcpWorker(harbor);
  const legacyEv = await blueprint(legacy, origin, { siteName: 'beta' });
  assert.equal(legacyEv.state.siteName, 'beta');
  assert.equal(legacyEv.state.workersUrl, 'https://beta.workers.dev');
  assert.deepEqual(legacyEv.state.completedNodes, []);
});
