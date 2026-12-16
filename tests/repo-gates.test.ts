import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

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

test('wiki publication resolves current main and keeps Git credentials transient', () => {
  const workflow = parseYaml(readFileSync(join(ROOT, '.github/workflows/wiki.yml'), 'utf8'));
  const job = workflow.jobs.wiki;
  assert.equal(job.if, "github.ref == 'refs/heads/main'");
  const checkout = job.steps.find((step: { uses?: string }) => step.uses?.startsWith('actions/checkout@'));
  assert.match(checkout.uses, /@[0-9a-f]{40}$/);
  assert.equal(checkout.with.ref, 'main');
  assert.equal(checkout.with['persist-credentials'], false);
  const run = job.steps.find((step: { run?: string }) => typeof step.run === 'string').run;
  assert.ok(run.includes('source_sha=$(git -C "$GITHUB_WORKSPACE" rev-parse HEAD)'));
  assert.ok(run.includes('from $GITHUB_REPOSITORY@$source_sha'));
  assert.equal(run.match(/git -c credential\.helper= -c credential\.helper="\$helper"/g)?.length, 2);
  assert.doesNotMatch(run, /git config/);
});

test('wiki preflight refuses unmatched pages and symlinks without discarding live content', () => {
  const workflow = parseYaml(readFileSync(join(ROOT, '.github/workflows/wiki.yml'), 'utf8'));
  const run = workflow.jobs.wiki.steps.find((step: { run?: string }) => typeof step.run === 'string').run;
  assert.doesNotMatch(run, /git rm/);
  const script = run.match(/<<'PY'\n([\s\S]*?)\nPY/)?.[1];
  assert.ok(script);
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-wiki-'));
  try {
    const src = join(tmp, 'source');
    const dest = join(tmp, 'live');
    mkdirSync(src);
    mkdirSync(dest);
    writeFileSync(join(src, 'Home.md'), 'reviewed home');
    writeFileSync(join(dest, 'Home.md'), 'live home');
    writeFileSync(join(dest, 'Unreviewed.md'), 'keep until reviewed');
    const invoke = (source = src, target = dest) => spawnSync('python3', ['-I', '-S', '-c', script, source, target], { env: { PATH: process.env.PATH, HOME: tmp, TMPDIR: tmp }, encoding: 'utf8' });
    assert.notEqual(invoke().status, 0);
    assert.equal(readFileSync(join(dest, 'Home.md'), 'utf8'), 'live home');
    assert.equal(readFileSync(join(dest, 'Unreviewed.md'), 'utf8'), 'keep until reviewed');
    rmSync(join(dest, 'Unreviewed.md'));
    for (const name of ['Policy.markdown', '.gitignore', '.gitattributes']) {
      writeFileSync(join(dest, name), 'unreviewed content');
      assert.notEqual(invoke().status, 0, name);
      assert.equal(readFileSync(join(dest, 'Home.md'), 'utf8'), 'live home');
      rmSync(join(dest, name));
    }
    const result = invoke();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(join(dest, 'Home.md'), 'utf8'), 'reviewed home');
    const linked = join(tmp, 'linked');
    symlinkSync(src, linked, 'dir');
    assert.notEqual(invoke(linked).status, 0);
    rmSync(linked);
    symlinkSync(dest, linked, 'dir');
    assert.notEqual(invoke(src, linked).status, 0);
    rmSync(linked);
    rmSync(join(dest, 'Home.md'));
    symlinkSync(join(src, 'Home.md'), join(dest, 'Home.md'));
    assert.notEqual(invoke().status, 0);
    rmSync(join(dest, 'Home.md'));
    symlinkSync(join(src, 'Home.md'), join(src, 'Linked.md'));
    assert.notEqual(invoke().status, 0);
    assert.equal(readFileSync(join(src, 'Home.md'), 'utf8'), 'reviewed home');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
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
