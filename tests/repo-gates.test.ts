import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DESKTOP_CLIENTS, PRC_DATA_SOVEREIGNTY_POLICY } from '../packages/core/index.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const WALK_DIRS = ['plugin', 'templates', 'starter', 'packages', 'game', 'docs', 'maps', 'tests', 'quality', 'tools'];
const TEXT_EXT = /\.(md|mjs|js|ts|mts|astro|json|jsonc|yml|yaml|html|css|py|sh|toml)$/;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.astro' || name === 'dist' || name === 'target') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full));
    else if (TEXT_EXT.test(name)) out.push(full);
  }
  return out;
}

test('zero stale SoulCraft-Org/lighthouse install links, zero SFTP, zero em dashes', () => {
  for (const d of WALK_DIRS) {
    for (const file of walk(join(ROOT, d))) {
      if (
        file.endsWith('repo-gates.test.ts') ||
        file.endsWith('pack-maps.test.mjs') ||
        file.endsWith('tests/fixture/bad/index.html')
      ) {
        continue;
      }
      const txt = readFileSync(file, 'utf8');
      assert.doesNotMatch(txt, /SoulCraft-Org\/lighthouse/, `Stale repo ref in ${file}`);
      assert.doesNotMatch(txt, /lighthouse@lighthouse/, `Stale plugin ref in ${file}`);
      assert.doesNotMatch(txt, /\bSFTP\b/, `Forbidden SFTP mention in ${file}`);
      assert.doesNotMatch(txt, /\u2014/, `Em dash in ${file}`);
      assert.doesNotMatch(txt, / \u2013 /, `Spaced en dash in ${file}`);
    }
  }
});

test('desktop AI client list enforces 13+ All-AI coverage with PRC-hosted data-sovereignty guardrail', () => {
  assert.ok(DESKTOP_CLIENTS.length >= 13);
  assert.match(PRC_DATA_SOVEREIGNTY_POLICY, /PRC-hosted/);
  const prcBanned = /\b(deepseek|qwen|ernie|kimi|moonshot|zhipu|minimax|doubao|baichuan|01\.ai)\b/i;
  for (const c of DESKTOP_CLIENTS) {
    assert.doesNotMatch(c.label, prcBanned);
    assert.doesNotMatch(c.id, prcBanned);
  }
});
