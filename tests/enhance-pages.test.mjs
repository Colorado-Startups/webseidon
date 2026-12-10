import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { enhancePages, injectHtml, readPublicSummary } from '../quality/enhance-pages.mjs';

test('injectHtml adds assets cleanly and stays idempotent across re-runs', () => {
  const html = '<html><head><title>Webseidon</title></head><body><main></main></body></html>';
  const once = injectHtml(html, { measured: 187, total: 257, master: 94 });
  assert.ok(once.includes('<!-- webseidon-fx -->'));
  assert.ok(once.includes('webseidon-fx.css'));
  assert.ok(once.includes('webseidon-fx.js'));
  assert.ok(once.includes('"master":94'));
  const twice = injectHtml(once, { measured: 187, total: 257, master: 94 });
  assert.equal(twice.match(/<!-- webseidon-fx -->/g)?.length, 1);
});

test('enhancePages copies Webseidon media, writes scripts, and upgrades every HTML page', () => {
  const dir = mkdtempSync(join(tmpdir(), 'webseidon-enhance-'));
  try {
    const dist = join(dir, 'dist');
    const assets = join(dir, 'docs');
    const runFile = join(dir, 'latest.json');
    mkdirSync(dist, { recursive: true });
    mkdirSync(assets, { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<html><head></head><body><main></main></body></html>');
    writeFileSync(join(dist, 'process.html'), '<html><head></head><body><main></main></body></html>');
    writeFileSync(join(assets, 'webseidon-hero.png'), 'png');
    writeFileSync(join(assets, 'webseidon-icon.png'), 'png');
    writeFileSync(join(assets, 'webseidon-hero-loop.mp4'), 'mp4');
    writeFileSync(runFile, JSON.stringify({
      score: 94.2,
      metrics: { a: { value: 1 }, b: { value: null }, c: { value: 100 } },
    }));

    assert.deepEqual(readPublicSummary(runFile), { measured: 2, total: 3, master: 94 });
    const res = enhancePages({ dist, assets, runFile });
    assert.equal(res.updated, 2);
    assert.ok(existsSync(join(dist, 'webseidon-fx.css')));
    assert.ok(existsSync(join(dist, 'webseidon-fx.js')));
    assert.ok(existsSync(join(dist, 'webseidon-hero.png')));
    assert.ok(existsSync(join(dist, 'webseidon-icon.png')));
    assert.ok(existsSync(join(dist, 'webseidon-hero-loop.mp4')));
    const out = readFileSync(join(dist, 'index.html'), 'utf8');
    assert.ok(out.includes('webseidon-icon.png'));
    assert.ok(out.includes('"measured":2'));
    const js = readFileSync(join(dist, 'webseidon-fx.js'), 'utf8');
    assert.ok(js.includes('Pause motion'));
    assert.ok(js.includes('aria-pressed'));
    assert.ok(js.includes('article.panel[data-step]'));
    assert.ok(js.includes('storedMotion !== "live"'));
    const css = readFileSync(join(dist, 'webseidon-fx.css'), 'utf8');
    assert.ok(css.includes('html[data-motion="paused"] *'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
