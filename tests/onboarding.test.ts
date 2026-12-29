import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import {
  CLIENT_DISCLOSURES,
  DESKTOP_CLIENTS,
  ONBOARDING_BOUNDARIES,
  PLUGIN_PREFIX,
  PROVIDER_ONBOARDING,
  WIZARD_STEPS,
  beginProviderAuth,
  buildSetupBundle,
  cancelProviderAuth,
  classifyProviderAuthError,
  completeProviderAuth,
  createOnboardingState,
  createProviderOnboardingIpc,
  denyProviderAuth,
  evaluateOnboardingWizard,
  expireProviderAuth,
  failProviderAuth,
  getClientDisclosure,
  revokeProviderAuth,
  selectAccountPath,
  validateProviderUrl,
} from '../packages/core/index.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

test('provider onboarding state machine handles new, existing, pending, authorized, cancelled, denied, expired, and error', () => {
  const initial = createOnboardingState();
  assert.equal(initial.github.accountPath, 'existing');
  assert.equal(initial.github.status, 'idle');
  assert.equal(initial.cloudflare.accountPath, 'existing');
  assert.equal(initial.cloudflare.status, 'idle');

  const guided = selectAccountPath(initial, 'github', 'new');
  assert.equal(guided.github.accountPath, 'new');
  assert.equal(guided.github.status, 'signup-guided');
  assert.equal(guided.github.verificationUri, null);
  assert.equal(guided.github.userCode, null);

  const pendingGh = beginProviderAuth(guided, 'github', {
    verificationUri: 'https://github.com/login/device',
    userCode: 'ABCD-1234',
  });
  assert.equal(pendingGh.github.status, 'pending');
  assert.equal(pendingGh.github.userCode, 'ABCD-1234');
  assert.match(pendingGh.github.note, /ABCD-1234/);

  const cancelledGh = cancelProviderAuth(pendingGh, 'github');
  assert.equal(cancelledGh.github.status, 'cancelled');
  assert.equal(cancelledGh.github.userCode, null);
  assert.match(cancelledGh.github.note, /No credentials were stored/i);

  const deniedGh = denyProviderAuth(pendingGh, 'github');
  assert.equal(deniedGh.github.status, 'denied');
  assert.equal(deniedGh.github.userCode, null);
  assert.match(deniedGh.github.note, /denied/i);

  const expiredGh = expireProviderAuth(pendingGh, 'github');
  assert.equal(expiredGh.github.status, 'expired');
  assert.equal(expiredGh.github.userCode, null);

  const revokedGh = revokeProviderAuth(completeProviderAuth(pendingGh, 'github', '1 org(s)'), 'github');
  assert.equal(revokedGh.github.status, 'revoked');
  assert.equal(revokedGh.github.summary, null);
  assert.match(revokedGh.github.note, /keychain/i);

  const failedCf = failProviderAuth(initial, 'cloudflare', 'Network unreachable');
  assert.equal(failedCf.cloudflare.status, 'error');
  assert.equal(failedCf.cloudflare.note, 'Network unreachable');

  const authCf = completeProviderAuth(beginProviderAuth(initial, 'cloudflare'), 'cloudflare', '1 account(s)');
  assert.equal(authCf.cloudflare.status, 'authorized');
  assert.equal(authCf.cloudflare.summary, '1 account(s)');
  assert.equal(authCf.cloudflare.verificationUri, null);
  assert.match(authCf.cloudflare.note, /keychain/i);

  const switchedAfterAuth = selectAccountPath(authCf, 'cloudflare', 'new');
  assert.equal(switchedAfterAuth.cloudflare.status, 'authorized');
  assert.equal(switchedAfterAuth.cloudflare.accountPath, 'new');
});

test('validateProviderUrl accepts only official HTTPS provider hosts', () => {
  assert.equal(validateProviderUrl('github', 'https://github.com/signup'), 'https://github.com/signup');
  assert.equal(validateProviderUrl('github', 'https://github.com/login/device'), 'https://github.com/login/device');
  assert.equal(validateProviderUrl('cloudflare', 'https://dash.cloudflare.com/sign-up'), 'https://dash.cloudflare.com/sign-up');
  assert.equal(validateProviderUrl('cloudflare', 'https://dash.cloudflare.com/oauth2/auth'), 'https://dash.cloudflare.com/oauth2/auth');

  for (const bad of [
    '',
    'http://github.com/signup',
    'https://user:pass@github.com/signup',
    'https://evil.example/github.com',
    'https://github.com.evil.example/login/device',
  ]) {
    assert.throws(() => validateProviderUrl('github', bad), bad);
  }
  assert.throws(() => validateProviderUrl('cloudflare', 'https://github.com/login/device'));
  assert.ok(PROVIDER_ONBOARDING.github.consentGuarantees.length >= 4);
  assert.ok(PROVIDER_ONBOARDING.cloudflare.consentGuarantees.length >= 4);
});

test('classifyProviderAuthError maps Cloudflare ConnectError and GitHub device errors accurately', () => {
  assert.equal(classifyProviderAuthError('cloudflare', { kind: 'denied' }).outcome, 'denied');
  assert.equal(classifyProviderAuthError('cloudflare', { kind: 'cancelled' }).outcome, 'cancelled');
  assert.equal(classifyProviderAuthError('cloudflare', { kind: 'timed-out' }).outcome, 'expired');
  assert.equal(classifyProviderAuthError('cloudflare', { kind: 'refused', detail: 'Bad redirect' }).outcome, 'error');
  assert.equal(classifyProviderAuthError('cloudflare', { kind: 'not-configured', detail: 'Missing client ID' }).outcome, 'error');

  assert.equal(classifyProviderAuthError('github', 'GitHub sign-in stopped: access_denied').outcome, 'denied');
  assert.equal(classifyProviderAuthError('github', 'GitHub sign-in stopped: expired_token').outcome, 'expired');
  assert.equal(classifyProviderAuthError('github', 'GitHub Device Flow timed out').outcome, 'expired');
  assert.equal(classifyProviderAuthError('github', 'Sign-in cancelled by user').outcome, 'cancelled');
  assert.equal(classifyProviderAuthError('github', 'Sign-in canceled').outcome, 'cancelled');
  assert.equal(classifyProviderAuthError('github', 'GitHub sign-in was replaced or disconnected').outcome, 'cancelled');
  assert.equal(classifyProviderAuthError('github', 'GitHub HTTP 401: Bad credentials').outcome, 'expired');
  assert.equal(classifyProviderAuthError('cloudflare', 'Cloudflare session expired; reconnect Cloudflare first').outcome, 'expired');
  assert.equal(classifyProviderAuthError('cloudflare', 'Connect Cloudflare first').outcome, 'expired');
  assert.equal(classifyProviderAuthError('github', 'GitHub session revoked').outcome, 'expired');
  assert.equal(classifyProviderAuthError('cloudflare', "Worker 'site-401' already exists on this Cloudflare account.").outcome, 'error');
  assert.equal(classifyProviderAuthError('github', 'GitHub denied repository creation in 401-labs (HTTP 403).').outcome, 'error');
});

test('createOnboardingState strips sensitive keys via Character Kit sanitizePlainData', () => {
  const polluted = {
    github: {
      accountPath: 'new',
      status: 'pending',
      userCode: 'WXYZ-9876',
      password: 'never-keep-password',
      token: 'never-keep-token',
      access_token: 'never-keep-access',
      device_code: 'never-keep-device-code',
      client_secret: 'never-keep-secret',
    },
    cloudflare: {
      accountPath: 'existing',
      status: 'idle',
      verificationUri: 'https://phishing.example/auth',
      cf_api_token: 'never-keep-cf',
    },
  } as unknown as Parameters<typeof createOnboardingState>[0];

  const clean = createOnboardingState(polluted);
  const json = JSON.stringify(clean);
  assert.doesNotMatch(json, /never-keep-/);
  assert.equal(clean.github.userCode, 'WXYZ-9876');
  assert.equal(clean.cloudflare.verificationUri, null);
});

test('evaluateOnboardingWizard and createProviderOnboardingIpc reuse canonical Character Kit plumbing', async () => {
  assert.deepEqual(WIZARD_STEPS, ['connect-ai', 'github', 'cloudflare', 'pairing', 'play']);

  const guidedOnly = selectAccountPath(createOnboardingState(), 'github', 'new');
  const wizard = evaluateOnboardingWizard(guidedOnly, { selectedClient: 'claude' });
  assert.equal(wizard.progress.completedCount, 1);
  assert.equal(wizard.progress.currentStep, 'cloudflare');
  assert.equal(wizard.progress.githubEnabled, false);
  assert.equal(wizard.progress.steps.find((s) => s.id === 'github'), undefined);
  assert.equal(wizard.progress.steps.find((s) => s.id === 'cloudflare')?.completed, false);
  assert.equal(wizard.progress.steps.find((s) => s.id === 'pairing')?.completed, false);

  const calls: Array<{ cmd: string; args?: Record<string, unknown> }> = [];
  const ipc = createProviderOnboardingIpc({
    invoke: async (cmd, args) => {
      calls.push({ cmd, args });
      return { ok: true } as never;
    },
  });
  await ipc.cfConnect();
  await ipc.cfDisconnect();
  await ipc.cfAccounts();
  await ipc.ghDeviceStart();
  await ipc.ghDevicePoll();
  await ipc.ghDisconnect();
  await ipc.ghOrgs();
  await ipc.saveDownload('harbor.json', new Uint8Array([1, 2, 3]));
  assert.equal(PLUGIN_PREFIX, 'plugin:character-kit|');
  assert.deepEqual(
    calls.map((c) => c.cmd),
    [
      'plugin:character-kit|cf_connect',
      'plugin:character-kit|cf_disconnect',
      'plugin:character-kit|cf_accounts',
      'plugin:character-kit|gh_device_start',
      'plugin:character-kit|gh_device_poll',
      'plugin:character-kit|gh_disconnect',
      'plugin:character-kit|gh_orgs',
      'plugin:character-kit|save_download',
    ],
  );
  assert.deepEqual(calls.find((c) => c.cmd === 'plugin:character-kit|gh_device_poll')?.args, {});
});

test('all 13 desktop clients carry honest untested-export, subscription, and OpenAI policy disclosures', () => {
  assert.equal(CLIENT_DISCLOSURES.length, DESKTOP_CLIENTS.length);
  assert.ok(CLIENT_DISCLOSURES.length >= 13);
  for (const client of DESKTOP_CLIENTS) {
    const info = getClientDisclosure(client.id);
    assert.equal(info.clientId, client.id);
    assert.equal(info.verificationStatus, 'untested-export');
    assert.match(info.verificationLabel, /untested/i);
    assert.ok(info.subscriptionLabel.length > 20, `${client.id} missing subscription disclosure`);
    assert.equal(info.directMcpRequired, true);
  }
  const chatgpt = getClientDisclosure('chatgpt');
  assert.match(chatgpt.directoryPolicyNote ?? '', /Persona/i);
  assert.match(chatgpt.directoryPolicyNote ?? '', /declined/i);
  assert.match(chatgpt.directoryPolicyNote ?? '', /\/mcp/);
  assert.match(ONBOARDING_BOUNDARIES.noPasswords, /passwords/i);
  assert.match(ONBOARDING_BOUNDARIES.noCloudSyncPromise, /no optional cloud sync/i);
  assert.match(ONBOARDING_BOUNDARIES.noRuntimeNode, /Node\.js/i);
});

test('setup ZIP guide, README, HTML, and browser bundles stay honest, CSP-safe, and within startup budget', () => {
  const zipText = new TextDecoder().decode(
    buildSetupBundle({ siteName: 'onboarding-check', workersUrl: 'https://onboarding-check.workers.dev' }),
  );
  assert.match(zipText, /Untested MCP Config Exports/);
  assert.match(zipText, /separate account or subscription/i);
  assert.match(zipText, /identity\/Persona-based OpenAI directory submission is declined/i);

  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  assert.doesNotMatch(readme, /Org Persona verification `In progress`/);
  assert.match(readme, /Declined by owner policy/);

  const html = readFileSync(join(ROOT, 'game/public/index.html'), 'utf8');
  assert.doesNotMatch(html, /type="password"/i);
  assert.ok(html.includes('id="clientDisclosure"'));
  assert.ok(html.includes('id="providerOnboarding"'));
  assert.match(html, /Untested Exports/);

  const onboardingJs = readFileSync(join(ROOT, 'game/public/onboarding.js'), 'utf8');
  const bridgeJs = readFileSync(join(ROOT, 'game/public/desktop-bridge.js'), 'utf8');
  assert.doesNotMatch(onboardingJs, /from["']node:/);
  assert.doesNotMatch(bridgeJs, /from["']node:/);
  assert.doesNotMatch(onboardingJs, /create-zip|node:zlib/);

  const startupGzip = ['game/public/app.js', 'game/public/quests.js', 'game/public/harbor-model.mjs']
    .reduce((sum, rel) => sum + gzipSync(readFileSync(join(ROOT, rel))).byteLength, 0);
  assert.ok(startupGzip <= 15_360, `Startup JS gzip ${startupGzip} exceeds 15,360 B budget`);
});
