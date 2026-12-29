import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { runCli } from '../packages/cli/index.ts';

function isolatedGitEnv(tmp: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(tmp, 'absent-gitconfig'), GIT_CONFIG_COUNT: '0' };
  for (const key of ['GIT_CONFIG_PARAMETERS', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_TEMPLATE_DIR']) delete env[key];
  return env;
}

test('create generates a complete site with matching origin and refuses existing files or symlink destinations', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-create-'));
  try {
    const target = join(tmp, 'regional-site');
    const result = runCli(['create', 'Regional Site', '--dir', target, '--url', 'https://regional.example.org', '--json']);
    assert.equal(result.code, 0, result.stderr);
    const manifest = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'));
    assert.equal(manifest.name, 'regional-site');
    assert.equal(manifest.overrides['css-what'], '8.1.0');
    const lock = JSON.parse(readFileSync(join(target, 'package-lock.json'), 'utf8'));
    assert.equal(lock.lockfileVersion, 3);
    assert.equal(lock.name, 'regional-site');
    assert.equal(lock.packages[''].name, 'regional-site');
    assert.deepEqual(lock.packages[''].dependencies, manifest.dependencies);
    assert.deepEqual(lock.packages[''].devDependencies, manifest.devDependencies);
    const gitEnv = isolatedGitEnv(tmp);
    execFileSync('git', ['init', '--quiet', '--template=', target], { env: gitEnv });
    const ignored = execFileSync('git', ['check-ignore', '--stdin'], { cwd: target, env: gitEnv, input: 'node_modules/pkg/index.js\ndist/index.html\n.astro/types.d.ts\n.wrangler/state\n.env\n.env.local\n.env.example\n.dev.vars\n.dev.vars.local\n', encoding: 'utf8' }).trim().split('\n');
    assert.deepEqual(ignored, ['node_modules/pkg/index.js', 'dist/index.html', '.astro/types.d.ts', '.wrangler/state', '.env', '.env.local', '.dev.vars', '.dev.vars.local']);
    assert.equal(JSON.parse(readFileSync(join(target, 'wrangler.jsonc'), 'utf8')).name, 'regional-site');
    assert.equal(JSON.parse(readFileSync(join(target, 'wrangler.jsonc'), 'utf8')).d1_databases, undefined);
    assert.equal(existsSync(join(target, 'migrations')), false);
    assert.equal(existsSync(join(target, 'src/pages/login.astro')), false);
    assert.equal(existsSync(join(target, 'src/pages/account')), false);
    assert.equal(existsSync(join(target, 'src/auth-handler.mjs')), false);
    assert.match(readFileSync(join(target, 'astro.config.mjs'), 'utf8'), /https:\/\/regional\.example\.org/);
    for (const file of ['src/pages/index.astro', 'src/worker.mjs', 'src/mcp-handler.mjs', 'src/harbor-model.mjs', 'public/_headers', 'LICENSE', 'NOTICE', '.webseidon/harbor.json']) {
      assert.ok(existsSync(join(target, file)), file);
    }
    const original = readFileSync(join(target, 'package.json'), 'utf8');
    assert.equal(runCli(['create', '--dir', target, '--url', 'https://regional.example.org', '--force']).code, 1);
    assert.equal(readFileSync(join(target, 'package.json'), 'utf8'), original);
    const occupied = join(tmp, 'occupied');
    mkdirSync(occupied);
    writeFileSync(join(occupied, 'keep.txt'), 'user content');
    assert.equal(runCli(['create', '--dir', occupied, '--url', 'https://regional.example.org']).code, 1);
    assert.equal(existsSync(join(occupied, '.webseidon')), false);
    const linked = join(tmp, 'linked');
    symlinkSync(occupied, linked);
    assert.equal(runCli(['create', '--dir', linked, '--url', 'https://regional.example.org']).code, 1);
    for (const [index, url] of [undefined, 'not-a-url', 'http://regional.example.org', 'https://regional.example.org/path', 'https://regional.example.org/?query=1', 'https://regional.example.org/#fragment', 'https://user:password@regional.example.org', 'https://regional.example.org/guide/..', 'https://regional.example.org/.', 'https://regional.example.org/%2e%2e', 'https://regional.example.org/guide/%2e%2e', 'https:\\\\regional.example.org', 'https://regional.example.org\\guide\\..', 'https://@regional.example.org', 'https://:@regional.example.org', 'https://regional.example.org/?', 'https://regional.example.org/#', 'https://regional example.org', ' https://regional.example.org'].entries()) {
      const invalidTarget = join(tmp, `invalid-${index}`);
      const args = ['create', '--dir', invalidTarget, ...(url ? ['--url', url] : [])];
      assert.equal(runCli(args).code, 1, String(url));
      assert.equal(existsSync(invalidTarget), false);
    }
    const spelled = join(tmp, 'spelled');
    const spelledResult = runCli(['create', 'Spelled Site', '--dir', spelled, '--url', 'HTTPS://REGIONAL.EXAMPLE.ORG:443/', '--json']);
    assert.equal(spelledResult.code, 0, spelledResult.stderr);
    assert.equal(JSON.parse(spelledResult.stdout).workersUrl, 'https://regional.example.org');
    assert.match(readFileSync(join(spelled, 'astro.config.mjs'), 'utf8'), /site: "https:\/\/regional\.example\.org"/);
    assert.equal(runCli(['create', '--help'], tmp).code, 0);
    assert.equal(existsSync(join(tmp, 'my-webseidon-site')), false);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('published tarball contains a self-contained create command and complete starter', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-package-'));
  try {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const report = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', tmp], { cwd: root, encoding: 'utf8' }));
    const [packed] = Array.isArray(report) ? report : Object.values(report) as { filename: string }[];
    execFileSync('tar', ['-xf', join(tmp, packed.filename), '-C', tmp]);
    const target = join(tmp, 'generated');
    const output = execFileSync(process.execPath, [join(tmp, 'package/bin/webseidon.js'), 'create', 'Packed Site', '--dir', target, '--url', 'https://packed.example.org', '--json'], { encoding: 'utf8' });
    assert.equal(JSON.parse(output).siteName, 'packed-site');
    const lock = JSON.parse(readFileSync(join(target, 'package-lock.json'), 'utf8'));
    assert.equal(lock.lockfileVersion, 3);
    assert.equal(lock.name, 'packed-site');
    assert.equal(lock.packages[''].name, 'packed-site');
    const canonical = JSON.parse(readFileSync(join(root, 'starter/package-lock.json'), 'utf8'));
    const { '': rootPackage, ...dependencies } = lock.packages;
    const { '': canonicalRoot, ...canonicalDependencies } = canonical.packages;
    assert.deepEqual(rootPackage, { ...canonicalRoot, name: 'packed-site' });
    assert.deepEqual(dependencies, canonicalDependencies);
    assert.ok(existsSync(join(target, 'src/pages/index.astro')));
    assert.ok(existsSync(join(target, 'src/mcp-handler.mjs')));
    const gitEnv = isolatedGitEnv(tmp);
    execFileSync('git', ['init', '--quiet', '--template=', target], { env: gitEnv });
    assert.equal(execFileSync('git', ['check-ignore', '--stdin'], { cwd: target, env: gitEnv, input: '.env.local\n.wrangler/state\n', encoding: 'utf8' }), '.env.local\n.wrangler/state\n');
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    execFileSync(process.execPath, ['--test', 'src/worker.test.mjs'], { cwd: target, encoding: 'utf8', env });
    if (process.env.WEBSEIDON_VERIFY_STARTER === '1') {
      const locked = readFileSync(join(target, 'package-lock.json'), 'utf8');
      env.ASTRO_TELEMETRY_DISABLED = '1';
      execFileSync('npm', ['ci', '--ignore-scripts'], { cwd: target, encoding: 'utf8', env });
      execFileSync('npm', ['run', 'build'], { cwd: target, encoding: 'utf8', env });
      assert.equal(readFileSync(join(target, 'package-lock.json'), 'utf8'), locked);

      const authTarget = join(tmp, 'generated-auth');
      execFileSync(
        process.execPath,
        [join(tmp, 'package/bin/webseidon.js'), 'create', 'Packed Auth Site', '--dir', authTarget, '--url', 'https://packed-auth.example.org', '--with-auth', '--json'],
        { encoding: 'utf8' },
      );
      const authLocked = readFileSync(join(authTarget, 'package-lock.json'), 'utf8');
      execFileSync('npm', ['ci', '--ignore-scripts'], { cwd: authTarget, encoding: 'utf8', env });
      execFileSync('npm', ['run', 'build'], { cwd: authTarget, encoding: 'utf8', env });
      assert.equal(readFileSync(join(authTarget, 'package-lock.json'), 'utf8'), authLocked);
      assert.ok(existsSync(join(authTarget, 'dist/login/index.html')));
      assert.ok(existsSync(join(authTarget, 'dist/account/index.html')));
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('create --with-auth adds D1 auth overlay without mutating starter lock graph or leaking brand copy', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-create-auth-'));
  try {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const target = join(tmp, 'member-site');
    const result = runCli(['create', 'Member Site', '--dir', target, '--url', 'https://members.example.org', '--with-auth', '--json']);
    assert.equal(result.code, 0, result.stderr);
    const summary = JSON.parse(result.stdout);
    assert.equal(summary.authEnabled, true);
    assert.ok(summary.nextSteps.includes('npm run db:migrate:local'));

    const wrangler = JSON.parse(readFileSync(join(target, 'wrangler.jsonc'), 'utf8'));
    assert.equal(wrangler.name, 'member-site');
    assert.deepEqual(wrangler.assets.run_worker_first, ['/mcp', '/api/*']);
    assert.deepEqual(wrangler.compatibility_flags, ['webcrypto_modern_algorithms']);
    assert.equal(wrangler.d1_databases[0].binding, 'DB');
    assert.equal(wrangler.d1_databases[0].migrations_dir, 'migrations');
    assert.equal(wrangler.ratelimits[0].name, 'AUTH_RATE_LIMIT');

    // Plain-text CLI guidance mentions email secrets, PQ seeds, and BOTH Turnstile keys.
    const textResult = runCli(['create', 'Member Text', '--dir', join(tmp, 'member-text'), '--url', 'https://text.example.org', '--with-auth']);
    assert.equal(textResult.code, 0, textResult.stderr);
    for (const token of [
      'PASSWORD_PEPPER',
      'RESEND_API_KEY',
      'AUTH_FROM_EMAIL',
      'PQ_KEM_PRIVATE_SEED',
      'PQ_SIGNING_PRIVATE_SEED',
      'PUBLIC_TURNSTILE_SITE_KEY',
      'TURNSTILE_SECRET_KEY',
    ]) {
      assert.ok(textResult.stdout.includes(token), `missing ${token} in CLI output`);
    }

    const lock = JSON.parse(readFileSync(join(target, 'package-lock.json'), 'utf8'));
    const canonical = JSON.parse(readFileSync(join(root, 'starter/package-lock.json'), 'utf8'));
    const { '': rootPkg, ...deps } = lock.packages;
    const { '': canonicalRoot, ...canonicalDeps } = canonical.packages;
    assert.deepEqual(rootPkg, { ...canonicalRoot, name: 'member-site' });
    assert.deepEqual(deps, canonicalDeps);

    const manifest = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'));
    assert.equal(manifest.scripts['db:migrate:local'], 'wrangler d1 migrations apply DB --local');
    assert.equal(manifest.scripts['db:migrate:remote'], 'wrangler d1 migrations apply DB --remote');

    for (const file of [
      'migrations/0001_core_auth.sql',
      'migrations/0002_webauthn_totp.sql',
      '.env.example',
      'src/auth-handler.mjs',
      'src/worker.mjs',
      'src/worker.test.mjs',
      'src/pages/index.astro',
      'src/pages/login.astro',
      'src/pages/account/index.astro',
      'src/scripts/account-slot.ts',
      'src/scripts/account-tabs.ts',
      'src/scripts/account-portal.client.ts',
      'src/scripts/login.client.ts',
      'src/scripts/join-form.client.ts',
      'src/scripts/turnstile.ts',
      'src/scripts/webauthn-client.ts',
      'src/scripts/qr-svg.ts',
      'src/scripts/security-tab.client.ts',
    ]) {
      assert.ok(existsSync(join(target, file)), file);
    }

    // Zero hardcoded Colorado Startups brand/data in generated customer pages.
    for (const page of ['src/pages/index.astro', 'src/pages/login.astro', 'src/pages/account/index.astro', 'src/layouts/BaseLayout.astro']) {
      const txt = readFileSync(join(target, page), 'utf8');
      assert.doesNotMatch(txt, /coloradostartups\.org|Founders Guild|Gameia|Startupers/i, page);
    }

    // Generated worker test suite passes cleanly using built-in node:sqlite.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    execFileSync(process.execPath, ['--test', 'src/worker.test.mjs'], { cwd: target, encoding: 'utf8', env });

    // --with-auth is rejected on non-create subcommands.
    assert.equal(runCli(['init', '--with-auth', '--dir', join(tmp, 'init-bad')], tmp).code, 2);
    assert.equal(runCli(['pair', '--with-auth'], tmp).code, 2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('webseidon CLI scaffolds harbor.json, pairs 13 clients + M365 companion, writes setup ZIP, and evaluates harbor state', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-cli-'));
  try {
    // Flag before positional argument preserves siteName instead of reading --dir path segment.
    const siteDir = join(tmp, 'site-a');
    const init = runCli(['init', '--dir', siteDir, '--url', 'http://insecure.example.com', 'My Startup Site', '--json']);
    assert.equal(init.code, 0, init.stderr);
    const initJson = JSON.parse(init.stdout);
    assert.equal(initJson.siteName, 'my-startup-site');
    assert.equal(initJson.workersUrl, 'https://my-startup-site.workers.dev');
    assert.equal(initJson.clientsSupported, 13);
    const harborPath = join(siteDir, '.webseidon', 'harbor.json');
    assert.ok(existsSync(harborPath));

    // Rerunning init without --force refuses to overwrite saved Harbor progress.
    const blockedOverwrite = runCli(['init', '--dir', siteDir, 'other-name']);
    assert.equal(blockedOverwrite.code, 1);
    assert.match(blockedOverwrite.stderr, /Preserved|--force/i);
    assert.equal(JSON.parse(readFileSync(harborPath, 'utf8')).siteName, 'my-startup-site');

    // --force explicitly overwrites when intended, and explicit .cn HTTPS origin is preserved.
    const forced = runCli(['init', '--dir', siteDir, '--force', '--url', 'https://storefront.example.cn', 'renamed-site', '--json']);
    assert.equal(forced.code, 0);
    assert.equal(JSON.parse(forced.stdout).workersUrl, 'https://storefront.example.cn');
    assert.equal(JSON.parse(readFileSync(harborPath, 'utf8')).siteName, 'renamed-site');

    // pair --client m365 includes both declarative-agent.json and companion mcp-plugin.json.
    const pair = runCli(['pair', '--client', 'm365', '--url', 'https://my-site.workers.dev', '--json']);
    assert.equal(pair.code, 0, pair.stderr);
    const pairJson = JSON.parse(pair.stdout);
    assert.equal(pairJson.clientId, 'm365');
    assert.equal(pairJson.companionFile.path, 'mcp-configs/m365/mcp-plugin.json');
    assert.equal(pairJson.companionFile.config.runtimes[0].spec.url, 'https://my-site.workers.dev/mcp');
    const pairText = runCli(['pair', '--client', 'm365', '--url', 'https://my-site.workers.dev']);
    assert.equal(pairText.code, 0);
    assert.ok(pairText.stdout.includes('mcp-configs/m365/mcp-plugin.json'));

    // init --help and bundle --help are read-only and write nothing to cwd.
    const emptyHelpDir = join(tmp, 'empty-cwd');
    mkdirSync(emptyHelpDir, { recursive: true });
    assert.equal(runCli(['init', '--help'], emptyHelpDir).code, 0);
    assert.equal(runCli(['bundle', '-h'], emptyHelpDir).code, 0);
    assert.equal(existsSync(join(emptyHelpDir, '.webseidon')), false);

    // Validation errors for missing flag values, unknown flags, unknown command, and missing file.
    assert.equal(runCli(['bundle', '--out', '--json'], emptyHelpDir).code, 2);
    assert.equal(runCli(['init', '--bogus'], emptyHelpDir).code, 2);
    assert.equal(runCli(['unknown'], emptyHelpDir).code, 2);
    assert.equal(runCli(['harbor', '--file', join(emptyHelpDir, 'missing.json')]).code, 1);

    const zipOut = join(tmp, 'setup.zip');
    const bundle = runCli(['bundle', '--site', 'my-startup-site', '--url', 'https://my-site.workers.dev', '--out', zipOut, '--json']);
    assert.equal(bundle.code, 0, bundle.stderr);
    const bundleJson = JSON.parse(bundle.stdout);
    assert.equal(bundleJson.clientCount, 13);
    assert.ok(existsSync(zipOut));
    assert.equal(readFileSync(zipOut).subarray(0, 2).toString('ascii'), 'PK');

    // Bundle preserves non-PRC .cn storefront URLs (matching init/pair) and rejects PRC_BLOCKED_DOMAINS + subdomains.
    const cnZipOut = join(tmp, 'storefront-cn.zip');
    assert.equal(runCli(['bundle', '--url', 'https://storefront.example.cn', '--out', cnZipOut, '--json']).code, 0);
    assert.equal(runCli(['bundle', '--url', 'https://deepseek.com', '--out', join(tmp, 'blocked.zip'), '--json']).code, 1);
    assert.equal(runCli(['bundle', '--url', 'https://api.deepseek.com', '--out', join(tmp, 'blocked-sub.zip'), '--json']).code, 1);

    // Direct execution of compiled bin/webseidon.js produces zero stray stderr from bundled sub-guards.
    const directHelp = spawnSync(process.execPath, [fileURLToPath(new URL('../bin/webseidon.js', import.meta.url)), '--help'], { encoding: 'utf8' });
    assert.equal(directHelp.status, 0);
    assert.equal(directHelp.stderr, '');
    assert.ok(directHelp.stdout.includes('Usage: webseidon'));

    // Execute compiled bin/webseidon.js via symlink inside simulated node_modules/ over pipe (> 8 KiB JSON).
    const nmBin = join(tmp, 'node_modules', 'webseidon', 'bin', 'webseidon.js');
    mkdirSync(join(tmp, 'node_modules', 'webseidon', 'bin'), { recursive: true });
    writeFileSync(nmBin, readFileSync(fileURLToPath(new URL('../bin/webseidon.js', import.meta.url))));
    const binLink = join(tmp, 'webseidon');
    symlinkSync(nmBin, binLink);
    const helpOut = execFileSync(process.execPath, [binLink, '--help'], { encoding: 'utf8' });
    assert.ok(helpOut.includes('Usage: webseidon'));
    const pipedHarbor = execFileSync(process.execPath, [binLink, 'harbor', '--file', harborPath, '--json'], { encoding: 'utf8' });
    const evalJson = JSON.parse(pipedHarbor);
    assert.equal(evalJson.state.schemaVersion, 2);
    assert.equal(evalJson.voyagePct, 0);
    assert.equal(evalJson.adventures.length, 8);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('pack-artifact builds reproducible source-bound manifest and rejects widened routes or paid bindings', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-pack-'));
  try {
    const siteDir = join(tmp, 'my-site');
    const created = runCli(['create', 'my-site', '--dir', siteDir, '--url', 'https://my-site.example.org', '--json']);
    assert.equal(created.code, 0, created.stderr);

    // Simulate built dist/ output with HTML, _headers, robots, llms, sitemap, SVG, and JSON.
    const distDir = join(siteDir, 'dist');
    mkdirSync(join(distDir, 'assets'), { recursive: true });
    writeFileSync(join(distDir, 'index.html'), '<!doctype html><html><body><h1>Approved Real Site</h1></body></html>');
    writeFileSync(join(distDir, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
    writeFileSync(join(distDir, 'robots.txt'), 'User-agent: *\nAllow: /\n');
    writeFileSync(join(distDir, 'llms.txt'), '# My Site\n');
    writeFileSync(join(distDir, 'llms-full.txt'), '# My Site Full\n');
    writeFileSync(join(distDir, 'sitemap-0.xml'), '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
    writeFileSync(join(distDir, 'assets/app.js'), 'console.log("ok");');
    writeFileSync(join(distDir, 'assets/logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    writeFileSync(join(distDir, 'assets/meta.json'), '{"ok":true}');

    // Commented wrangler.jsonc containing https:// string should parse cleanly.
    const wranglerOrig = JSON.parse(readFileSync(join(siteDir, 'wrangler.jsonc'), 'utf8'));
    writeFileSync(
      join(siteDir, 'wrangler.jsonc'),
      `// Scoped Free-tier config (see https://developers.cloudflare.com)\n/* block comment */\n${JSON.stringify(wranglerOrig, null, 2)}\n`,
    );

    const commitSha = '0123456789abcdef0123456789abcdef01234567';
    const outPath = join(tmp, 'out/artifact.json');
    const pack1 = runCli([
      'pack-artifact',
      '--dir', siteDir,
      '--repo', 'Colorado-Startups/my-site',
      '--branch', 'main',
      '--commit', commitSha,
      '--out', outPath,
      '--json',
    ]);
    assert.equal(pack1.code, 0, pack1.stderr);
    const summary1 = JSON.parse(pack1.stdout);
    assert.equal(summary1.outPath, outPath);
    assert.match(summary1.artifactDigest, /^[0-9a-f]{64}$/);
    assert.match(summary1.headersSha256, /^[0-9a-f]{64}$/);

    const artifact = JSON.parse(readFileSync(outPath, 'utf8'));
    assert.equal(artifact.schemaVersion, 1);
    assert.equal(artifact.source.owner, 'Colorado-Startups');
    assert.equal(artifact.source.repo, 'my-site');
    assert.equal(artifact.source.branch, 'main');
    assert.equal(artifact.source.commitSha, commitSha);
    assert.match(artifact.source.lockfileSha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(artifact.config.runWorkerFirst, ['/mcp', '/api/*']);
    assert.deepEqual(artifact.config.paidBindings, []);
    assert.equal(artifact.mainModule, 'worker.mjs');

    const modPaths = artifact.workerModules.map((m: { path: string }) => m.path);
    assert.deepEqual(modPaths, ['harbor-model.mjs', 'harbor.json', 'mcp-handler.mjs', 'worker.mjs']);
    const workerMod = artifact.workerModules.find((m: { path: string }) => m.path === 'worker.mjs');
    const workerSrc = Buffer.from(workerMod.base64, 'base64').toString('utf8');
    assert.ok(workerSrc.includes("'./harbor.json'"), 'must rewrite ../.webseidon/harbor.json import to ./harbor.json');
    assert.ok(!workerSrc.includes('../.webseidon/harbor.json'));

    const assetPaths = artifact.assets.map((a: { path: string }) => a.path);
    for (const req of ['/_headers', '/assets/app.js', '/assets/logo.svg', '/assets/meta.json', '/index.html', '/llms-full.txt', '/llms.txt', '/robots.txt', '/sitemap-0.xml']) {
      assert.ok(assetPaths.includes(req), `missing asset ${req}`);
    }

    // Reproducible digest on identical input.
    const pack2 = runCli([
      'pack-artifact',
      '--dir', siteDir,
      '--repo', 'Colorado-Startups/my-site',
      '--branch', 'main',
      '--commit', commitSha,
      '--json',
    ]);
    assert.equal(pack2.code, 0, pack2.stderr);
    assert.equal(JSON.parse(pack2.stdout).artifactDigest, summary1.artifactDigest);

    // Changing dist/index.html changes artifactDigest.
    writeFileSync(join(distDir, 'index.html'), '<!doctype html><html><body><h1>Updated Site</h1></body></html>');
    const pack3 = runCli([
      'pack-artifact',
      '--dir', siteDir,
      '--repo', 'Colorado-Startups/my-site',
      '--branch', 'main',
      '--commit', commitSha,
      '--json',
    ]);
    assert.equal(pack3.code, 0, pack3.stderr);
    assert.notEqual(JSON.parse(pack3.stdout).artifactDigest, summary1.artifactDigest);

    // Reject run_worker_first: true and widened globs.
    writeFileSync(join(siteDir, 'wrangler.jsonc'), JSON.stringify({ ...wranglerOrig, assets: { ...wranglerOrig.assets, run_worker_first: true } }));
    assert.equal(runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha]).code, 1);

    writeFileSync(join(siteDir, 'wrangler.jsonc'), JSON.stringify({ ...wranglerOrig, assets: { ...wranglerOrig.assets, run_worker_first: ['/mcp', '/api/*', '/*'] } }));
    assert.equal(runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha]).code, 1);

    // Reject unauthorized paid bindings.
    for (const key of ['r2_buckets', 'd1_databases', 'kv_namespaces', 'durable_objects', 'queues', 'vectorize', 'hyperdrive', 'ai', 'analytics_engine_datasets']) {
      writeFileSync(join(siteDir, 'wrangler.jsonc'), JSON.stringify({ ...wranglerOrig, [key]: [] }));
      const bad = runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha]);
      assert.equal(bad.code, 1, `expected refusal for ${key}`);
      assert.match(bad.stderr, new RegExp(key));
    }

    // Reject bad commit SHA and missing /index.html and symlink inside dist/.
    writeFileSync(join(siteDir, 'wrangler.jsonc'), JSON.stringify(wranglerOrig));
    assert.equal(runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha.toUpperCase()]).code, 1);
    assert.equal(runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', 'abc123']).code, 1);

    symlinkSync(join(siteDir, 'package.json'), join(distDir, 'leak.json'));
    assert.equal(runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha]).code, 1);
    rmSync(join(distDir, 'leak.json'));

    // Reject ./harbor.json vs ../.webseidon/harbor.json collision in both import orders.
    const workerPath = join(siteDir, 'src/worker.mjs');
    const origWorker = readFileSync(workerPath, 'utf8');
    writeFileSync(join(siteDir, 'src/harbor.json'), '{"conflict":true}');
    writeFileSync(workerPath, "import a from './harbor.json' with { type: 'json' };\nimport b from '../.webseidon/harbor.json' with { type: 'json' };\nexport default { fetch() { return new Response(String(!!a && !!b)); } };\n");
    const col1 = runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha]);
    assert.equal(col1.code, 1);
    assert.match(col1.stderr, /Module name collision/);

    writeFileSync(workerPath, "import b from '../.webseidon/harbor.json' with { type: 'json' };\nimport a from './harbor.json' with { type: 'json' };\nexport default { fetch() { return new Response(String(!!a && !!b)); } };\n");
    const col2 = runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha]);
    assert.equal(col2.code, 1);
    assert.match(col2.stderr, /Module name collision/);
    rmSync(join(siteDir, 'src/harbor.json'));
    writeFileSync(workerPath, origWorker);

    rmSync(join(distDir, 'index.html'));
    assert.equal(runCli(['pack-artifact', '--dir', siteDir, '--repo', 'Colorado-Startups/my-site', '--branch', 'main', '--commit', commitSha]).code, 1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
