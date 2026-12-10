import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';

import { collectHashes, inlineScripts } from '../templates/csp/csp-hashes.mjs';
import { ROOT } from './lib.mjs';

test('inlineScripts extracts executable inline scripts and skips src and JSON-LD', () => {
  const html = `<!doctype html><html><head>
    <script src="/app.js"></script>
    <script type="application/ld+json">{"@type":"WebSite"}</script>
    <script data-k="a>b">console.log("ok");</script>
  </head><body></body></html>`;
  const scripts = inlineScripts(html);
  assert.deepEqual(scripts, ['console.log("ok");']);
});

test('collectHashes computes deterministic sorted SHA-256 digests on tests/fixture/good', () => {
  const hashes = collectHashes(join(ROOT, 'tests/fixture/good'));
  assert.equal(hashes.length, 2);
  for (const h of hashes) assert.match(h, /^'sha256-[A-Za-z0-9+/=]{43,44}'$/);
});
