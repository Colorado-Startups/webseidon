import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { defaultFetchR2, imageKind, isDeploy, Refused, resolveOverlay } from './overlay.mjs';

function withRepo(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'site-overlay-'));
  try {
    mkdirSync(join(dir, 'data/fixtures/private/media'), { recursive: true });
    writeFileSync(join(dir, 'data/fixtures/private/records.yaml'), '- id: demo\n  name: Demo Sample\n');
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    writeFileSync(join(dir, 'data/fixtures/private/media/demo.png'), pngBytes);
    return fn(dir, pngBytes);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('imageKind validates WebP, PNG, and JPEG magic bytes', () => {
  assert.equal(imageKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'png');
  assert.equal(imageKind(Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'latin1')), 'webp');
  assert.equal(imageKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'jpg');
  assert.equal(imageKind(Buffer.from('not-an-image')), null);
});

test('resolveOverlay copies fixtures when SITE_OVERLAY_FIXTURES=1 outside deploy', () => {
  withRepo((root) => {
    const out = resolveOverlay({ root, env: { SITE_OVERLAY_FIXTURES: '1' } });
    assert.equal(out.source, 'fixtures');
    assert.equal(readFileSync(join(root, 'data/private/.overlay-source'), 'utf8'), 'fixtures\n');
    assert.ok(readFileSync(join(root, 'data/private/records.yaml'), 'utf8').includes('Demo Sample'));
    assert.ok(existsSync(join(root, 'site/src/assets/private/demo.png')));
  });
});

test('resolveOverlay fails closed on deploy when R2 fetch fails instead of falling back to fixtures', () => {
  withRepo((root) => {
    assert.equal(isDeploy({ WORKERS_CI: '1' }), true);
    assert.throws(
      () =>
        resolveOverlay({
          root,
          env: { WORKERS_CI: '1', SITE_OVERLAY_FIXTURES: '1' },
          fetchObject: () => {
            throw new Error('r2 unavailable');
          },
        }),
      /r2 unavailable/,
    );
  });
});

test('resolveOverlay loads valid R2 payload on deploy and rejects invalid image bytes', () => {
  withRepo((root, pngBytes) => {
    const good = JSON.stringify({
      data: '- id: real\n  name: Live Entry\n',
      media: { 'real.png': pngBytes.toString('base64') },
    });
    const out = resolveOverlay({
      root,
      env: { WORKERS_CI: '1' },
      fetchObject: () => good,
    });
    assert.equal(out.source, 'r2');
    assert.ok(existsSync(join(root, 'site/src/assets/private/real.png')));

    const badImg = JSON.stringify({
      data: '- id: real\n',
      media: { 'evil.png': Buffer.from('<svg></svg>').toString('base64') },
    });
    assert.throws(
      () => resolveOverlay({ root, env: { WORKERS_CI: '1' }, fetchObject: () => badImg }),
      Refused,
    );
  });
});

test('resolveOverlay rejects archive markers in foreign CI repos and symlinks', () => {
  withRepo((root) => {
    mkdirSync(join(root, '04_tools'), { recursive: true });
    writeFileSync(join(root, '04_tools/.private-overlay-required'), '{}');
    assert.throws(
      () =>
        resolveOverlay({
          root,
          env: {
            GITHUB_ACTIONS: 'true',
            GITHUB_REPOSITORY: 'owner/public-repo',
            SITE_OVERLAY_ARCHIVE_REPO: 'owner/private-repo',
          },
        }),
      Refused,
    );

    rmSync(join(root, '04_tools/.private-overlay-required'));
    const secret = join(root, 'secret.txt');
    writeFileSync(secret, 'sensitive');
    mkdirSync(join(root, 'data/private'), { recursive: true });
    symlinkSync(secret, join(root, 'data/private/records.yaml'));
    assert.throws(() => resolveOverlay({ root, env: { SITE_OVERLAY_FIXTURES: '1' } }), Refused);
  });
});

test('resolveOverlay preserves previous data on invalid media and rejects overlapping dirs', () => {
  withRepo((root, pngBytes) => {
    const good = JSON.stringify({
      data: '- id: live\n  name: Existing Good Entry\n',
      media: { 'keep.png': pngBytes.toString('base64') },
    });
    resolveOverlay({ root, env: { WORKERS_CI: '1' }, fetchObject: () => good });

    const rejected = JSON.stringify({
      data: '- id: overwritten\n',
      media: { 'broken.jpg': Buffer.from('not-jpeg').toString('base64') },
    });
    assert.throws(() => resolveOverlay({ root, env: { WORKERS_CI: '1' }, fetchObject: () => rejected }), Refused);
    assert.ok(readFileSync(join(root, 'data/private/records.yaml'), 'utf8').includes('Existing Good Entry'));
    assert.ok(existsSync(join(root, 'site/src/assets/private/keep.png')));

    assert.throws(
      () => resolveOverlay({ root, env: { SITE_OVERLAY_FIXTURES: '1', SITE_OVERLAY_MEDIA_DIR: 'data/private' } }),
      Refused,
    );

    const blocker = join(root, 'data/private/locked-marker');
    mkdirSync(join(blocker, 'nested'), { recursive: true });
    const overwrite = JSON.stringify({
      data: '- id: overwritten\n  name: Should Rollback\n',
      media: { 'new.png': pngBytes.toString('base64') },
    });
    assert.throws(
      () =>
        resolveOverlay({
          root,
          env: { WORKERS_CI: '1', SITE_OVERLAY_SOURCE_MARKER: 'data/private/locked-marker' },
          fetchObject: () => overwrite,
        }),
    );
    assert.ok(readFileSync(join(root, 'data/private/records.yaml'), 'utf8').includes('Existing Good Entry'));
    assert.ok(existsSync(join(root, 'site/src/assets/private/keep.png')));
    assert.ok(!existsSync(join(root, 'site/src/assets/private/new.png')));
  });
});

test('defaultFetchR2 streams objects > 1 MiB to file without stdout truncation', () => {
  const big = JSON.stringify({ data: 'ok\n'.repeat(400_000), media: {} });
  assert.ok(big.length > 1_100_000);
  const out = defaultFetchR2('site-private/overlay.json', {
    runWrangler: (_ref, outFile) => writeFileSync(outFile, big, 'utf8'),
  });
  assert.equal(out.length, big.length);
  assert.throws(
    () => defaultFetchR2('site-private/overlay.json', { maxBytes: 1024, runWrangler: (_ref, outFile) => writeFileSync(outFile, big, 'utf8') }),
    Refused,
  );
});
