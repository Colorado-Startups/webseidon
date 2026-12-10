import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { DESKTOP_CLIENTS } from '../src/harbor-model.mjs';
import { ROOT } from './lib.mjs';

const WALK_DIRS = ['plugin', 'templates', 'starter', 'src', 'game', 'docs', 'maps', 'tests', 'quality', 'tools'];
const TEXT_EXT = /\.(md|mjs|js|ts|astro|json|jsonc|yml|yaml|html|css|py|sh|toml)$/;

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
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
      if (file.endsWith('repo-gates.test.mjs') || file.endsWith('pack-maps.test.mjs') || file.endsWith('tests/fixture/bad/index.html')) continue;
      const txt = readFileSync(file, 'utf8');
      assert.doesNotMatch(txt, /SoulCraft-Org\/lighthouse/, `Stale repo ref in ${file}`);
      assert.doesNotMatch(txt, /lighthouse@lighthouse/, `Stale plugin ref in ${file}`);
      assert.doesNotMatch(txt, /\bSFTP\b/, `Forbidden SFTP mention in ${file}`);
      assert.doesNotMatch(txt, /\u2014/, `Em dash in ${file}`);
      assert.doesNotMatch(txt, / \u2013 /, `Spaced en dash in ${file}`);
    }
  }
});

test('desktop AI client list excludes forbidden AI names', () => {
  const banned = /\b(chatgpt|openai|gpt|bard|grok|xai|meta ai)\b/i;
  for (const c of DESKTOP_CLIENTS) {
    assert.doesNotMatch(c.label, banned);
    assert.doesNotMatch(c.id, banned);
  }
});
