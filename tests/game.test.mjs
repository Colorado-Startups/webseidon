import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';

import { parseGlbHeader } from '../game/public/app.js';
import { parseGlbScene } from '../game/public/glb-viewer.js';
import { buildSetupBundle } from '../game/public/studio-zip.js';
import gameWorker from '../game/src/worker.js';
import { ROOT } from './lib.mjs';

test('game wrangler config scopes run_worker_first and HTML/CSS satisfy Brand Light rules', () => {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'game/wrangler.jsonc'), 'utf8'));
  assert.equal(cfg.name, 'webseidon-game');
  assert.deepEqual(cfg.assets.run_worker_first, ['/mcp', '/api/*']);
  assert.equal(cfg.observability.traces.enabled, true);
  assert.equal(cfg.account_id, undefined);

  const html = readFileSync(join(ROOT, 'game/public/index.html'), 'utf8');
  assert.ok(html.includes('Pause motion'));
  assert.ok(html.includes('Express Mode'));
  assert.ok(html.includes('<code>webseidon.glb</code>'));
  assert.ok(html.includes('id="zipBtn"'));
  assert.ok(html.includes('id="adventureList"') && !html.includes('id="adventureList" hidden'));
  assert.ok(html.includes('id="bootstrapPairing"'));
  assert.doesNotMatch(html, /`/);

  const css = readFileSync(join(ROOT, 'game/public/styles.css'), 'utf8');
  assert.doesNotMatch(css, /#0d1330|#090e24|#0f172a|#000000/i);
  assert.ok(css.includes('#001970'));

  for (const legal of ['game/public/privacy/index.html', 'game/public/terms/index.html']) {
    const legalHtml = readFileSync(join(ROOT, legal), 'utf8');
    assert.ok(legalHtml.includes('href="../styles.css"'), `${legal} must link ../styles.css`);
    for (const m of legalHtml.matchAll(/(?:src|href)="(\.\.[^"#?]+)"/g)) {
      const resolved = resolve(ROOT, legal, '..', m[1]);
      assert.ok(existsSync(resolved), `${legal}: asset link ${m[1]} must exist on disk`);
    }
    assert.doesNotMatch(legalHtml, /<script|<style/i, `${legal} must satisfy strict CSP without inline script/style`);
  }

  const totalStartupGzip = ['game/public/app.js', 'game/public/quests.js', 'game/public/harbor-model.mjs']
    .reduce((sum, rel) => sum + gzipSync(readFileSync(join(ROOT, rel))).byteLength, 0);
  assert.ok(totalStartupGzip <= 16_384, `game/public startup JS gzip ${totalStartupGzip} exceeds 16,384 B budget`);

  const zipBytes = buildSetupBundle({ siteName: 'studio-site', workersUrl: 'https://webseidon-game.coloradostartups.workers.dev' });
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
});

test('game worker serves /api/health, /mcp, and strict CSP asset headers', async () => {
  const health = await gameWorker.fetch(new Request('https://example.org/api/health'));
  assert.equal(health.status, 200);
  const hJson = await health.json();
  assert.equal(hJson.character, 'Webseidon');
  assert.equal(hJson.voyageNodes, 5);
  assert.equal(hJson.adventures, 8);
  assert.equal(hJson.bossAudits, 5);
  assert.equal(hJson.clients, 22);

  const asset = await gameWorker.fetch(new Request('https://example.org/'), {
    ASSETS: { fetch: async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }) },
  });
  assert.equal(asset.headers.get('x-content-type-options'), 'nosniff');
  assert.match(asset.headers.get('content-security-policy'), /frame-ancestors 'none'/);

  const mcpGet = await gameWorker.fetch(new Request('https://example.org/mcp', { method: 'GET' }));
  assert.equal(mcpGet.status, 405);
  const mcpPing = await gameWorker.fetch(new Request('https://example.org/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
  }));
  assert.equal(mcpPing.status, 200);

  const curlHandshake = await gameWorker.fetch(new Request('https://webseidon-game.coloradostartups.workers.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'curl/8.7.1' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'verify_bootstrap_handshake',
        arguments: {
          sessionId: 'wspair_0123456789abcdef0123456789abcdef',
          nonce: 'fedcba9876543210fedcba9876543210',
          client: 'claude',
          clientVersion: '2.1.358',
          clientOs: 'darwin-arm64',
        },
      },
    }),
  }));
  assert.equal(curlHandshake.status, 400);

  const okHandshake = await gameWorker.fetch(new Request('https://webseidon-game.coloradostartups.workers.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'verify_bootstrap_handshake',
        arguments: {
          sessionId: 'wspair_0123456789abcdef0123456789abcdef',
          nonce: 'fedcba9876543210fedcba9876543210',
          client: 'claude',
          clientVersion: '2.1.358',
          clientOs: 'darwin-arm64',
        },
      },
    }),
  }));
  assert.equal(okHandshake.status, 200);
  const receipt = JSON.parse((await okHandshake.json()).result.content[0].text);
  assert.equal(receipt.bootstrapMode, true);
  assert.equal(receipt.identityAssurance, 'self-reported-unattested');
  assert.equal(receipt.cryptographicClientIdentity, false);
});

test('upgraded webseidon.glb parses cleanly with AI provenance metadata and under-1.5MB budget', () => {
  const raw = readFileSync(join(ROOT, 'game/public/assets/webseidon.glb'));
  assert.ok(raw.byteLength < 1_500_000, `webseidon.glb too large: ${raw.byteLength} bytes`);
  const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const info = parseGlbHeader(buf);
  assert.equal(info.tris, 15918);
  const scene = parseGlbScene(buf);
  assert.equal(scene.version, 2);
  assert.equal(scene.meshes, 1);
  assert.equal(scene.baseColorMime, 'image/jpeg');
  const jsonLen = new DataView(buf).getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  assert.equal(gltf.asset.extras.aiGenerated, true);
  assert.match(gltf.asset.copyright, /Colorado Startups/);
});
