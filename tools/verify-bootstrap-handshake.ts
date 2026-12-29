#!/usr/bin/env node
/**
 * Reproducible reference-client bootstrap handshake proof harness for Webseidon /mcp.
 * Usage:
 *   node tools/verify-bootstrap-handshake.ts --local-server [--client opencode|claude] [--model <id>]
 *   node tools/verify-bootstrap-handshake.ts --live [--client opencode|claude] [--model <id>]
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildMcpSnippet } from '../packages/core/clients.ts';
import { evaluateHarbor } from '../packages/core/harbor-model.ts';
import {
  DEFAULT_BOOTSTRAP_MCP_ENDPOINT,
  PAIRING_TOOL_NAME,
  cancelPairingSession,
  createPairingSession,
  expirePairingSession,
  rejectNonProofAction,
  verifyPairingHandshakeReceipt,
  type BootstrapHandshakeReceipt,
  type PairingSession,
} from '../packages/mcp-worker/pairing.ts';

interface WorkerLike {
  fetch(request: Request): Promise<Response>;
}

type SupportedReferenceClient = 'opencode' | 'claude';

const MAX_BODY_BYTES = 1_048_576;
const DEFAULT_OPENCODE_MODEL = 'opencode/big-pickle';
const PRC_MODEL_RE = /\b(deepseek|qwen|ernie|kimi|moonshot|zhipu|minimax|doubao|baichuan|mimo|01\.ai)\b/i;

function parseArgs(argv: readonly string[]): {
  mode: 'local' | 'live';
  client: SupportedReferenceClient;
  model: string | null;
} {
  const isLive = argv.includes('--live');
  const isLocal = argv.includes('--local-server');
  if (isLive === isLocal) {
    throw new Error('Pass exactly one of --local-server or --live.');
  }
  let client = 'opencode';
  const clientIdx = argv.indexOf('--client');
  if (clientIdx >= 0) {
    const value = argv[clientIdx + 1];
    if (!value || value.startsWith('--')) throw new Error('--client requires a value.');
    client = value.trim().toLowerCase();
  }
  if (client !== 'opencode' && client !== 'claude') {
    throw new Error(`Unsupported reference client "${client}". Supported: opencode, claude.`);
  }
  let model: string | null = null;
  const modelIdx = argv.indexOf('--model');
  if (modelIdx >= 0) {
    const value = argv[modelIdx + 1];
    if (!value || value.startsWith('--')) throw new Error('--model requires a value.');
    model = value.trim();
    if (PRC_MODEL_RE.test(model)) {
      throw new Error(`Refusing PRC-hosted model "${model}" per Webseidon data-sovereignty policy.`);
    }
  }
  return { mode: isLive ? 'live' : 'local', client, model };
}

function buildSanitizedEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.GEMINI_API_KEY;
  delete env.OPENAI_API_KEY;
  return env;
}

function detectClientVersion(client: SupportedReferenceClient, env: NodeJS.ProcessEnv): string {
  const raw = execFileSync(client, ['--version'], { env, encoding: 'utf8' }).trim();
  const match = raw.match(/\bv?(\d+\.\d+\.\d+(?:-[A-Za-z0-9.]+)?)\b/);
  return match ? match[1] : raw.slice(0, 48);
}

async function startLocalBootstrapServer(): Promise<{ server: Server; origin: string; endpoint: string }> {
  const workerUrl = new URL('../game/src/worker.js', import.meta.url).href;
  const worker = ((await import(workerUrl)) as { default: WorkerLike }).default;
  const server = createServer((req, res) => {
    void (async () => {
      try {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          size += buf.byteLength;
          if (size > MAX_BODY_BYTES) {
            res.writeHead(413, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ error: 'Payload too large' }));
            return;
          }
          chunks.push(buf);
        }
        const host = req.headers.host ?? '127.0.0.1';
        const url = `http://${host}${req.url ?? '/'}`;
        const headers = new Headers();
        for (const [key, val] of Object.entries(req.headers)) {
          if (val === undefined) continue;
          if (Array.isArray(val)) for (const v of val) headers.append(key, v);
          else headers.set(key, val);
        }
        const method = req.method ?? 'GET';
        const init: RequestInit = { method, headers };
        if (method !== 'GET' && method !== 'HEAD' && chunks.length > 0) {
          init.body = Buffer.concat(chunks);
        }
        const workerRes = await worker.fetch(new Request(url, init));
        const resHeaders: Record<string, string> = {};
        workerRes.headers.forEach((v, k) => {
          resHeaders[k] = v;
        });
        const body = Buffer.from(await workerRes.arrayBuffer());
        res.writeHead(workerRes.status, resHeaders);
        res.end(body);
      } catch (err) {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Local server error' }));
      }
    })();
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    server.close();
    throw new Error('Failed to bind ephemeral loopback port.');
  }
  const origin = `http://127.0.0.1:${addr.port}`;
  return { server, origin, endpoint: `${origin}/mcp` };
}

function findReceiptInValue(value: unknown, depth = 0): BootstrapHandshakeReceipt | null {
  if (depth > 8 || value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const found = findReceiptInValue(parsed, depth + 1);
      if (found) return found;
    } catch {
      // Check fenced code blocks or embedded JSON objects below
    }
    for (const m of trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) {
      const found = findReceiptInValue(m[1], depth + 1);
      if (found) return found;
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace && (firstBrace > 0 || lastBrace < trimmed.length - 1)) {
      const found = findReceiptInValue(trimmed.slice(firstBrace, lastBrace + 1), depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findReceiptInValue(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    if (rec.kind === 'bootstrap-handshake-receipt') {
      return value as BootstrapHandshakeReceipt;
    }
    for (const key of ['result', 'output', 'text', 'content', 'part', 'state', 'tool_result', 'data']) {
      if (key in rec) {
        const found = findReceiptInValue(rec[key], depth + 1);
        if (found) return found;
      }
    }
    for (const [key, entry] of Object.entries(rec)) {
      if (['result', 'output', 'text', 'content', 'part', 'state', 'tool_result', 'data'].includes(key)) continue;
      const found = findReceiptInValue(entry, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function extractJsonReceipt(text: string): BootstrapHandshakeReceipt {
  const direct = findReceiptInValue(text);
  if (direct) return direct;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const found = findReceiptInValue(trimmed);
    if (found) return found;
  }
  throw new Error('Could not find a bootstrap-handshake-receipt JSON object in client output.');
}

async function runNegativeChecks(
  endpoint: string,
  session: PairingSession,
  receipt: BootstrapHandshakeReceipt,
  allowLoopbackHttp: boolean,
): Promise<Record<string, string | boolean | number>> {
  const curlRes = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'curl/8.7.1' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 901,
      method: 'tools/call',
      params: {
        name: PAIRING_TOOL_NAME,
        arguments: {
          sessionId: session.sessionId,
          nonce: session.nonce,
          client: receipt.client.id,
          clientVersion: receipt.client.reportedVersion,
          clientOs: receipt.client.reportedOs,
          expectedEndpoint: endpoint,
        },
      },
    }),
  });
  const curlJson = (await curlRes.json()) as { error?: { code?: number } };
  assert.equal(curlRes.status, 400, `Expected curl User-Agent rejection HTTP 400, got ${curlRes.status}`);
  assert.equal(curlJson.error?.code, -32602, 'Expected JSON-RPC -32602 for curl User-Agent');

  const pingNonProof = rejectNonProofAction(session, 'ping-only');
  assert.equal(pingNonProof.earnsPairingProof, false);
  const listNonProof = rejectNonProofAction(session, 'tools-list-only');
  assert.equal(listNonProof.earnsPairingProof, false);

  const cancelled = cancelPairingSession(session);
  const cancelCheck = await verifyPairingHandshakeReceipt(cancelled, receipt, { allowLoopbackHttp });
  assert.equal(cancelCheck.accepted, false);
  assert.equal(cancelCheck.reason, 'session_cancelled');

  const expired = expirePairingSession(session, Date.now(), true);
  const expireCheck = await verifyPairingHandshakeReceipt(expired, receipt, { allowLoopbackHttp });
  assert.equal(expireCheck.accepted, false);
  assert.equal(expireCheck.reason, 'session_expired');

  const wrongSession = createPairingSession({
    expectedEndpoint: endpoint,
    expectedClientId: receipt.client.id,
    nowMs: Date.parse(session.createdAtIso),
    allowLoopbackHttp,
  });
  const wrongSessionCheck = await verifyPairingHandshakeReceipt(wrongSession, receipt, { allowLoopbackHttp });
  assert.equal(wrongSessionCheck.accepted, false);
  assert.equal(wrongSessionCheck.reason, 'session_mismatch');

  const wrongNonceSession: PairingSession = { ...session, nonce: 'f'.repeat(32) };
  const wrongNonceCheck = await verifyPairingHandshakeReceipt(wrongNonceSession, receipt, { allowLoopbackHttp });
  assert.equal(wrongNonceCheck.accepted, false);
  assert.equal(wrongNonceCheck.reason, 'nonce_mismatch');

  return {
    curlRejectedHttpStatus: curlRes.status,
    curlRejectedRpcCode: curlJson.error?.code ?? 0,
    pingNonProof: pingNonProof.earnsPairingProof,
    toolsListNonProof: listNonProof.earnsPairingProof,
    cancelledReason: cancelCheck.reason,
    expiredReason: expireCheck.reason,
    wrongSessionReason: wrongSessionCheck.reason,
    wrongNonceReason: wrongNonceCheck.reason,
  };
}

function redactLocalPaths(value: string): string {
  return value.replace(/\/Users\/[^/\s"']+/g, '<home>').replace(/\/home\/[^/\s"']+/g, '<home>');
}

function runCommandAsync(
  command: string,
  args: readonly string[],
  opts: { cwd?: string; env: NodeJS.ProcessEnv; timeoutMs: number },
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: opts.cwd,
      env: opts.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        child.kill('SIGTERM');
      }
    }, opts.timeoutMs);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.once('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ status: code, stdout, stderr });
      }
    });
  });
}

async function main(): Promise<void> {
  const { mode, client, model } = parseArgs(process.argv.slice(2));
  const env = buildSanitizedEnv();
  const clientVersion = detectClientVersion(client, env);
  const clientOs = `${process.platform}-${process.arch}`;
  const allowLoopbackHttp = mode === 'local';
  const activeModel = client === 'opencode' ? (model ?? DEFAULT_OPENCODE_MODEL) : model;

  let server: Server | null = null;
  let tmpDir: string | null = null;
  try {
    let origin = new URL(DEFAULT_BOOTSTRAP_MCP_ENDPOINT).origin;
    let endpoint = DEFAULT_BOOTSTRAP_MCP_ENDPOINT;
    if (mode === 'local') {
      const started = await startLocalBootstrapServer();
      server = started.server;
      origin = started.origin;
      endpoint = started.endpoint;
    }

    const session = createPairingSession({
      expectedEndpoint: endpoint,
      expectedClientId: client,
      allowLoopbackHttp,
      requireBootstrapMode: true,
    });

    tmpDir = mkdtempSync(join(tmpdir(), 'webseidon-handshake-'));
    const snippet = buildMcpSnippet(origin, client);

    const prompt = [
      `Call the connected MCP tool "${PAIRING_TOOL_NAME}" on the "webseidon" MCP server with exactly these arguments (do not use curl, fetch, or shell commands):`,
      JSON.stringify({
        sessionId: session.sessionId,
        nonce: session.nonce,
        client,
        clientVersion,
        clientOs,
        expectedEndpoint: endpoint,
      }),
      'Output only the raw JSON receipt returned by the tool, with no prose and no markdown fences.',
    ].join('\n');

    let run: { status: number | null; stdout: string; stderr: string };
    if (client === 'opencode') {
      const opencodeConfigPath = join(tmpDir, 'opencode.json');
      writeFileSync(opencodeConfigPath, JSON.stringify(snippet.config, null, 2), 'utf8');
      run = await runCommandAsync(
        'opencode',
        ['run', '--archived', '--auto', '--format', 'json', '-m', activeModel ?? DEFAULT_OPENCODE_MODEL, prompt],
        {
          cwd: tmpDir,
          env: { ...env, OPENCODE_CONFIG: opencodeConfigPath },
          timeoutMs: 120_000,
        },
      );
    } else {
      const mcpConfigPath = join(tmpDir, 'mcp.json');
      writeFileSync(mcpConfigPath, JSON.stringify(snippet.config, null, 2), 'utf8');
      run = await runCommandAsync(
        'claude',
        [
          '-p',
          '--strict-mcp-config',
          '--mcp-config',
          mcpConfigPath,
          '--allowedTools',
          `mcp__webseidon__${PAIRING_TOOL_NAME}`,
          '--permission-mode',
          'dontAsk',
          '--no-session-persistence',
          '--output-format',
          'json',
          ...(activeModel ? ['--model', activeModel] : []),
          prompt,
        ],
        { env, timeoutMs: 120_000 },
      );
    }

    const stdout = run.stdout;
    const stderr = run.stderr;
    if (run.status !== 0) {
      throw new Error(
        `Reference client "${client}" exited with status ${run.status}: ${redactLocalPaths((stderr || stdout).slice(0, 800))}`,
      );
    }

    const receipt = extractJsonReceipt(stdout);
    const verified = await verifyPairingHandshakeReceipt(session, receipt, {
      allowLoopbackHttp,
      requireInitializeSession: true,
    });
    if (!verified.accepted) {
      throw new Error(`Handshake receipt rejected (${verified.reason}): ${verified.detail}`);
    }

    const harborEv = evaluateHarbor({ nodeEvidence: verified.nodeEvidence });
    assert.deepEqual(harborEv.verifiedNodes, ['node-ai']);
    assert.equal(harborEv.verifiedVoyagePct, 20);

    const negativeChecks = await runNegativeChecks(endpoint, session, verified.receipt, allowLoopbackHttp);

    const report = {
      mode,
      accepted: true,
      client: verified.receipt.client.id,
      clientVersion: verified.receipt.client.reportedVersion,
      clientOs: verified.receipt.client.reportedOs,
      ...(activeModel ? { model: activeModel } : {}),
      initializeObserved: verified.receipt.initializeObserved,
      initializeClientName: verified.receipt.client.initializeClientName,
      initializeClientVersion: verified.receipt.client.initializeClientVersion,
      endpoint: verified.receipt.endpoint,
      bootstrapMode: verified.receipt.bootstrapMode,
      transportSecurity: verified.receipt.transportSecurity,
      identityAssurance: verified.receipt.identityAssurance,
      cryptographicClientIdentity: verified.receipt.cryptographicClientIdentity,
      mcpProtocolVersion: verified.receipt.mcpProtocolVersion,
      receivedAtIso: verified.receipt.receivedAtIso,
      sessionId: verified.receipt.sessionId,
      receiptDigest: verified.receipt.receiptDigest,
      harborVerifiedNodes: harborEv.verifiedNodes,
      harborVoyagePct: harborEv.verifiedVoyagePct,
      negativeChecksPassed: true,
      negativeChecks,
    };
    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server?.close(() => resolve()));
    }
  }
}

const isEntry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isEntry) {
  main().catch((err) => {
    console.error(redactLocalPaths(err instanceof Error ? err.message : String(err)));
    process.exit(1);
  });
}
