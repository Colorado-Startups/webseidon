import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  BOSS_AUDITS,
  DEFAULT_HARBOR_STATE,
  DESKTOP_CLIENTS,
  HARBOR_DECK,
  HARBOR_TIERS,
  PRC_DATA_SOVEREIGNTY_POLICY,
  SITE_CLASSES,
  VOYAGE_NODES,
  buildMcpSnippet,
  buildSetupBundle,
  evaluateHarbor,
  exportHarborSnapshot,
  lookupClientId,
  normalizeState,
  parseHarborSnapshot,
  resolveClientId,
  sanitizeWorkersUrl,
  toggleBossAudit,
  toggleVoyageNode,
} from '../packages/core/index.ts';
import { syncTargets } from '../packages/core/sync-targets.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

test('canonical packages eliminate src/ duplicates and sync targets cleanly', async () => {
  assert.equal(existsSync(join(ROOT, 'src/harbor-model.mjs')), false);
  assert.equal(existsSync(join(ROOT, 'src/mcp-handler.mjs')), false);
  const res = await syncTargets(true);
  assert.deepEqual(res.drifted, []);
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

test('AI-first 5-Node Voyage enforces 20% endowed floor and reaches 100% across all nodes', () => {
  assert.equal(SITE_CLASSES.length, 4);
  assert.equal(VOYAGE_NODES.length, 5);
  assert.equal(VOYAGE_NODES[0].id, 'node-ai');
  const start = evaluateHarbor();
  assert.equal(start.voyagePct, 20);
  assert.equal(start.xp, 0);
  assert.equal(start.hullShields, 0);
  assert.equal(start.tier.id, 'tidepool');
  assert.deepEqual(toggleVoyageNode(['node-ai'], 'node-ai'), ['node-ai']);
  let nodes: string[] = [...start.state.completedNodes];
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

  let bosses: string[] = [];
  for (const b of BOSS_AUDITS) bosses = toggleBossAudit(bosses, b.id);
  const citadel = evaluateHarbor({ clearedBosses: bosses, weeklyStreak: 4 });
  assert.equal(citadel.hullShields, 5);
  assert.equal(citadel.xp, 2200);
  assert.equal(citadel.tier.label, 'Citadel of the Tides');
  assert.equal(citadel.tier.visualUpgrade, 'citadel-fortress');
  assert.equal(citadel.deck.filter((c) => c.unlocked).length, 10);
  assert.equal(citadel.deck.every((c) => c.rank === 3), true);
  assert.equal(citadel.clocks[0].filled, 4);
  assert.ok(citadel.bosses.every((b) => b.hpRemaining === 0));
});

test('telemetry metrics auto-clear matching Boss HP shields, reject null/empty coercions, and round-trip harbor.json', () => {
  const nullCoerce = evaluateHarbor({
    telemetry: { initialJsGzipBytes: null as unknown as number, lighthouseScore: '' as unknown as number },
  });
  assert.equal(nullCoerce.hullShields, 0);
  assert.equal(nullCoerce.state.telemetry.initialJsGzipBytes, undefined);
  assert.equal(nullCoerce.state.telemetry.lighthouseScore, undefined);
  assert.equal(sanitizeWorkersUrl('bad-url', 'Bad Site!'), 'https://bad-site.workers.dev');
  assert.equal(sanitizeWorkersUrl('https://storefront.example.cn'), 'https://storefront.example.cn');
  assert.equal(normalizeState({ siteName: false as unknown as string }).siteName, 'my-startup-site');
  assert.equal(normalizeState({ siteName: 0 as unknown as string }).workersUrl, 'https://my-startup-site.workers.dev');
  const auto = evaluateHarbor({
    telemetry: {
      hasCspHeaders: true,
      initialJsGzipBytes: 11200,
      scopedWorker: true,
      lighthouseScore: 99,
      cls: 0.01,
      hasLlmsTxt: true,
      hasServerJson: true,
    },
  });
  assert.equal(auto.hullShields, 5);
  assert.equal(auto.tier.id, 'citadel');

  const exportedAuto = exportHarborSnapshot(auto.state);
  assert.deepEqual(exportedAuto.clearedBosses, []);
  assert.equal(exportedAuto.hullShields, 5);
  const reEvaluated = evaluateHarbor({ ...exportedAuto, telemetry: { initialJsGzipBytes: 18000 } });
  assert.equal(reEvaluated.hullShields, 0);

  const v1Text = JSON.stringify({
    schemaVersion: 1,
    siteName: 'Boulder Photonics!',
    completedNodes: ['node-anchor', 'node-harbor'],
    clearedBosses: ['siren-secrets'],
  });
  const restoredV1 = parseHarborSnapshot(v1Text);
  assert.equal(restoredV1.state.siteName, 'boulder-photonics');
  assert.deepEqual(restoredV1.state.completedNodes, ['node-ai', 'node-cloudflare']);
  assert.equal(restoredV1.xp, 180);

  const snap = exportHarborSnapshot({
    ...DEFAULT_HARBOR_STATE,
    siteName: 'Boulder Photonics!',
    githubMode: 'organization',
    githubOwner: 'Colorado-Startups',
    cloudflareMode: 'business',
    completedNodes: ['node-ai', 'node-github'],
    clearedBosses: ['siren-secrets'],
  });
  assert.equal(snap.schemaVersion, 2);
  assert.equal(snap.githubMode, 'organization');
  assert.equal(snap.cloudflareMode, 'business');
  const restored = parseHarborSnapshot(JSON.stringify(snap));
  assert.equal(restored.xp, 180);
  assert.equal(restored.tier.id, 'cove');
  assert.throws(() => parseHarborSnapshot('{"schemaVersion": 99}'), /Invalid \.webseidon\/harbor\.json/);
  assert.throws(() => parseHarborSnapshot('[1,2,3]'), /Invalid \.webseidon\/harbor\.json/);
});

test('buildMcpSnippet supports all 13+ AI surfaces, ZIP bundle packages SKILL.md, and evaluates < 5 ms', () => {
  assert.equal(DESKTOP_CLIENTS.length, 13);
  assert.match(PRC_DATA_SOVEREIGNTY_POLICY, /PRC-hosted/);

  const chatgpt = buildMcpSnippet('https://demo.workers.dev/', 'chatgpt');
  assert.equal(chatgpt.format, 'toml');
  assert.match(chatgpt.configText, /https:\/\/demo\.workers\.dev\/mcp/);

  const vscode = buildMcpSnippet('https://demo.workers.dev/', 'vscode');
  assert.equal((vscode.config as { servers: { webseidon: { url: string } } }).servers.webseidon.url, 'https://demo.workers.dev/mcp');

  const claude = buildMcpSnippet('https://demo.workers.dev', 'claude');
  assert.equal((claude.config as { mcpServers: { webseidon: { url: string } } }).mcpServers.webseidon.url, 'https://demo.workers.dev/mcp');

  const grok = buildMcpSnippet('https://demo.workers.dev', 'grok');
  assert.equal(grok.configPath, '.cursor/mcp.json');
  assert.equal(buildMcpSnippet('https://demo.workers.dev', 'cursor').configPath, '.cursor/mcp.json');
  const grokBuild = buildMcpSnippet('https://demo.workers.dev', 'grok-build');
  assert.equal(grokBuild.format, 'toml');
  assert.equal(grokBuild.configPath, '.grok/config.toml');
  assert.match(grokBuild.configText, /\[mcp_servers\.webseidon\]/);
  assert.equal(resolveClientId('copilot'), 'vscode');
  assert.equal(lookupClientId('ollama'), null);
  assert.equal(lookupClientId('windsurf'), null);

  const devin = buildMcpSnippet('https://demo.workers.dev', 'devin');
  assert.equal(devin.configPath, '.devin/mcp_config.json');

  const opencode = buildMcpSnippet('https://demo.workers.dev', 'opencode');
  assert.equal((opencode.config as { mcp: { webseidon: { type: string } } }).mcp.webseidon.type, 'remote');

  const lmstudio = buildMcpSnippet('https://demo.workers.dev', 'lmstudio');
  assert.match(lmstudio.configText, /https:\/\/demo\.workers\.dev\/mcp/);

  const antigravity = buildMcpSnippet('https://demo.workers.dev', 'antigravity');
  assert.equal((antigravity.config as { mcpServers: { webseidon: { serverUrl: string } } }).mcpServers.webseidon.serverUrl, 'https://demo.workers.dev/mcp');

  const anythingllm = buildMcpSnippet('https://demo.workers.dev', 'anythingllm');
  assert.match(anythingllm.configText, /https:\/\/demo\.workers\.dev\/mcp/);

  const goose = buildMcpSnippet('https://demo.workers.dev', 'goose');
  assert.equal(goose.format, 'yaml');
  assert.match(goose.configText, /type: streamable_http/);

  const zed = buildMcpSnippet('https://demo.workers.dev', 'zed');
  assert.equal((zed.config as { context_servers: { webseidon: { url: string } } }).context_servers.webseidon.url, 'https://demo.workers.dev/mcp');

  const m365 = buildMcpSnippet('https://demo.workers.dev', 'm365');
  const m365Cfg = m365.config as {
    $schema?: string;
    version?: string;
    description?: string;
    instructions?: string;
    actions?: { id: string; file: string }[];
    capabilities?: unknown;
  };
  assert.match(m365Cfg.$schema ?? '', /declarative-agent\/v1\.4\/schema\.json$/);
  assert.equal(m365Cfg.version, 'v1.4');
  assert.ok(m365Cfg.description && m365Cfg.description.length > 10);
  assert.ok(m365Cfg.instructions && m365Cfg.instructions.length > 10);
  assert.equal(m365Cfg.actions?.[0]?.file, 'mcp-plugin.json');
  assert.equal(m365Cfg.capabilities, undefined);
  assert.equal(m365.endpoint, 'https://demo.workers.dev/mcp');

  const generic = buildMcpSnippet('https://demo.workers.dev', 'generic');
  assert.match(generic.configText, /https:\/\/demo\.workers\.dev\/mcp/);

  const fallbackZip = new TextDecoder().decode(
    buildSetupBundle({ siteName: 'Demo Launch!', workersUrl: 'https://demo-launch.co-acct.workers.dev/' }),
  );
  assert.ok(!fallbackZip.includes('\nundefined\n'));
  assert.ok(fallbackZip.includes('"schemaVersion": 2'));
  assert.ok(fallbackZip.includes('mcp-configs/m365/mcp-plugin.json'));

  const zipBytes = buildSetupBundle({
    siteName: 'Demo Launch!',
    workersUrl: 'https://demo-launch.co-acct.workers.dev/',
    harborSnapshot: exportHarborSnapshot({ siteName: 'Demo Launch!' }),
  });
  const dv = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  const ascii = new TextDecoder().decode(zipBytes);
  for (const client of DESKTOP_CLIENTS) {
    assert.ok(ascii.includes(client.mcpConfigPath), `Missing ZIP entry: ${client.mcpConfigPath}`);
  }
  assert.ok(ascii.includes('.agents/skills/webseidon-site/SKILL.md'));
  assert.ok(ascii.includes('.webseidon/harbor.json'));

  const t0 = performance.now();
  for (let i = 0; i < 100; i++) evaluateHarbor({ clearedBosses: ['siren-secrets', 'hydra-bloat'] });
  const elapsedMs = (performance.now() - t0) / 100;
  assert.ok(elapsedMs < 5, `Expected < 5 ms per eval, got ${elapsedMs}`);
});
