import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { CLIENT_IDS, STARTER_MAP, detectClients, installSkills, runInstall, scaffoldSite } from '../tools/install.mjs';

function withTemp(fn) {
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

test('installSkills supports dry-run without writes, full install, and idempotent re-runs', () => {
  withTemp((home) => {
    const dry = installSkills({ home, dryRun: true });
    assert.equal(dry.dryRun, true);
    assert.equal(dry.skillsCount, 9);
    assert.ok(dry.copied >= 9);
    assert.equal(existsSync(join(home, '.agents', 'skills', 'webseidon')), false);

    const applied = installSkills({ home });
    assert.equal(applied.skillsCount, 9);
    assert.ok(existsSync(join(home, '.agents', 'skills', 'webseidon', 'craft-site', 'SKILL.md')));
    assert.ok(existsSync(join(home, '.agents', 'skills', 'webseidon', 'prompt-meshy', 'SKILL.md')));

    const again = installSkills({ home });
    assert.equal(again.copied, 0);
    assert.equal(again.backedUp, 0);
    assert.ok(again.unchanged >= 9);
  });
});

test('scaffoldSite copies starters and backs up conflicting files without overwriting blindly', () => {
  withTemp((root) => {
    const home = join(root, 'home');
    const site = join(root, 'site');
    mkdirSync(home, { recursive: true });
    mkdirSync(site, { recursive: true });
    writeFileSync(join(site, 'DESIGN.md'), '# Existing Custom Design\n');

    const dry = runInstall({ home, scaffold: site, dryRun: true, starters: 'design,tests' });
    assert.equal(dry.scaffold.backedUp, 1);
    assert.equal(readFileSync(join(site, 'DESIGN.md'), 'utf8'), '# Existing Custom Design\n');

    const res = scaffoldSite({ targetDir: site });
    assert.deepEqual(res.starters, Object.keys(STARTER_MAP));
    assert.equal(readFileSync(join(site, 'DESIGN.md.bak'), 'utf8'), '# Existing Custom Design\n');
    assert.ok(existsSync(join(site, 'tests/e2e/budget.spec.ts')));
    assert.ok(existsSync(join(site, 'docs/page-roles.md')));
    assert.ok(existsSync(join(site, 'docs/art-record.md')));
    assert.ok(existsSync(join(site, '.github/PULL_REQUEST_TEMPLATE.md')));
    assert.ok(existsSync(join(site, '.claude/hooks/guards.py')));
    assert.ok(existsSync(join(site, 'quality/config.json')));
    assert.ok(existsSync(join(site, 'quality/process/config.json')));
  });
});
