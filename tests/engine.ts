#!/usr/bin/env node
/**
 * tests/engine.ts: tests starters against Bastion's pinned engine commit.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

let gitCrafter = process.env.GIT_CRAFTER;
let createdTmp = '';

try {
  if (!gitCrafter) {
    const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
    const match = ci.match(/SoulCraft-Org\/bastion\/\.github\/workflows\/ci-standard\.yml@([0-9a-f]{40})/);
    if (!match) {
      console.error('::error::.github/workflows/ci.yml pins no Git Crafter commit');
      process.exit(1);
    }
    const sha = match[1];
    createdTmp = realpathSync(mkdtempSync(join(tmpdir(), 'webseidon-engine-')));
    gitCrafter = join(createdTmp, 'git-crafter');
    execFileSync('git', ['init', '-q', gitCrafter], { stdio: 'inherit' });
    execFileSync('git', ['-C', gitCrafter, 'fetch', '-q', '--depth', '1', 'https://github.com/SoulCraft-Org/bastion', sha], {
      stdio: 'inherit',
    });
    execFileSync('git', ['-C', gitCrafter, 'checkout', '-q', '--detach', 'FETCH_HEAD'], { stdio: 'inherit' });
    execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error'], {
      cwd: gitCrafter,
      stdio: 'inherit',
    });
  }

  const testFiles = [
    ...['tests', 'tests/engine'].flatMap((dir) => {
      const fullDir = join(ROOT, dir);
      if (!existsSync(fullDir)) return [];
      return execFileSync('git', ['ls-files', `${dir}/*.test.mjs`, `${dir}/*.test.ts`], { cwd: ROOT, encoding: 'utf8' })
        .split(/\r?\n/)
        .filter(Boolean);
    }),
    'starter/src/worker.test.mjs',
    'templates/overlay/overlay.test.mjs',
  ];

  const uniqueFiles = [...new Set(testFiles)];
  const run = spawnSync(process.execPath, ['--test', ...uniqueFiles], {
    cwd: ROOT,
    env: { ...process.env, GIT_CRAFTER: gitCrafter },
    stdio: 'inherit',
  });
  process.exitCode = run.status ?? 1;
} finally {
  if (createdTmp) {
    rmSync(createdTmp, { recursive: true, force: true });
  }
}
