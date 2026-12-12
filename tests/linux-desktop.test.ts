import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TAURI_DIR = join(ROOT, 'apps/desktop-linux/src-tauri');

test('apps/desktop-linux configures Apache-2.0 Tauri 2 build for AppImage and deb on ubuntu-22.04', () => {
  const cargo = readFileSync(join(TAURI_DIR, 'Cargo.toml'), 'utf8');
  assert.match(cargo, /^name = "webseidon-desktop"$/m);
  assert.match(cargo, /^license = "Apache-2\.0"$/m);
  assert.match(cargo, /name = "webseidon_desktop_lib"/);

  const lock = readFileSync(join(TAURI_DIR, 'Cargo.lock'), 'utf8');
  assert.match(lock, /name = "webseidon-desktop"/);
  assert.doesNotMatch(lock, /name = "webseidon-pro"/);

  const conf = JSON.parse(readFileSync(join(TAURI_DIR, 'tauri.conf.json'), 'utf8')) as {
    identifier: string;
    build: { frontendDist: string };
    app: { security: { csp: string } };
    bundle: { targets: string[] };
  };
  assert.equal(conf.identifier, 'org.coloradostartups.webseidon');
  assert.equal(conf.build.frontendDist, '../../../game/public');
  assert.deepEqual(conf.bundle.targets, ['appimage', 'deb']);
  assert.match(conf.app.security.csp, /default-src 'self' ipc: http:\/\/ipc\.localhost/);

  assert.ok(existsSync(join(ROOT, 'game/public/approve.html')));
  assert.ok(existsSync(join(ROOT, 'game/public/approve.js')));

  const buildRs = readFileSync(join(TAURI_DIR, 'build.rs'), 'utf8');
  const cap = JSON.parse(readFileSync(join(TAURI_DIR, 'capabilities/default.json'), 'utf8')) as {
    permissions: unknown[];
  };
  const allowPerms = cap.permissions.filter((p): p is string => typeof p === 'string' && p.startsWith('allow-'));
  for (const perm of allowPerms) {
    const cmd = perm.replace(/^allow-/, '').replaceAll('-', '_');
    assert.ok(buildRs.includes(`"${cmd}"`), `build.rs missing app_manifest command "${cmd}" for ${perm}`);
  }

  const releaseYml = readFileSync(join(ROOT, '.github/workflows/release-linux.yml'), 'utf8');
  assert.match(releaseYml, /runs-on:\s*ubuntu-22\.04/);
  assert.match(releaseYml, /SHA256SUMS/);

  const ciYml = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ciYml, /linux-desktop:/);
  assert.match(ciYml, /cargo test --locked --manifest-path apps\/desktop-linux\/src-tauri\/Cargo\.toml/);
});
