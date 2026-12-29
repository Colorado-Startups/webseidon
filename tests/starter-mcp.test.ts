import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DESKTOP_CLIENTS } from '../packages/core/clients.ts';
import { DEFAULT_PROTOCOL_VERSION, HEADERLESS_FALLBACK_VERSION } from '../packages/mcp-worker/handler.ts';
import { buildDirectoryPackage, buildOpenAiPluginBundle } from '../tools/package-directories.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const starterWorker = (
  (await import(new URL('../starter/src/worker.mjs', import.meta.url).href)) as {
    default: { fetch: (req: Request, env?: { OPENAI_APPS_CHALLENGE?: string }) => Promise<Response> };
  }
).default;

test('starter wrangler.jsonc scopes run_worker_first to /mcp and /api/* and enables webcrypto_modern_algorithms', () => {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'starter/wrangler.jsonc'), 'utf8'));
  assert.deepEqual(cfg.assets.run_worker_first, ['/mcp', '/api/*']);
  assert.deepEqual(cfg.compatibility_flags, ['webcrypto_modern_algorithms']);
  assert.equal(cfg.r2_buckets, undefined);
  assert.equal(cfg.d1_databases, undefined);
  assert.equal(cfg.account_id, undefined);
  for (const rel of ['starter/public/_headers', 'starter/auth/public/_headers']) {
    const headers = readFileSync(join(ROOT, rel), 'utf8');
    assert.match(headers, /Strict-Transport-Security:\s*max-age=63072000;\s*includeSubDomains;\s*preload/i);
  }
});

test('starter /mcp handles Streamable HTTP v2 tools, annotations, /llms.txt, #4 telemetry, and #5 preview', async () => {
  const initRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '2025-06-18' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }),
    }),
  );
  assert.equal(initRes.status, 200);
  assert.equal(initRes.headers.get('mcp-protocol-version'), '2025-06-18');
  assert.match(initRes.headers.get('mcp-session-id') ?? '', /^wsmcp\.v1\.[A-Za-z0-9_-]+$/);
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, '2025-06-18');
  assert.equal(initJson.result.serverInfo.name, 'webseidon-mcp');
  assert.equal(initJson.result.serverInfo.version, '2.0.0');
  assert.match(initRes.headers.get('content-security-policy') ?? '', /script-src 'self'/);

  const headerlessInit = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'initialize', params: {} }),
    }),
  );
  assert.equal(headerlessInit.status, 200);
  assert.equal(headerlessInit.headers.get('mcp-protocol-version'), DEFAULT_PROTOCOL_VERSION);
  assert.equal((await headerlessInit.json()).result.protocolVersion, DEFAULT_PROTOCOL_VERSION);

  const unsupportedHeaderInit = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '2026-07-28' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 101, method: 'initialize', params: {} }),
    }),
  );
  assert.equal(unsupportedHeaderInit.status, 200);
  assert.equal(unsupportedHeaderInit.headers.get('mcp-protocol-version'), DEFAULT_PROTOCOL_VERSION);
  assert.equal((await unsupportedHeaderInit.json()).result.protocolVersion, DEFAULT_PROTOCOL_VERSION);

  const badVerRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '1999-01-01' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'tools/list' }),
    }),
  );
  assert.equal(badVerRes.status, 400);

  const infoRes = await starterWorker.fetch(new Request('https://example.org/api/mcp'));
  assert.equal(infoRes.status, 200);
  const infoJson = await infoRes.json();
  assert.equal(infoJson.registryName, 'io.github.Colorado-Startups/webseidon');

  const getMcpRes = await starterWorker.fetch(new Request('https://example.org/mcp'));
  assert.equal(getMcpRes.status, 405);
  assert.equal(getMcpRes.headers.get('allow'), 'POST, OPTIONS');

  const optRes = await starterWorker.fetch(new Request('https://example.org/mcp', { method: 'OPTIONS' }));
  assert.equal(optRes.status, 204);

  const pingRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 12, method: 'ping' }) }),
  );
  assert.equal(pingRes.status, 200);
  assert.equal(pingRes.headers.get('mcp-protocol-version'), '2025-03-26');
  assert.equal(HEADERLESS_FALLBACK_VERSION, '2025-03-26');
  assert.deepEqual((await pingRes.json()).result, {});

  const listRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    }),
  );
  assert.equal(listRes.headers.get('mcp-protocol-version'), '2025-03-26');
  const listJson = await listRes.json();
  const auditClientDesc = listJson.result.tools[0].inputSchema.properties.client.description as string;
  for (const c of DESKTOP_CLIENTS) {
    assert.ok(auditClientDesc.includes(c.id), `Expected advertised client ${c.id} in schema description`);
  }
  assert.doesNotMatch(auditClientDesc, /\b(ollama|windsurf)\b/);

  const badClientRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 120,
        method: 'tools/call',
        params: { name: 'audit_harbor', arguments: { client: 'ollama' } },
      }),
    }),
  );
  assert.equal(badClientRes.status, 400);
  assert.equal((await badClientRes.json()).error.code, -32602);
  const names = listJson.result.tools.map((t: { name: string }) => t.name);
  assert.deepEqual(names, [
    'audit_harbor',
    'get_voyage_status',
    'suggest_next_node',
    'list_adventures',
    'export_blueprint',
    'get_preview_url',
    'audit_pq_edge',
    'verify_bootstrap_handshake',
    'ingest_boss_telemetry',
  ]);
  for (const tool of listJson.result.tools) {
    assert.equal(typeof tool.title, 'string');
    assert.ok(tool.title.length > 0, `${tool.name} missing human-readable title`);
    assert.equal(tool.annotations.title, tool.title, `${tool.name} annotations.title must match tool.title`);
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.annotations.idempotentHint, true);
    assert.equal(tool.annotations.openWorldHint, false);
  }

  const noChallengeRes = await starterWorker.fetch(new Request('https://example.org/.well-known/openai-apps-challenge'));
  assert.equal(noChallengeRes.status, 404);
  const withChallengeRes = await starterWorker.fetch(
    new Request('https://example.org/.well-known/openai-apps-challenge'),
    { OPENAI_APPS_CHALLENGE: 'openai-challenge-sample-token' },
  );
  assert.equal(withChallengeRes.status, 200);
  assert.equal(withChallengeRes.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await withChallengeRes.text(), 'openai-challenge-sample-token');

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
  assert.match(
    callRes.headers.get('strict-transport-security') ?? '',
    /max-age=63072000;\s*includeSubDomains;\s*preload/i,
  );
  const payload = JSON.parse((await callRes.json()).result.content[0].text);
  assert.equal(payload.hullShields, 0);
  assert.equal(payload.verifiedShields, 0);
  assert.equal(payload.claimedShields, 2);
  assert.equal(payload.xp, 0);
  assert.equal(payload.tier.label, 'Tidepool');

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
  assert.equal(telePayload.verified, false);
  assert.equal(telePayload.telemetry.lighthouseScore, 98);
  assert.equal(telePayload.evaluation.hullShields, 0);
  assert.equal(telePayload.evaluation.verifiedShields, 0);
  assert.deepEqual(telePayload.advisoryMatches.sort(), ['leviathan-lag', 'phantom-fog']);
  assert.ok(telePayload.warnings.some((w: string) => /advisory only/i.test(w)));

  // audit_pq_edge ignores caller-supplied headers/pqEdge and requires runtime cf.tlsClientKeyExchangeGroup + matching origin.
  const spoofReq = new Request('https://my-site.workers.dev/mcp', {
    method: 'POST',
    headers: { 'x-pq-tls-status': 'pq:X25519MLKEM768' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 90,
      method: 'tools/call',
      params: {
        name: 'audit_pq_edge',
        arguments: {
          siteName: 'my-site',
          workersUrl: 'https://my-site.workers.dev',
          pqEdge: {
            tlsKeyExchangeGroup: 'X25519MLKEM768',
            strictTransportSecurity: 'max-age=63072000; includeSubDomains; preload',
            contentSecurityPolicy: "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
            pqTokenAlgorithm: 'ML-DSA-65',
            pqTokenVerified: true,
            webcryptoModernAlgorithms: true,
          },
          verifiedEvidence: [
            {
              source: 'independent-probe',
              origin: 'https://my-site.workers.dev',
              measuredAtIso: new Date().toISOString(),
              telemetry: { scopedWorker: true },
            },
          ],
        },
      },
    }),
  });
  const spoofRes = await starterWorker.fetch(spoofReq);
  assert.equal(spoofRes.headers.get('x-pq-tls-status'), 'unavailable:none');
  const spoofPayload = JSON.parse((await spoofRes.json()).result.content[0].text);
  assert.equal(spoofPayload.pqEdgeAudit.checks.pqTls, false);
  assert.equal(spoofPayload.verifiedShields, 0);
  assert.equal(spoofPayload.hullShields, 0);

  const pqReq = new Request('https://my-site.workers.dev/mcp', {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 91,
      method: 'tools/call',
      params: {
        name: 'audit_pq_edge',
        arguments: { siteName: 'my-site', workersUrl: 'https://my-site.workers.dev' },
      },
    }),
  });
  Object.defineProperty(pqReq, 'cf', { value: { tlsClientKeyExchangeGroup: 'X25519MLKEM768' } });
  const pqRes = await starterWorker.fetch(pqReq);
  assert.equal(pqRes.headers.get('x-pq-tls-status'), 'pq:X25519MLKEM768');
  const pqPayload = JSON.parse((await pqRes.json()).result.content[0].text);
  assert.equal(pqPayload.pqEdgeAudit.checks.pqTls, true);
  assert.equal(pqPayload.pqEdgeAudit.checks.hstsPreload, true);
  assert.equal(pqPayload.pqEdgeAudit.checks.strictCsp, true);
  assert.equal(pqPayload.verifiedShields, pqPayload.pqEdgeAudit.passed ? 1 : 0);

  const mismatchReq = new Request('https://other-host.workers.dev/mcp', {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 92,
      method: 'tools/call',
      params: {
        name: 'audit_pq_edge',
        arguments: { siteName: 'my-site', workersUrl: 'https://my-site.workers.dev' },
      },
    }),
  });
  Object.defineProperty(mismatchReq, 'cf', { value: { tlsClientKeyExchangeGroup: 'X25519MLKEM768' } });
  const mismatchPayload = JSON.parse((await (await starterWorker.fetch(mismatchReq)).json()).result.content[0].text);
  assert.equal(mismatchPayload.verifiedShields, 0);
  assert.equal(mismatchPayload.evidenceAudit.rejections[0].reason, 'origin_mismatch');

  // Unbound worker (like game/src/worker.js without siteDefaults) defaults audit_pq_edge workersUrl to request origin.
  const unboundWorker = (await import(new URL('../game/src/worker.js', import.meta.url).href)).default;
  const unboundReq = new Request('https://webseidon-game.coloradostartups.workers.dev/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 93, method: 'tools/call', params: { name: 'audit_pq_edge', arguments: {} } }),
  });
  Object.defineProperty(unboundReq, 'cf', { value: { tlsClientKeyExchangeGroup: 'X25519MLKEM768' } });
  const unboundPayload = JSON.parse((await (await unboundWorker.fetch(unboundReq)).json()).result.content[0].text);
  assert.equal(unboundPayload.evidenceAudit.rejectedCount, 0);
  assert.equal(unboundPayload.pqEdgeAudit.checks.pqTls, true);

  const pageWeightRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 13,
        method: 'tools/call',
        params: {
          name: 'ingest_boss_telemetry',
          arguments: {
            lighthouseResult: {
              categories: { performance: { score: 0.99 } },
              audits: { 'total-byte-weight': { numericValue: 250_000 } },
            },
          },
        },
      }),
    }),
  );
  const pwPayload = JSON.parse((await pageWeightRes.json()).result.content[0].text);
  assert.equal(pwPayload.telemetry.initialJsGzipBytes, undefined);

  const badTeleRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'ingest_boss_telemetry', arguments: 'not-an-object' } }),
    }),
  );
  assert.equal(badTeleRes.status, 400);

  const voyageRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'get_voyage_status', arguments: { completedNodes: ['node-ai'] } } }),
    }),
  );
  const voyagePayload = JSON.parse((await voyageRes.json()).result.content[0].text);
  assert.equal(voyagePayload.voyagePct, 0);
  assert.deepEqual(voyagePayload.verifiedNodes, []);
  assert.deepEqual(voyagePayload.claimedNodes, ['node-ai']);

  const verifiedVoyageRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 151,
        method: 'tools/call',
        params: {
          name: 'get_voyage_status',
          arguments: { nodeEvidence: { 'node-ai': { source: 'mcp-handshake', verifiedAtIso: '2026-12-29T03:00:00.000Z' } } },
        },
      }),
    }),
  );
  const verifiedVoyagePayload = JSON.parse((await verifiedVoyageRes.json()).result.content[0].text);
  assert.equal(verifiedVoyagePayload.voyagePct, 20);
  assert.deepEqual(verifiedVoyagePayload.verifiedNodes, ['node-ai']);

  const advRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'list_adventures', arguments: {} } }),
    }),
  );
  assert.equal(JSON.parse((await advRes.json()).result.content[0].text).totalAdventures, 8);

  const unverifiedSuggestRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 170,
        method: 'tools/call',
        params: {
          name: 'suggest_next_node',
          arguments: {
            completedNodes: ['node-ai', 'node-github', 'node-cloudflare', 'node-live', 'node-adventures'],
            completedAdventureSteps: ['struct-roles'],
          },
        },
      }),
    }),
  );
  const unverifiedSuggestPayload = JSON.parse((await unverifiedSuggestRes.json()).result.content[0].text);
  assert.equal(unverifiedSuggestPayload.recommendation.kind, 'voyage');
  assert.equal(unverifiedSuggestPayload.recommendation.nodeId, 'node-ai');

  const suggestRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 17,
        method: 'tools/call',
        params: {
          name: 'suggest_next_node',
          arguments: {
            nodeEvidence: {
              'node-ai': { source: 'mcp-handshake', verifiedAtIso: '2026-12-29T03:00:00.000Z' },
              'node-github': { source: 'github-oauth', verifiedAtIso: '2026-12-29T03:00:00.000Z' },
              'node-cloudflare': { source: 'cloudflare-oauth', verifiedAtIso: '2026-12-29T03:00:00.000Z' },
              'node-live': { source: 'live-publish', verifiedAtIso: '2026-12-29T03:00:00.000Z' },
              'node-adventures': { source: 'adventures-verified', verifiedAtIso: '2026-12-29T03:00:00.000Z' },
            },
            completedAdventureSteps: ['struct-roles'],
          },
        },
      }),
    }),
  );
  const suggestPayload = JSON.parse((await suggestRes.json()).result.content[0].text);
  assert.equal(suggestPayload.recommendation.kind, 'adventure-step');
  assert.equal(suggestPayload.recommendation.stepId, 'struct-nav');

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
  assert.equal(exportPayload.snapshot.voyagePct, 0);
  assert.deepEqual(exportPayload.snapshot.completedNodes, []);
  assert.equal(exportPayload.snapshot.expressMode, true);
  assert.equal(exportPayload.mcp.config.mcp.webseidon.type, 'remote');

  const llms = await starterWorker.fetch(new Request('https://example.org/llms.txt'));
  assert.equal(llms.status, 200);
  assert.match(await llms.text(), /io\.github\.Colorado-Startups\/webseidon/);

  const llmsFull = await starterWorker.fetch(new Request('https://example.org/llms-full.txt'));
  assert.equal(llmsFull.status, 200);
  assert.match(await llmsFull.text(), /ingest_boss_telemetry/);
});

test('server.json and directory packager cover configured AI apps with valid annotations', () => {
  const server = JSON.parse(readFileSync(join(ROOT, 'server.json'), 'utf8'));
  assert.equal(server.name, 'io.github.Colorado-Startups/webseidon');
  assert.equal(server.websiteUrl, 'https://webseidon-game.coloradostartups.workers.dev');
  assert.ok(server.description.length <= 100);
  assert.equal(server.remotes[0].type, 'streamable-http');
  assert.equal(server.remotes[0].url, 'https://webseidon-game.coloradostartups.workers.dev/mcp');

  const pkg = buildDirectoryPackage();
  assert.equal(Object.keys(pkg.clientConfigs).length, DESKTOP_CLIENTS.length);
  assert.ok(Object.keys(pkg.clientConfigs).length >= 13);
  const m365 = JSON.parse(pkg.clientConfigs.m365.content);
  assert.equal(m365.version, 'v1.4');
  assert.equal(typeof m365.instructions, 'string');
  assert.ok(m365.instructions.length > 10);
  const m365PluginRaw = pkg.clientConfigs.m365.companionFiles?.['mcp-configs/m365/mcp-plugin.json'];
  assert.ok(m365PluginRaw);
  const m365Plugin = JSON.parse(m365PluginRaw);
  assert.equal(m365Plugin.schema_version, 'v2.4');
  assert.equal(m365Plugin.runtimes[0].type, 'RemoteMCPServer');
  assert.deepEqual(m365Plugin.runtimes[0].auth, { type: 'None' });
  for (const fn of m365Plugin.functions as Array<Record<string, unknown>>) {
    assert.equal(fn.parameters, undefined, `Copilot v2.4 function ${String(fn.name)} must omit object-valued parameters`);
  }
  assert.equal(pkg.claudeDirectorySubmission.toolTitlesVerified, true);
  assert.equal(pkg.claudeDirectorySubmission.toolHintsVerified, true);
  assert.equal(pkg.claudeDirectorySubmission.privacyPolicyUrl, 'https://webseidon-game.coloradostartups.workers.dev/privacy');
  assert.equal(pkg.openaiAppsManifest.privacyPolicyUrl, 'https://webseidon-game.coloradostartups.workers.dev/privacy');
  assert.equal(pkg.openaiAppsManifest.termsOfServiceUrl, 'https://webseidon-game.coloradostartups.workers.dev/terms');
  assert.equal((pkg.openaiAppsManifest.testCases as unknown[]).length, 3);

  const openaiZip = buildOpenAiPluginBundle();
  assert.equal(openaiZip.zipBytes[0], 0x50);
  assert.equal(openaiZip.zipBytes[1], 0x4b);
  const ext = (openaiZip.pluginJson.extensions as Record<string, Record<string, unknown>>)['com.openai'];
  const review = ext.review as { test_cases: { positive: unknown[]; negative: unknown[] } };
  assert.equal(review.test_cases.positive.length, 5);
  assert.equal(review.test_cases.negative.length, 3);
  const iface = ext.interface as Record<string, unknown>;
  assert.equal(iface.category, 'Developer Tools');
  assert.equal(iface.brandColor, '#001970');
  assert.equal(iface.logo, './assets/webseidon-icon.png');
  assert.equal(iface.displayName, 'Webseidon');
  assert.equal(openaiZip.pluginJson.name, 'webseidon');
  assert.equal(iface.privacyPolicyURL, 'https://webseidon-game.coloradostartups.workers.dev/privacy/');
  assert.equal(iface.termsOfServiceURL, 'https://webseidon-game.coloradostartups.workers.dev/terms/');
  const mcpServer = (openaiZip.mcpJson.mcpServers as Record<string, Record<string, unknown>>).webseidon;
  const mcpAuth = (mcpServer.extensions as Record<string, Record<string, unknown>>)['com.openai'].auth as Record<string, unknown>;
  assert.equal(mcpAuth.type, 'none');
  const zipText = new TextDecoder('latin1').decode(openaiZip.zipBytes);
  for (const requiredEntry of ['plugin.json', 'mcp.json', 'assets/webseidon-icon.png', 'LICENSE', 'NOTICE', 'skills/webseidon/SKILL.md']) {
    assert.ok(zipText.includes(requiredEntry), `missing ${requiredEntry} in OpenAI plugin ZIP`);
  }
});

test('get_preview_url preserves worker identity, normalizes digit branches, and rejects missing account', async () => {
  const fromUrlRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 18,
        method: 'tools/call',
        params: {
          name: 'get_preview_url',
          arguments: { workersUrl: 'https://webseidon-game.coloradostartups.workers.dev', prNumber: 22 },
        },
      }),
    }),
  );
  assert.equal(
    JSON.parse((await fromUrlRes.json()).result.content[0].text).previewUrl,
    'https://pr-22-webseidon-game.coloradostartups.workers.dev/',
  );

  const digitBranchRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 19,
        method: 'tools/call',
        params: {
          name: 'get_preview_url',
          arguments: { workersUrl: 'https://my-site.co-acct.workers.dev', branch: '123-fix' },
        },
      }),
    }),
  );
  const digitPayload = JSON.parse((await digitBranchRes.json()).result.content[0].text);
  assert.equal(digitPayload.previewAlias, 'b-123-fix');
  assert.equal(digitPayload.previewUrl, 'https://b-123-fix-my-site.co-acct.workers.dev/');
  assert.equal(digitPayload.workersCommand, 'npx wrangler versions upload --preview-alias b-123-fix');

  const missingAcctRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 20,
        method: 'tools/call',
        params: { name: 'get_preview_url', arguments: { siteName: 'only-site' } },
      }),
    }),
  );
  const missingResult = (await missingAcctRes.json()).result;
  assert.equal(missingResult.isError, true);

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
  const host = new URL(payload.previewUrl).hostname;
  const label = host.split('.')[0];
  assert.ok(label.length <= 63);
  assert.ok(!label.endsWith('-'));
  assert.ok(label.endsWith('-colorado-startups-flagship-portal-site'));
  assert.ok(payload.workersCommand.endsWith(`--preview-alias ${payload.previewAlias}`));

  const longPrWorkerRes = await starterWorker.fetch(
    new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 21,
        method: 'tools/call',
        params: {
          name: 'get_preview_url',
          arguments: {
            workersUrl: 'https://colorado-startups-customer-onboarding-web-portal-production.co-acct.workers.dev',
            prNumber: 22,
          },
        },
      }),
    }),
  );
  assert.equal((await longPrWorkerRes.json()).result.isError, true);
});
