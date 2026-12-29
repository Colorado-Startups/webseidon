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
  SITE_CLASSES,
  VOYAGE_NODES,
  buildMcpSnippet,
  buildSetupBundle,
  evaluateHarbor,
  evaluateHarborWithEvidence,
  evaluatePqEdgeAudit,
  exportHarborSnapshot,
  isStrictCspHeader,
  isValidHstsPreload,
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
    assert.equal(res.voyagePct, 0);
    assert.equal(res.verifiedVoyagePct, 0);
    assert.deepEqual(res.state.completedNodes, []);
    assert.deepEqual(res.verifiedNodes, []);
    assert.equal(res.hullShields, 0);
  }
  const unsafe = evaluateHarbor({ siteName: 'demo', workersUrl: 'http://evil.example/steal' });
  assert.equal(unsafe.state.workersUrl, 'https://demo.workers.dev');
  const localOk = evaluateHarbor({ workersUrl: 'http://127.0.0.1:8787' });
  assert.equal(localOk.state.workersUrl, 'http://127.0.0.1:8787');
});

test('AI-first 5-Node Voyage starts at 0%, unlocks toggles cleanly, and verifies only scoped nodeEvidence (webseidon#68)', () => {
  assert.equal(SITE_CLASSES.length, 4);
  assert.equal(VOYAGE_NODES.length, 5);
  assert.equal(VOYAGE_NODES[0].id, 'node-ai');
  assert.doesNotMatch(VOYAGE_NODES[0].summary, /endowed/i);
  const start = evaluateHarbor();
  assert.equal(start.voyagePct, 0);
  assert.equal(start.verifiedVoyagePct, 0);
  assert.deepEqual(start.state.completedNodes, []);
  assert.deepEqual(start.verifiedNodes, []);
  assert.deepEqual(start.claimedNodes, []);
  assert.equal(start.xp, 0);
  assert.equal(start.hullShields, 0);
  assert.equal(start.tier.id, 'tidepool');

  // Toggle never locks or re-adds node-ai.
  assert.deepEqual(toggleVoyageNode([], 'node-github'), ['node-github']);
  assert.deepEqual(toggleVoyageNode(['node-ai'], 'node-ai'), []);
  assert.deepEqual(toggleVoyageNode(['node-ai', 'node-github'], 'node-github'), ['node-ai']);

  // Legacy false-100% snapshot keeps claims visible as unverified with 0% verified progress.
  const legacyAll = evaluateHarbor({
    completedNodes: ['node-ai', 'node-github', 'node-cloudflare', 'node-live', 'node-adventures'],
  });
  assert.equal(legacyAll.voyagePct, 0);
  assert.equal(legacyAll.verifiedVoyagePct, 0);
  assert.deepEqual(legacyAll.verifiedNodes, []);
  assert.deepEqual(legacyAll.claimedNodes, ['node-ai', 'node-github', 'node-cloudflare', 'node-live', 'node-adventures']);
  assert.deepEqual(legacyAll.legacyClaimedNodes, legacyAll.claimedNodes);
  assert.equal(legacyAll.nextNode?.id, 'node-ai');

  // Scoped nodeEvidence earns ONLY its own node; mismatched sources and invalid ISO dates are rejected.
  const iso = '2026-12-29T03:00:00.000Z';
  const liveOnly = evaluateHarbor({
    nodeEvidence: {
      'node-live': { source: 'live-publish', verifiedAtIso: iso, target: 'https://demo.workers.dev' },
    },
  });
  assert.deepEqual(liveOnly.verifiedNodes, ['node-live']);
  assert.equal(liveOnly.voyagePct, 20);
  assert.equal(liveOnly.verifiedVoyagePct, 20);

  const mismatched = evaluateHarbor({
    nodeEvidence: {
      'node-ai': { source: 'live-publish', verifiedAtIso: iso },
      'node-github': { source: 'cloudflare-oauth', verifiedAtIso: iso },
      'node-cloudflare': { source: 'cloudflare-oauth', verifiedAtIso: '2026-02-30T00:00:00Z' },
      'node-live': { source: 'live-publish', verifiedAtIso: 'not-a-date' },
    } as Record<string, { source: 'live-publish' | 'cloudflare-oauth'; verifiedAtIso: string }>,
  });
  assert.deepEqual(mismatched.verifiedNodes, []);
  assert.equal(mismatched.voyagePct, 0);

  // Offset rollover and out-of-range offsets must be rejected while valid offsets pass.
  for (const badOffset of [
    '2026-02-30T00:00:00+00:00',
    '2026-02-30T12:00:00-07:00',
    '2026-01-15T12:00:00+25:00',
  ]) {
    const res = evaluateHarbor({
      nodeEvidence: { 'node-live': { source: 'live-publish', verifiedAtIso: badOffset } },
    });
    assert.deepEqual(res.verifiedNodes, [], `expected rejection for ${badOffset}`);
  }
  const validOffset = evaluateHarbor({
    nodeEvidence: { 'node-live': { source: 'live-publish', verifiedAtIso: '2026-12-28T12:00:00-07:00' } },
  });
  assert.deepEqual(validOffset.verifiedNodes, ['node-live']);

  // Public export omits private nodeEvidence and only publishes verified nodes.
  const liveExport = exportHarborSnapshot({
    nodeEvidence: {
      'node-live': { source: 'live-publish', verifiedAtIso: iso, target: 'https://private-target.workers.dev' },
    },
    completedNodes: ['node-ai', 'node-github'],
  });
  assert.deepEqual(liveExport.completedNodes, ['node-live']);
  assert.equal(liveExport.voyagePct, 20);
  assert.equal('nodeEvidence' in liveExport, false);

  const verifiedAll = evaluateHarbor(
    {
      nodeEvidence: {
        'node-ai': { source: 'mcp-handshake', verifiedAtIso: iso },
        'node-github': { source: 'github-oauth', verifiedAtIso: iso },
        'node-cloudflare': { source: 'cloudflare-oauth', verifiedAtIso: iso },
        'node-live': { source: 'live-publish', verifiedAtIso: iso },
      },
      expressMode: true,
    },
    { verifiedNodeIds: ['node-adventures'] },
  );
  assert.equal(verifiedAll.voyagePct, 100);
  assert.equal(verifiedAll.verifiedNodes.length, 5);
  assert.equal(verifiedAll.state.expressMode, true);
});

test('5 Sea-Monster Boss Audits unlock Hull Shields ONLY with independent measured evidence (webseidon#69)', () => {
  assert.equal(BOSS_AUDITS.length, 5);
  assert.equal(HARBOR_DECK.length, 10);
  assert.equal(HARBOR_TIERS.length, 6);

  // Manual toggles may inform UI checklist state, NEVER award verified shields.
  let bosses: string[] = [];
  for (const b of BOSS_AUDITS) bosses = toggleBossAudit(bosses, b.id);
  const manualOnly = evaluateHarbor({ clearedBosses: bosses, weeklyStreak: 4 });
  assert.equal(manualOnly.hullShields, 0);
  assert.equal(manualOnly.verifiedShields, 0);
  assert.equal(manualOnly.claimedShields, 5);
  assert.equal(manualOnly.xp, 0);
  assert.equal(manualOnly.tier.id, 'tidepool');
  assert.ok(manualOnly.bosses.every((b) => !b.verified && b.claimed && b.hpRemaining === b.hpMax));

  const nowMs = Date.parse('2026-12-28T18:00:00.000Z');
  const digest = 'a'.repeat(64);
  const citadel = evaluateHarborWithEvidence(
    { siteName: 'my-startup-site', workersUrl: 'https://my-startup-site.workers.dev', weeklyStreak: 4 },
    {
      nowMs,
      expectedArtifactTarget: 'my-startup-site',
      expectedArtifactDigest: digest,
      verifiedEvidence: [
        {
          source: 'independent-probe',
          origin: 'https://my-startup-site.workers.dev',
          measuredAtIso: '2026-12-28T17:55:00.000Z',
          artifactTarget: 'my-startup-site',
          artifactDigest: digest,
          pqEdge: {
            tlsKeyExchangeGroup: 'X25519MLKEM768',
            strictTransportSecurity: 'max-age=63072000; includeSubDomains; preload',
            contentSecurityPolicy:
              "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
            pqTokenAlgorithm: 'ML-DSA-65',
            pqTokenVerified: true,
            webcryptoModernAlgorithms: true,
          },
          telemetry: {
            initialJsGzipBytes: 12000,
            scopedWorker: true,
            lighthouseScore: 99,
            cls: 0.01,
            hasLlmsTxt: true,
            hasServerJson: true,
          },
        },
      ],
    },
  );
  assert.equal(citadel.hullShields, 5);
  assert.equal(citadel.verifiedShields, 5);
  assert.equal(citadel.xp, 2200);
  assert.equal(citadel.tier.label, 'Citadel of the Tides');
  assert.equal(citadel.tier.visualUpgrade, 'citadel-fortress');
  assert.equal(citadel.deck.filter((c) => c.unlocked).length, 10);
  assert.equal(citadel.deck.every((c) => c.rank === 3), true);
  assert.equal(citadel.clocks[0].filled, 4);
  assert.ok(citadel.bosses.every((b) => b.hpRemaining === 0 && b.verified));
});

test('caller-supplied telemetry cannot award verified shields and invalid evidence is rejected (webseidon#69)', () => {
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

  // Favorable caller telemetry is advisory only and must NOT auto-award shields.
  const spoofed = evaluateHarbor({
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
  assert.equal(spoofed.hullShields, 0);
  assert.equal(spoofed.verifiedShields, 0);
  assert.equal(spoofed.xp, 0);
  assert.equal(spoofed.tier.id, 'tidepool');
  assert.equal(spoofed.advisoryTelemetryMatches.length, 5);
  assert.ok(spoofed.bosses.every((b) => !b.cleared && !b.verified && !b.telemetryAutoCleared));

  const nowMs = Date.parse('2026-12-28T18:00:00.000Z');
  const validDigest = 'b'.repeat(64);
  const baseState = { workersUrl: 'https://site-a.workers.dev' };
  const badEvidence = evaluateHarborWithEvidence(baseState, {
    nowMs,
    expectedArtifactTarget: 'site-a',
    expectedArtifactDigest: validDigest,
    verifiedEvidence: [
      {
        source: 'independent-probe',
        origin: 'https://wrong-origin.workers.dev',
        measuredAtIso: '2026-12-28T17:59:00.000Z',
        artifactTarget: 'site-a',
        artifactDigest: validDigest,
        telemetry: { scopedWorker: true },
      },
      {
        source: 'independent-probe',
        origin: 'https://site-a.workers.dev',
        measuredAtIso: '2026-12-26T00:00:00.000Z',
        artifactTarget: 'site-a',
        artifactDigest: validDigest,
        telemetry: { scopedWorker: true },
      },
      {
        source: 'independent-probe',
        origin: 'https://site-a.workers.dev',
        measuredAtIso: '2026-12-28T19:00:00.000Z',
        artifactTarget: 'site-a',
        artifactDigest: validDigest,
        telemetry: { scopedWorker: true },
      },
      {
        source: 'independent-probe',
        origin: 'https://site-a.workers.dev',
        measuredAtIso: '2026-12-28T17:59:00.000Z',
        artifactTarget: 'site-a',
        artifactDigest: 'not-a-sha256',
        telemetry: { scopedWorker: true },
      },
      {
        source: 'independent-probe',
        origin: 'https://site-a.workers.dev',
        measuredAtIso: '2026-12-28T17:59:00.000Z',
        artifactTarget: 'site-b',
        artifactDigest: validDigest,
        telemetry: { scopedWorker: true },
      },
      {
        source: 'independent-probe',
        origin: 'https://site-a.workers.dev',
        measuredAtIso: '2026-12-28T17:59:00.000Z',
        artifactTarget: 'site-a',
        artifactDigest: 'c'.repeat(64),
        telemetry: { scopedWorker: true },
      },
    ],
  });
  assert.equal(badEvidence.verifiedShields, 0);
  const reasons = (badEvidence as { evidenceAudit: { rejections: { reason: string }[] } }).evidenceAudit.rejections.map(
    (r) => r.reason,
  );
  assert.deepEqual(reasons, [
    'origin_mismatch',
    'stale_timestamp',
    'future_timestamp',
    'invalid_artifact',
    'artifact_mismatch',
    'artifact_mismatch',
  ]);

  // PQ Edge Audit Gate checks all 4 controls strictly.
  assert.equal(isValidHstsPreload('max-age=63072000; includeSubDomains; preload'), true);
  assert.equal(isValidHstsPreload('max-age=300; includeSubDomains; preload'), false);
  assert.equal(isValidHstsPreload('max-age=63072000; preload'), false);
  assert.equal(isValidHstsPreload('max-age=63072000; includeSubDomains'), false);
  assert.equal(isValidHstsPreload('max-age=300; max-age=63072000; includeSubDomains; preload'), false);
  assert.equal(
    isStrictCspHeader("default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    true,
  );
  assert.equal(
    isStrictCspHeader("default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    false,
  );
  assert.equal(
    isStrictCspHeader("default-src 'self'; script-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    false,
  );
  assert.equal(
    isStrictCspHeader("default-src 'self'; script-src 'self' https://evil.example; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    false,
  );
  assert.equal(
    isStrictCspHeader("default-src 'self'; script-src; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    false,
  );
  assert.equal(
    isStrictCspHeader("default-src 'self'; script-src 'self'; script-src-elem https://evil.example; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    false,
  );
  assert.equal(
    isStrictCspHeader("default-src 'self'; script-src 'self'; script-src-attr 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"),
    false,
  );
  const pqFail = evaluatePqEdgeAudit(
    {
      tlsKeyExchangeGroup: 'X25519',
      strictTransportSecurity: 'max-age=63072000; includeSubDomains',
      contentSecurityPolicy: "default-src 'self'; script-src 'self' 'unsafe-inline'",
      pqTokenAlgorithm: 'ML-DSA-65',
      pqTokenVerified: true,
      webcryptoModernAlgorithms: false,
    },
    true,
  );
  assert.equal(pqFail.passed, false);
  assert.equal(pqFail.verified, false);
  assert.deepEqual(pqFail.failedChecks, ['pqTls', 'hstsPreload', 'strictCsp', 'pqTokenSigning']);

  const v1Text = JSON.stringify({
    schemaVersion: 1,
    siteName: 'Boulder Photonics!',
    completedNodes: ['node-anchor', 'node-harbor'],
    clearedBosses: ['siren-secrets'],
  });
  const restoredV1 = parseHarborSnapshot(v1Text);
  assert.equal(restoredV1.state.siteName, 'boulder-photonics');
  assert.deepEqual(restoredV1.state.completedNodes, ['node-ai', 'node-cloudflare']);
  assert.deepEqual(restoredV1.claimedNodes, ['node-ai', 'node-cloudflare']);
  assert.deepEqual(restoredV1.verifiedNodes, []);
  assert.equal(restoredV1.voyagePct, 0);
  assert.equal(restoredV1.claimedShields, 1);
  assert.equal(restoredV1.verifiedShields, 0);
  assert.equal(restoredV1.xp, 0);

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
  assert.equal(restored.claimedShields, 1);
  assert.equal(restored.verifiedShields, 0);
  assert.equal(restored.tier.id, 'tidepool');
  assert.throws(() => parseHarborSnapshot('{"schemaVersion": 99}'), /Invalid \.webseidon\/harbor\.json/);
  assert.throws(() => parseHarborSnapshot('[1,2,3]'), /Invalid \.webseidon\/harbor\.json/);
});

test('buildMcpSnippet supports connected AI apps, ZIP bundle packages SKILL.md, and evaluates < 5 ms', () => {
  assert.ok(DESKTOP_CLIENTS.length >= 1);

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

  const gemini = buildMcpSnippet('https://demo.workers.dev', 'gemini');
  assert.equal((gemini.config as { mcpServers: { webseidon: { httpUrl: string } } }).mcpServers.webseidon.httpUrl, 'https://demo.workers.dev/mcp');

  const vibe = buildMcpSnippet('https://demo.workers.dev', 'vibe');
  assert.equal(vibe.format, 'toml');
  assert.match(vibe.configText, /^\[\[mcp_servers\]\]/);
  assert.match(vibe.configText, /transport = "streamable-http"/);

  const cline = buildMcpSnippet('https://demo.workers.dev', 'cline');
  assert.equal((cline.config as { mcpServers: { webseidon: { type: string } } }).mcpServers.webseidon.type, 'streamableHttp');

  const kilo = buildMcpSnippet('https://demo.workers.dev', 'kilo');
  assert.equal('$schema' in kilo.config, false);

  assert.equal(buildMcpSnippet('https://demo.workers.dev', 'grok-cli').configPath, '.grok/config.toml');
  assert.equal(buildMcpSnippet('https://demo.workers.dev', 'grok-desktop').configPath, '.grok/config.toml');

  const anythingllm = buildMcpSnippet('https://demo.workers.dev', 'anythingllm');
  assert.equal(anythingllm.configPath, 'mcp-configs/anythingllm/anythingllm_mcp_servers.json');
  assert.equal((anythingllm.config as { mcpServers: { webseidon: { type: string } } }).mcpServers.webseidon.type, 'streamable');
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
