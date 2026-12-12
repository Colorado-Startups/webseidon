import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { runCli } from '../packages/cli/index.ts';

test('webseidon CLI scaffolds harbor.json, pairs 13 clients, writes setup ZIP, and evaluates harbor state', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-cli-'));
  try {
    const init = runCli(['init', 'My Startup Site', '--dir', tmp, '--url', 'https://my-site.workers.dev', '--json']);
    assert.equal(init.code, 0, init.stderr);
    const initJson = JSON.parse(init.stdout);
    assert.equal(initJson.siteName, 'my-startup-site');
    assert.equal(initJson.clientsSupported, 13);
    const harborPath = join(tmp, '.webseidon', 'harbor.json');
    assert.ok(existsSync(harborPath));

    const pair = runCli(['pair', '--client', 'm365', '--url', 'https://my-site.workers.dev', '--json']);
    assert.equal(pair.code, 0, pair.stderr);
    const pairJson = JSON.parse(pair.stdout);
    assert.equal(pairJson.clientId, 'm365');
    assert.equal(pairJson.endpoint, 'https://my-site.workers.dev/mcp');

    const zipOut = join(tmp, 'setup.zip');
    const bundle = runCli(['bundle', '--site', 'my-startup-site', '--url', 'https://my-site.workers.dev', '--out', zipOut, '--json']);
    assert.equal(bundle.code, 0, bundle.stderr);
    const bundleJson = JSON.parse(bundle.stdout);
    assert.equal(bundleJson.clientCount, 13);
    assert.ok(existsSync(zipOut));
    assert.equal(readFileSync(zipOut).subarray(0, 2).toString('ascii'), 'PK');

    const evalRes = runCli(['harbor', '--file', harborPath, '--json']);
    assert.equal(evalRes.code, 0, evalRes.stderr);
    const evalJson = JSON.parse(evalRes.stdout);
    assert.equal(evalJson.state.schemaVersion, 2);
    assert.equal(evalJson.voyagePct, 20);
    assert.equal(evalJson.adventures.length, 8);

    // Verify compiled bin/webseidon.js executes cleanly inside a simulated node_modules/ directory on Node 26.
    const nmBin = join(tmp, 'node_modules', 'webseidon', 'bin', 'webseidon.js');
    mkdirSync(join(tmp, 'node_modules', 'webseidon', 'bin'), { recursive: true });
    writeFileSync(nmBin, readFileSync(fileURLToPath(new URL('../bin/webseidon.js', import.meta.url))));
    const helpOut = execFileSync(process.execPath, [nmBin, '--help'], { encoding: 'utf8' });
    assert.ok(helpOut.includes('Usage: webseidon'));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
