import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseGlbHeader, resolveStudioOrigin } from '../game/public/app.js';
import { DEFAULT_STUDIO_URL, initDesktopBridge, normalizeAttachUrl } from '../game/public/desktop-bridge.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TAURI_DIR = join(ROOT, 'apps/desktop-linux/src-tauri');

test('apps/desktop-linux configures Apache-2.0 Tauri 2 build, Character Kit crates, ACLs, and normal close on Linux', () => {
  const cargo = readFileSync(join(TAURI_DIR, 'Cargo.toml'), 'utf8');
  assert.match(cargo, /^name = "webseidon-desktop"$/m);
  assert.match(cargo, /^license = "Apache-2\.0"$/m);
  assert.match(cargo, /^rust-version = "1\.94"$/m);
  assert.match(cargo, /name = "webseidon_desktop_lib"/);
  assert.match(
    cargo,
    /character-kit-core = \{ git = "https:\/\/github\.com\/Colorado-Startups\/character-kit\.git", rev = "[0-9a-f]{40}" \}/,
  );
  assert.match(
    cargo,
    /tauri-plugin-character-kit = \{ git = "https:\/\/github\.com\/Colorado-Startups\/character-kit\.git", rev = "[0-9a-f]{40}" \}/,
  );
  assert.ok(!existsSync(join(TAURI_DIR, 'src/oauth.rs')), 'legacy src/oauth.rs must be deleted after adopting Character Kit');

  const githubRs = readFileSync(join(TAURI_DIR, 'src/github.rs'), 'utf8');
  assert.doesNotMatch(githubRs, /\.github\/workflows\/deploy\.yml/, 'must not generate workflow YAML before build-permission proof');
  assert.doesNotMatch(githubRs, /enable_actions_pr_creation/, 'must not weaken repository/org security policies');

  const lock = readFileSync(join(TAURI_DIR, 'Cargo.lock'), 'utf8');
  assert.match(lock, /name = "webseidon-desktop"/);
  assert.match(lock, /name = "character-kit-core"/);
  assert.match(lock, /name = "tauri-plugin-character-kit"/);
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
  assert.ok(existsSync(join(ROOT, 'game/public/desktop-bridge.js')));

  const approveJs = readFileSync(join(ROOT, 'game/public/approve.js'), 'utf8');
  assert.ok(approveJs.includes('.disabled=!0') || approveJs.includes('.disabled=true'), 'approveBtn must start disabled until envelope verification');
  assert.ok(approveJs.includes('SHA-256') || approveJs.includes('subtle.digest'), 'approve.js must verify SHA-256 approval envelope');
  const approveHandler = approveJs.slice(approveJs.indexOf('DOMContentLoaded'));
  const cancelIdx = approveHandler.indexOf('approveAnswer');
  const readyIdx = approveHandler.indexOf('approveReady');
  const approveIdx = approveHandler.lastIndexOf('approveAnswer');
  assert.ok(cancelIdx > -1 && readyIdx > -1 && cancelIdx < readyIdx && readyIdx < approveIdx, 'cancel must bind before approveReady and approve only after');

  const libRs = readFileSync(join(TAURI_DIR, 'src/lib.rs'), 'utf8');
  assert.doesNotMatch(libRs, /prevent_close/);
  assert.match(libRs, /tauri_plugin_character_kit::init\(build_plugin_config\(\)\)/);

  const buildRs = readFileSync(join(TAURI_DIR, 'build.rs'), 'utf8');
  const buildCmds = [...buildRs.matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(
    buildCmds.sort(),
    ['auth_session_status', 'cf_deploy_site', 'gh_check_permissions', 'gh_create_and_seed_repo'],
  );

  const capDir = join(TAURI_DIR, 'capabilities');
  const allowPerms: string[] = [];
  const kitPerms: string[] = [];
  for (const f of readdirSync(capDir).filter((n) => n.endsWith('.json'))) {
    const cap = JSON.parse(readFileSync(join(capDir, f), 'utf8')) as { permissions: unknown[] };
    for (const p of cap.permissions) {
      if (typeof p === 'string' && p.startsWith('allow-')) allowPerms.push(p);
      if (typeof p === 'string' && p.startsWith('character-kit:allow-')) kitPerms.push(p);
    }
  }
  for (const perm of allowPerms) {
    const cmd = perm.replace(/^allow-/, '').replaceAll('-', '_');
    assert.ok(buildCmds.includes(cmd), `build.rs missing command "${cmd}" for ${perm}`);
  }
  for (const cmd of buildCmds) {
    const perm = `allow-${cmd.replaceAll('_', '-')}`;
    assert.ok(allowPerms.includes(perm), `capabilities/*.json missing permission "${perm}" for build.rs command ${cmd}`);
  }
  for (const requiredKit of [
    'character-kit:allow-secret-get',
    'character-kit:allow-secret-set',
    'character-kit:allow-secret-delete',
    'character-kit:allow-cf-connect',
    'character-kit:allow-cf-disconnect',
    'character-kit:allow-cf-accounts',
    'character-kit:allow-gh-device-start',
    'character-kit:allow-gh-device-poll',
    'character-kit:allow-gh-disconnect',
    'character-kit:allow-gh-orgs',
    'character-kit:allow-fetch-public-https',
    'character-kit:allow-state-load',
    'character-kit:allow-state-save',
    'character-kit:allow-save-download',
    'character-kit:allow-approve-ready',
    'character-kit:allow-approve-answer',
  ]) {
    assert.ok(kitPerms.includes(requiredKit), `capabilities/*.json missing ${requiredKit}`);
  }

  const releaseYml = readFileSync(join(ROOT, '.github/workflows/release-linux.yml'), 'utf8');
  assert.match(releaseYml, /runs-on:\s*ubuntu-22\.04/);
  assert.match(releaseYml, /SHA256SUMS/);

  const ciYml = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ciYml, /linux-desktop:/);
  assert.match(ciYml, /cargo test --locked --manifest-path apps\/desktop-linux\/src-tauri\/Cargo\.toml/);
});

test('desktop bridge delegates via plugin:character-kit| IPC and keeps device_code out of WebView', () => {
  assert.equal(typeof parseGlbHeader, 'function');
  assert.equal(
    resolveStudioOrigin({ protocol: 'tauri:', hostname: 'localhost', origin: 'tauri://localhost' }),
    DEFAULT_STUDIO_URL,
  );
  assert.equal(
    resolveStudioOrigin({ protocol: 'https:', hostname: 'webseidon-game.coloradostartups.workers.dev', origin: DEFAULT_STUDIO_URL }),
    DEFAULT_STUDIO_URL,
  );
  assert.equal(normalizeAttachUrl('https://my-live.workers.dev/'), 'https://my-live.workers.dev');
  assert.throws(() => normalizeAttachUrl('http://insecure.workers.dev'), /https:/);

  const bridgeJs = readFileSync(join(ROOT, 'game/public/desktop-bridge.js'), 'utf8');
  const onboardingJs = readFileSync(join(ROOT, 'game/public/onboarding.js'), 'utf8');
  const combinedBridge = `${bridgeJs}\n${onboardingJs}`;

  assert.ok(combinedBridge.includes('plugin:character-kit|'), 'desktop bridge + onboarding must default to plugin:character-kit| prefix');
  assert.doesNotMatch(bridgeJs, /device_code|deviceCode/, 'desktop-bridge.js must never read, store, or transmit device_code');

  for (const cmd of [
    'state_load',
    'state_save',
    'cf_connect',
    'cf_disconnect',
    'cf_accounts',
    'cf_deploy_site',
    'gh_device_start',
    'gh_device_poll',
    'gh_disconnect',
    'gh_orgs',
    'gh_create_and_seed_repo',
    'fetch_public_https',
    'save_download',
    'auth_session_status',
  ]) {
    assert.ok(combinedBridge.includes(cmd), `desktop bridge + Character Kit IPC missing command ${cmd}`);
  }
  for (const method of ['stateLoad', 'stateSave', 'cfConnect', 'cfDisconnect', 'cfAccounts', 'ghDeviceStart', 'ghDevicePoll', 'ghDisconnect', 'ghOrgs', 'fetchPublicHttps', 'saveDownload']) {
    assert.ok(bridgeJs.includes(method), `desktop-bridge.js must delegate ${method} via Character Kit IPC`);
  }
  assert.ok(bridgeJs.includes('/llms.txt'), 'desktop-bridge.js live audit must probe /llms.txt directly');
  assert.ok(bridgeJs.includes('status<200||') || bridgeJs.includes('status < 200'), 'desktop-bridge.js live audit must reject non-2xx responses');
});

test('desktop bridge handlers never fabricate node-ai or unrelated Voyage nodes (webseidon#68)', async () => {
  const byId = new Map<string, FakeEl>();
  class FakeEl {
    tagName: string;
    id = '';
    className = '';
    type = '';
    value = '';
    textContent = '';
    placeholder = '';
    hidden = false;
    disabled = false;
    checked = false;
    children: FakeEl[] = [];
    onclick: (() => unknown) | null = null;
    onchange: (() => unknown) | null = null;
    oninput: (() => unknown) | null = null;
    constructor(tagName: string) {
      this.tagName = tagName;
    }
    setAttribute(name: string, val: string) {
      if (name === 'id') {
        this.id = val;
        byId.set(val, this);
      }
    }
    append(...nodes: (FakeEl | { textContent: string })[]) {
      for (const n of nodes) this.appendChild(n);
    }
    appendChild(node: FakeEl | { textContent: string }) {
      const el = node as FakeEl;
      if (el.id) byId.set(el.id, el);
      this.children.push(el);
      return el;
    }
    insertBefore(node: FakeEl) {
      return this.appendChild(node);
    }
    replaceChildren(...nodes: FakeEl[]) {
      this.children = [];
      this.append(...nodes);
    }
    querySelector() {
      return null;
    }
  }

  const questPanel = new FakeEl('section');
  const fakeDoc = {
    getElementById(id: string) {
      for (const el of byId.values()) {
        if (el.id === id) return el;
      }
      return null;
    },
    querySelector(sel: string) {
      return sel === '.quest-panel' ? questPanel : null;
    },
    createElement(tag: string) {
      return new Proxy(new FakeEl(tag), {
        set(target, prop, val) {
          (target as unknown as Record<PropertyKey, unknown>)[prop] = val;
          if (prop === 'id' && typeof val === 'string') byId.set(val, target);
          return true;
        },
      });
    },
    createTextNode(text: string) {
      return { textContent: text };
    },
  };

  class FakeOption {
    text: string;
    value: string;
    constructor(text: string, value: string) {
      this.text = text;
      this.value = value;
    }
  }

  const savedPayloads: Record<string, unknown>[] = [];
  const origDoc = globalThis.document;
  const origOpt = globalThis.Option;
  const origSetTimeout = globalThis.setTimeout;
  const state = {
    siteClass: 'startup',
    siteName: 'honest-site',
    workersUrl: DEFAULT_STUDIO_URL,
    client: 'claude',
    expressMode: false,
    completedNodes: [] as string[],
    nodeEvidence: {} as Record<string, { verifiedAtIso: string; source: string; target?: string }>,
    clearedBosses: [] as string[],
    completedAdventureSteps: [] as string[],
    telemetry: { hasCspHeaders: true } as Record<string, unknown>,
  };

  const mockOnboarding = {
    applyTransition() {},
    bindDesktopHandlers() {},
  };

  const tauri = {
    async invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> {
      if (cmd === 'plugin:character-kit|state_load') return null as T;
      if (cmd === 'plugin:character-kit|state_save') {
        savedPayloads.push(JSON.parse(String(args?.stateJson ?? '{}')));
        return undefined as T;
      }
      if (cmd === 'auth_session_status') {
        return { cloudflareConnected: false, githubConnected: false } as T;
      }
      if (cmd === 'plugin:character-kit|cf_connect') return true as T;
      if (cmd === 'plugin:character-kit|cf_accounts') return [{ id: 'acct-1', name: 'Personal' }] as T;
      if (cmd === 'cf_deploy_site') return 'https://honest-live.workers.dev' as T;
      if (cmd === 'plugin:character-kit|gh_device_start') {
        return {
          userCode: 'ABCD-1234',
          verificationUri: 'https://github.com/login/device',
          expiresIn: 60,
          interval: 5,
        } as T;
      }
      if (cmd === 'plugin:character-kit|gh_device_poll') return { status: 'authorized' } as T;
      if (cmd === 'plugin:character-kit|gh_orgs') return [{ login: 'acme-org' }] as T;
      if (cmd === 'gh_create_and_seed_repo') return 'https://github.com/acme-org/honest-site' as T;
      if (cmd === 'plugin:character-kit|save_download') return '/tmp/honest-site.zip' as T;
      throw new Error(`Unexpected command: ${cmd}`);
    },
  };

  const flush = () => new Promise((r) => origSetTimeout(r, 0));

  try {
    (globalThis as Record<string, unknown>).document = fakeDoc;
    (globalThis as Record<string, unknown>).Option = FakeOption;
    (globalThis as Record<string, unknown>).setTimeout = ((fn: () => void) => {
      queueMicrotask(fn);
      return 0;
    }) as typeof setTimeout;

    const handle = await initDesktopBridge({
      tauri,
      state,
      refresh() {},
      onboarding: mockOnboarding as unknown as Parameters<typeof initDesktopBridge>[0]['onboarding'],
    });

    // 1. saveFile awards zero nodes.
    const savedPath = await handle.saveFile('honest-site.zip', new Uint8Array([0x50, 0x4b]));
    assert.equal(savedPath, '/tmp/honest-site.zip');
    assert.deepEqual(state.completedNodes, []);
    assert.deepEqual(Object.keys(state.nodeEvidence), []);

    // 2. attachUrlBtn updates workersUrl and clears stale telemetry, awards zero nodes.
    const attachIn = fakeDoc.getElementById('attachUrlInput')!;
    attachIn.value = 'https://attached.workers.dev/';
    await fakeDoc.getElementById('attachUrlBtn')!.onclick!();
    assert.equal(state.workersUrl, 'https://attached.workers.dev');
    assert.deepEqual(state.telemetry, {});
    assert.deepEqual(state.completedNodes, []);
    assert.deepEqual(Object.keys(state.nodeEvidence), []);
    assert.deepEqual(savedPayloads.at(-1)?.completedNodes, []);
    assert.equal(savedPayloads.at(-1)?.voyagePct, 0);

    // 3. connectCfBtn records ONLY node-cloudflare (never node-ai).
    fakeDoc.getElementById('connectCfBtn')!.onclick!();
    await flush();
    assert.deepEqual(state.completedNodes, ['node-cloudflare']);
    assert.equal(state.nodeEvidence['node-cloudflare']?.source, 'cloudflare-oauth');
    assert.equal(state.nodeEvidence['node-ai'], undefined);
    assert.deepEqual(savedPayloads.at(-1)?.completedNodes, ['node-cloudflare']);
    assert.equal(savedPayloads.at(-1)?.voyagePct, 20);

    // 4. publishBtn records ONLY node-live bound to the live URL (never node-ai or node-adventures).
    await fakeDoc.getElementById('publishBtn')!.onclick!();
    assert.deepEqual(state.completedNodes, ['node-cloudflare', 'node-live']);
    assert.equal(state.nodeEvidence['node-live']?.source, 'live-publish');
    assert.equal(state.nodeEvidence['node-live']?.target, 'https://honest-live.workers.dev');
    assert.equal(state.nodeEvidence['node-ai'], undefined);
    assert.equal(state.nodeEvidence['node-adventures'], undefined);
    assert.deepEqual(savedPayloads.at(-1)?.completedNodes, ['node-cloudflare', 'node-live']);
    assert.equal(savedPayloads.at(-1)?.voyagePct, 40);

    // 5. connectGhBtn records ONLY node-github (never node-ai).
    fakeDoc.getElementById('connectGhBtn')!.onclick!();
    await flush();
    await flush();
    assert.deepEqual(state.completedNodes, ['node-cloudflare', 'node-live', 'node-github']);
    assert.equal(state.nodeEvidence['node-github']?.source, 'github-oauth');
    assert.equal(state.nodeEvidence['node-ai'], undefined);
    assert.deepEqual(savedPayloads.at(-1)?.completedNodes, ['node-github', 'node-cloudflare', 'node-live']);
    assert.equal(savedPayloads.at(-1)?.voyagePct, 60);

    // 6. createRepoBtn awards zero additional nodes.
    await fakeDoc.getElementById('createRepoBtn')!.onclick!();
    assert.deepEqual(state.completedNodes, ['node-cloudflare', 'node-live', 'node-github']);
    assert.equal(state.nodeEvidence['node-ai'], undefined);
    assert.equal(state.nodeEvidence['node-adventures'], undefined);

    // 7. Re-attaching a different Worker URL clears stale node-live evidence and claim.
    attachIn.value = 'https://other-unverified.workers.dev/';
    await fakeDoc.getElementById('attachUrlBtn')!.onclick!();
    assert.equal(state.workersUrl, 'https://other-unverified.workers.dev');
    assert.equal(state.nodeEvidence['node-live'], undefined);
    assert.deepEqual(state.completedNodes, ['node-cloudflare', 'node-github']);
    assert.deepEqual(savedPayloads.at(-1)?.completedNodes, ['node-github', 'node-cloudflare']);
    assert.equal(savedPayloads.at(-1)?.voyagePct, 40);
    assert.equal((savedPayloads.at(-1)?.nodeEvidence as Record<string, unknown> | undefined)?.['node-live'], undefined);
  } finally {
    (globalThis as Record<string, unknown>).document = origDoc;
    (globalThis as Record<string, unknown>).Option = origOpt;
    (globalThis as Record<string, unknown>).setTimeout = origSetTimeout;
  }
});
