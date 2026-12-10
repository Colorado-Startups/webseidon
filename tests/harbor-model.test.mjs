import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { test } from 'node:test';

import {
  BOSS_AUDITS,
  DEFAULT_HARBOR_STATE,
  HARBOR_DECK,
  HARBOR_TIERS,
  SITE_CLASSES,
  VOYAGE_NODES,
  buildMcpSnippet,
  evaluateHarbor,
  exportHarborSnapshot,
  parseHarborSnapshot,
  toggleBossAudit,
  toggleVoyageNode,
} from '../src/harbor-model.mjs';
import { ROOT } from './lib.mjs';

test('game/ and starter/ harbor-model and mcp-handler stay byte-identical to src/', () => {
  const canonicalModel = readFileSync(join(ROOT, 'src/harbor-model.mjs'), 'utf8');
  assert.equal(readFileSync(join(ROOT, 'game/public/harbor-model.mjs'), 'utf8'), canonicalModel);
  assert.equal(readFileSync(join(ROOT, 'starter/src/harbor-model.mjs'), 'utf8'), canonicalModel);

  const canonicalMcp = readFileSync(join(ROOT, 'src/mcp-handler.mjs'), 'utf8');
  assert.equal(readFileSync(join(ROOT, 'starter/src/mcp-handler.mjs'), 'utf8'), canonicalMcp);
  assert.equal(readFileSync(join(ROOT, 'game/public/mcp-handler.mjs'), 'utf8'), canonicalMcp);
});

test('evaluateHarbor tolerates malformed inputs and blocks insecure http workersUrl', () => {
  for (const bad of [null, undefined, 42, 'bad', [], { completedNodes: 42, clearedBosses: {} }]) {
    const res = evaluateHarbor(bad);
    assert.equal(res.voyagePct, 20);
    assert.equal(res.hullShields, 0);
  }
  const unsafe = evaluateHarbor({ siteName: 'demo', workersUrl: 'http://evil.example/steal' });
  assert.equal(unsafe.state.workersUrl, 'https://demo.workers.dev');
  const localOk = evaluateHarbor({ workersUrl: 'http://127.0.0.1:8787' });
  assert.equal(localOk.state.workersUrl, 'http://127.0.0.1:8787');
});

test('5-Node Voyage enforces 20% endowed floor and reaches 100% across all nodes', () => {
  assert.equal(SITE_CLASSES.length, 4);
  assert.equal(VOYAGE_NODES.length, 5);
  const start = evaluateHarbor();
  assert.equal(start.voyagePct, 20);
  assert.equal(start.xp, 0);
  assert.equal(start.hullShields, 0);
  assert.equal(start.tier.id, 'tidepool');
  assert.deepEqual(toggleVoyageNode(['node-anchor'], 'node-anchor'), ['node-anchor']);
  let nodes = start.state.completedNodes;
  for (const n of VOYAGE_NODES.slice(1)) {
    nodes = toggleVoyageNode(nodes, n.id);
  }
  const done = evaluateHarbor({ completedNodes: nodes, expressMode: true });
  assert.equal(done.voyagePct, 100);
  assert.equal(done.state.expressMode, true);
});

test('5 Sea-Monster Boss Audits unlock Hull Shields, 10 Deck cards, and Citadel of the Tides', () => {
  assert.equal(BOSS_AUDITS.length, 5);
  assert.equal(HARBOR_DECK.length, 10);
  assert.equal(HARBOR_TIERS.length, 6);

  let bosses = [];
  for (const b of BOSS_AUDITS) bosses = toggleBossAudit(bosses, b.id);
  const citadel = evaluateHarbor({ clearedBosses: bosses, weeklyStreak: 4 });
  assert.equal(citadel.hullShields, 5);
  assert.equal(citadel.xp, 2200);
  assert.equal(citadel.tier.label, 'Citadel of the Tides');
  assert.equal(citadel.deck.filter((c) => c.unlocked).length, 10);
  assert.equal(citadel.deck.every((c) => c.rank === 3), true);
  assert.equal(citadel.clocks[0].filled, 4);
});

test('harbor.json snapshot round-trips without losing state or leaking secrets', () => {
  const snap = exportHarborSnapshot({
    ...DEFAULT_HARBOR_STATE,
    siteName: 'Boulder Photonics!',
    completedNodes: ['node-anchor', 'node-harbor'],
    clearedBosses: ['siren-secrets'],
  });
  assert.equal(snap.siteName, 'boulder-photonics');
  assert.equal(snap.voyagePct, 40);
  const restored = parseHarborSnapshot(JSON.stringify(snap));
  assert.equal(restored.xp, 180);
  assert.equal(restored.tier.id, 'cove');
  assert.throws(() => parseHarborSnapshot('{"schemaVersion": 99}'), /Invalid \.webseidon\/harbor\.json/);
  assert.throws(() => parseHarborSnapshot('[1,2,3]'), /Invalid \.webseidon\/harbor\.json/);
});

test('buildMcpSnippet targets Streamable HTTP /mcp with client-specific shape and evaluates < 5 ms', () => {
  const vscode = buildMcpSnippet('https://demo.workers.dev/', 'vscode');
  assert.equal(vscode.config.servers.webseidon.type, 'http');
  assert.equal(vscode.config.servers.webseidon.url, 'https://demo.workers.dev/mcp');

  const claude = buildMcpSnippet('https://demo.workers.dev', 'claude');
  assert.equal(claude.config.mcpServers.webseidon.url, 'https://demo.workers.dev/mcp');

  const cursor = buildMcpSnippet('https://demo.workers.dev', 'cursor');
  assert.equal(cursor.config.mcpServers.webseidon.url, 'https://demo.workers.dev/mcp');

  const opencode = buildMcpSnippet('https://demo.workers.dev', 'opencode');
  assert.equal(opencode.config.mcp.webseidon.type, 'remote');
  assert.equal(opencode.config.mcp.webseidon.url, 'https://demo.workers.dev/mcp');

  const zed = buildMcpSnippet('https://demo.workers.dev', 'zed');
  assert.equal(zed.config.context_servers.webseidon.url, 'https://demo.workers.dev/mcp');

  const goose = buildMcpSnippet('https://demo.workers.dev', 'goose');
  assert.equal(goose.format, 'yaml');
  assert.equal(goose.config.extensions.webseidon.type, 'streamable_http');
  assert.equal(goose.config.extensions.webseidon.uri, 'https://demo.workers.dev/mcp');
  assert.match(goose.configText, /type: streamable_http/);

  const antigravity = buildMcpSnippet('https://demo.workers.dev', 'antigravity');
  assert.equal(antigravity.config.mcpServers.webseidon.serverUrl, 'https://demo.workers.dev/mcp');

  const t0 = performance.now();
  for (let i = 0; i < 100; i++) evaluateHarbor({ clearedBosses: ['siren-secrets', 'hydra-bloat'] });
  const elapsedMs = (performance.now() - t0) / 100;
  assert.ok(elapsedMs < 5, `Expected < 5 ms per eval, got ${elapsedMs}`);
});
