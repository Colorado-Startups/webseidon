import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { CLIENT_IDS, STARTER_MAP, detectClients, installSkills, runInstall, scaffoldSite } from '../tools/install.ts';

function withTemp<T>(fn: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), 'wc-install-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('detectClients finds desktop clients across macOS, Linux, and Windows layouts', () => {
  withTemp((home) => {
    mkdirSync(join(home, '.gemini'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.ollama'), { recursive: true });

    const mac = detectClients(home, 'darwin');
    assert.deepEqual(mac.map((c) => c.id), CLIENT_IDS);
    assert.equal(mac.find((c) => c.id === 'antigravity')?.detected, true);
    assert.equal(mac.find((c) => c.id === 'opencode')?.detected, true);
    assert.equal(mac.find((c) => c.id === 'ollama')?.detected, true);
    assert.equal(mac.find((c) => c.id === 'claude-desktop')?.detected, false);

    mkdirSync(join(home, 'AppData', 'Roaming', 'Claude'), { recursive: true });
    const win = detectClients(home, 'win32');
    assert.equal(win.find((c) => c.id === 'claude-desktop')?.detected, true);
  });
});

test('installSkills supports dry-run without writes, full flat install, and idempotent re-runs', () => {
  withTemp((home) => {
    const dry = installSkills({ home, dryRun: true });
    assert.equal(dry.dryRun, true);
    assert.equal(dry.skillsCount, 12);
    assert.ok(dry.copied >= 12);
    assert.equal(existsSync(join(home, '.agents', 'skills', 'craft-site')), false);

    const applied = installSkills({ home });
    assert.equal(applied.skillsCount, 12);
    assert.ok(existsSync(join(home, '.agents', 'skills', 'craft-site', 'SKILL.md')));
    assert.ok(existsSync(join(home, '.agents', 'skills', 'human-copy', 'SKILL.md')));
    assert.ok(existsSync(join(home, '.agents', 'skills', 'map-builder', 'SKILL.md')));
    assert.ok(existsSync(join(home, '.agents', 'skills', 'prompt-meshy', 'SKILL.md')));

    const again = installSkills({ home });
    assert.equal(again.copied, 0);
    assert.equal(again.backedUp, 0);
    assert.deepEqual(again.skipped, []);
    assert.ok(again.unchanged >= 9);
  });
});

test('installSkills skips unrelated third-party skills with same name unless force=true', () => {
  withTemp((home) => {
    const thirdParty = join(home, '.agents', 'skills', 'stage');
    mkdirSync(thirdParty, { recursive: true });
    writeFileSync(join(thirdParty, 'SKILL.md'), '# Custom User Stage Skill\n');

    const safe = installSkills({ home });
    assert.deepEqual(safe.skipped, ['stage']);
    assert.equal(readFileSync(join(thirdParty, 'SKILL.md'), 'utf8'), '# Custom User Stage Skill\n');

    const forced = installSkills({ home, force: true });
    assert.deepEqual(forced.skipped, []);
    assert.equal(readFileSync(join(thirdParty, 'SKILL.md.bak'), 'utf8'), '# Custom User Stage Skill\n');
    assert.ok(existsSync(join(thirdParty, '.webseidon-skill')));
  });
});

test('scaffoldSite copies starters, preserves numbered backups across edits, and supports symlinked CLI', () => {
  withTemp((root) => {
    const home = join(root, 'home');
    const site = join(root, 'site');
    mkdirSync(home, { recursive: true });
    mkdirSync(site, { recursive: true });
    writeFileSync(join(site, 'DESIGN.md'), '# First Custom Design\n');

    const dry = runInstall({ home, scaffold: site, dryRun: true, starters: 'design,tests' });
    assert.ok(dry.scaffold);
    assert.equal(dry.scaffold.backedUp, 1);
    assert.equal(readFileSync(join(site, 'DESIGN.md'), 'utf8'), '# First Custom Design\n');

    const res = scaffoldSite({ targetDir: site });
    assert.deepEqual(res.starters, Object.keys(STARTER_MAP));
    assert.equal(readFileSync(join(site, 'DESIGN.md.bak'), 'utf8'), '# First Custom Design\n');

    writeFileSync(join(site, 'DESIGN.md'), '# Second Custom Design\n');
    scaffoldSite({ targetDir: site, starters: ['design'] });
    assert.equal(readFileSync(join(site, 'DESIGN.md.bak'), 'utf8'), '# First Custom Design\n');
    assert.equal(readFileSync(join(site, 'DESIGN.md.bak.1'), 'utf8'), '# Second Custom Design\n');

    const pkgBinDir = join(root, 'node_modules/webseidon/bin');
    mkdirSync(pkgBinDir, { recursive: true });
    const builtBin = fileURLToPath(new URL('../bin/webseidon-install.js', import.meta.url));
    const installedBin = join(pkgBinDir, 'webseidon-install.js');
    writeFileSync(installedBin, readFileSync(builtBin));
    const link = join(root, 'webseidon-install');
    symlinkSync(installedBin, link);
    const out = execFileSync(process.execPath, [link, '--help'], { encoding: 'utf8' });
    assert.ok(out.includes('Usage:'));

    assert.ok(existsSync(join(site, 'tests/e2e/budget.spec.ts')));
    assert.ok(existsSync(join(site, 'docs/page-roles.md')));
    assert.ok(existsSync(join(site, 'docs/art-record.md')));
    assert.ok(existsSync(join(site, '.github/PULL_REQUEST_TEMPLATE.md')));
    assert.ok(existsSync(join(site, '.github/board-template/project-board.json')));
    assert.ok(existsSync(join(site, 'docs/wiki/Home.md')));
    assert.ok(existsSync(join(site, '.claude/hooks/guards.mts')));
    assert.ok(existsSync(join(site, 'quality/config.json')));
    assert.ok(existsSync(join(site, 'quality/process/config.json')));
  });
});
