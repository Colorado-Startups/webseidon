#!/usr/bin/env node
/**
 * voice_lint.ts: runs Bastion's pinned tools/voice_lint.py (python3 -I) over all tracked Markdown files.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

const ciYml = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
const match = ciYml.match(/SoulCraft-Org\/bastion\/\.github\/workflows\/ci-standard\.yml@([0-9a-f]{40})/);
if (!match) {
  console.error('::error::.github/workflows/ci.yml pins no Bastion commit');
  process.exit(1);
}
const sha = match[1];
const url = `https://raw.githubusercontent.com/SoulCraft-Org/bastion/${sha}/tools/voice_lint.py`;

const tmp = mkdtempSync(join(tmpdir(), 'webseidon-voice-'));
const lintPath = join(tmp, 'voice_lint.py');

try {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed fetching ${url}: HTTP ${res.status}`);
  }
  writeFileSync(lintPath, await res.text(), 'utf8');
  execFileSync('python3', ['-I', lintPath, '--self-test'], { cwd: ROOT, stdio: 'inherit' });
  const rawList = execFileSync('git', ['ls-files', '-z', '*.md'], { cwd: ROOT, encoding: 'utf8' });
  const mdFiles = rawList.split('\0').filter(Boolean);
  if (mdFiles.length > 0) {
    execFileSync('python3', ['-I', lintPath, ...mdFiles], { cwd: ROOT, stdio: 'inherit' });
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
