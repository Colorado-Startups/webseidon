import assert from 'node:assert/strict';
import { test } from 'node:test';

import { evaluateWizardProgress, isStepComplete } from '@colorado-startups/character-kit/app';

import { evaluateHarbor, exportHarborSnapshot } from '../packages/core/harbor-model.ts';
import { evaluateOnboardingWizard, createOnboardingState } from '../packages/core/onboarding.ts';
import { buildSetupBundle } from '../packages/core/zip.ts';
import {
  DEFAULT_BOOTSTRAP_MCP_ENDPOINT,
  IDENTITY_ASSURANCE_SELF_REPORTED,
  IDENTITY_CAVEAT,
  NON_PROOF_ACTIONS,
  PAIRING_TOOL_NAME,
  cancelPairingSession,
  computeHandshakeReceiptDigest,
  createPairingSession,
  decodeMcpSessionId,
  expirePairingSession,
  rejectNonProofAction,
  verifyPairingHandshakeReceipt,
  type BootstrapHandshakeReceipt,
  type PairingSession,
} from '../packages/mcp-worker/pairing.ts';
type WorkerFetcher = { fetch: (req: Request) => Promise<Response> };
const gameWorker = (
  (await import(new URL('../game/src/worker.js', import.meta.url).href)) as { default: WorkerFetcher }
).default;
const starterWorker = (
  (await import(new URL('../starter/src/worker.mjs', import.meta.url).href)) as { default: WorkerFetcher }
).default;

const BOOTSTRAP_ORIGIN = 'https://webseidon-game.coloradostartups.workers.dev';
const BOOTSTRAP_ENDPOINT = `${BOOTSTRAP_ORIGIN}/mcp`;

async function performHandshakeCall(
  worker: { fetch: (req: Request) => Promise<Response> },
  endpoint: string,
  session: PairingSession,
  overrides: {
    userAgent?: string;
    client?: string;
    clientVersion?: string;
    clientOs?: string;
    initClientInfo?: { name: string; version: string };
    skipInitialize?: boolean;
    expectedEndpoint?: string;
  } = {},
): Promise<{ status: number; json: Record<string, unknown>; mcpSessionId: string | null }> {
  let mcpSessionId: string | null = null;
  if (!overrides.skipInitialize) {
    const initRes = await worker.fetch(
      new Request(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-06-18',
            clientInfo: overrides.initClientInfo ?? { name: 'claude-code', version: '2.1.358' },
          },
        }),
      }),
    );
    assert.equal(initRes.status, 200);
    mcpSessionId = initRes.headers.get('mcp-session-id');
    assert.ok(mcpSessionId && decodeMcpSessionId(mcpSessionId), 'Expected valid Mcp-Session-Id from initialize');
  }

  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (mcpSessionId) headers['mcp-session-id'] = mcpSessionId;
  if (overrides.userAgent) headers['user-agent'] = overrides.userAgent;

  const callRes = await worker.fetch(
    new Request(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: PAIRING_TOOL_NAME,
          arguments: {
            sessionId: session.sessionId,
            nonce: session.nonce,
            client: overrides.client ?? 'claude',
            clientVersion: overrides.clientVersion ?? '2.1.358',
            clientOs: overrides.clientOs ?? 'darwin-arm64',
            ...(overrides.expectedEndpoint !== undefined ? { expectedEndpoint: overrides.expectedEndpoint } : { expectedEndpoint: endpoint }),
          },
        },
      }),
    }),
  );
  const json = (await callRes.json()) as Record<string, unknown>;
  return { status: callRes.status, json, mcpSessionId };
}

function receiptFromRpc(json: Record<string, unknown>): BootstrapHandshakeReceipt {
  const result = json.result as { content: Array<{ text: string }> };
  return JSON.parse(result.content[0].text) as BootstrapHandshakeReceipt;
}

test('bootstrap handshake succeeds on shared HTTPS /mcp with self-reported identity caveat', async () => {
  const session = createPairingSession({
    expectedEndpoint: DEFAULT_BOOTSTRAP_MCP_ENDPOINT,
    expectedClientId: 'claude',
  });
  assert.equal(session.status, 'pending');
  assert.equal(session.expectedEndpoint, BOOTSTRAP_ENDPOINT);

  const call = await performHandshakeCall(gameWorker, BOOTSTRAP_ENDPOINT, session);
  assert.equal(call.status, 200);
  const receipt = receiptFromRpc(call.json);
  assert.equal(receipt.bootstrapMode, true);
  assert.equal(receipt.transportSecurity, 'https');
  assert.equal(receipt.endpoint, BOOTSTRAP_ENDPOINT);
  assert.equal(receipt.initializeObserved, true);
  assert.equal(receipt.client.id, 'claude');
  assert.equal(receipt.client.reportedVersion, '2.1.358');
  assert.equal(receipt.client.reportedOs, 'darwin-arm64');
  assert.equal(receipt.client.initializeClientName, 'claude-code');
  assert.equal(receipt.client.initializeClientVersion, '2.1.358');
  assert.equal(receipt.identityAssurance, IDENTITY_ASSURANCE_SELF_REPORTED);
  assert.equal(receipt.cryptographicClientIdentity, false);
  assert.equal(receipt.caveat, IDENTITY_CAVEAT);

  const verified = await verifyPairingHandshakeReceipt(session, receipt);
  assert.equal(verified.accepted, true);
  if (!verified.accepted) return;

  assert.equal(verified.session.status, 'verified');
  const harborEv = evaluateHarbor({ nodeEvidence: verified.nodeEvidence });
  assert.deepEqual(harborEv.verifiedNodes, ['node-ai']);
  assert.equal(harborEv.verifiedVoyagePct, 20);

  const snap = exportHarborSnapshot({ nodeEvidence: verified.nodeEvidence });
  assert.deepEqual(snap.completedNodes, ['node-ai']);
  assert.equal('nodeEvidence' in snap, false);

  const wiz = evaluateOnboardingWizard(createOnboardingState(), { selectedClient: 'claude' });
  assert.equal(isStepComplete(wiz.wizardState, 'pairing'), false);
  const pairedWizard = {
    ...wiz.wizardState,
    pairing: {
      verifiedClients: [...verified.wizardPairing.verifiedClients],
      verifiedAt: verified.wizardPairing.verifiedAt,
    },
  };
  assert.equal(isStepComplete(pairedWizard, 'pairing'), true);
  assert.equal(evaluateWizardProgress(pairedWizard).steps.find((s) => s.id === 'pairing')?.completed, true);

  // Replay of an already-consumed session must fail closed
  const replay = await verifyPairingHandshakeReceipt(verified.session, receipt);
  assert.equal(replay.accepted, false);
  assert.equal(replay.reason, 'session_already_used');
});

test('curl, ZIP export, provider login, URL attachment, and non-tool MCP probes earn zero pairing proof', async () => {
  const session = createPairingSession({ expectedEndpoint: BOOTSTRAP_ENDPOINT, expectedClientId: 'claude' });

  for (const ua of ['curl/8.7.1', 'Wget/1.21.4', 'HTTPie/3.2.2', 'python-requests/2.32.0']) {
    const curlCall = await performHandshakeCall(gameWorker, BOOTSTRAP_ENDPOINT, session, { userAgent: ua });
    assert.equal(curlCall.status, 400, `Expected 400 for ${ua}`);
    assert.equal((curlCall.json.error as { code: number }).code, -32602);
  }

  const probeClientCall = await performHandshakeCall(gameWorker, BOOTSTRAP_ENDPOINT, session, {
    initClientInfo: { name: 'curl', version: '8.7.1' },
  });
  assert.equal(probeClientCall.status, 400);
  assert.equal((probeClientCall.json.error as { code: number }).code, -32602);

  for (const action of NON_PROOF_ACTIONS) {
    const denied = rejectNonProofAction(session, action);
    assert.equal(denied.accepted, false);
    assert.equal(denied.earnsPairingProof, false);
    assert.equal(denied.session.status, 'pending');
  }

  // Non-tool-call MCP requests alone earn zero proof
  for (const method of ['ping', 'tools/list']) {
    const res = await gameWorker.fetch(
      new Request(BOOTSTRAP_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 5, method }),
      }),
    );
    assert.equal(res.status, 200);
  }

  // ZIP export earns zero proof
  const zipBytes = buildSetupBundle({ siteName: 'zero-proof', workersUrl: BOOTSTRAP_ORIGIN });
  assert.ok(zipBytes.byteLength > 100);
  assert.deepEqual(evaluateHarbor({}).verifiedNodes, []);
  assert.equal(evaluateHarbor({}).voyagePct, 0);

  // Provider OAuth login and URL attachment never satisfy node-ai
  const providerOnly = evaluateHarbor({
    workersUrl: 'https://attached-site.example.org',
    nodeEvidence: {
      'node-github': { verifiedAtIso: '2026-12-28T12:00:00Z', source: 'github-oauth' },
      'node-cloudflare': { verifiedAtIso: '2026-12-28T12:01:00Z', source: 'cloudflare-oauth' },
      'node-ai': { verifiedAtIso: '2026-12-28T12:02:00Z', source: 'github-oauth' },
    },
  });
  assert.deepEqual(providerOnly.verifiedNodes, ['node-github', 'node-cloudflare']);
  assert.equal(providerOnly.verifiedNodes.includes('node-ai'), false);
});

test('cancellation, expiry, wrong-session, site-bound, forged identity, and tampered receipts fail closed', async () => {
  const session = createPairingSession({ expectedEndpoint: BOOTSTRAP_ENDPOINT, expectedClientId: 'claude' });
  const call = await performHandshakeCall(gameWorker, BOOTSTRAP_ENDPOINT, session);
  assert.equal(call.status, 200);
  const receipt = receiptFromRpc(call.json);

  const cancelled = cancelPairingSession(session);
  const cancelRes = await verifyPairingHandshakeReceipt(cancelled, receipt);
  assert.equal(cancelRes.accepted, false);
  assert.equal(cancelRes.reason, 'session_cancelled');

  const expired = expirePairingSession(session, Date.now(), true);
  const expireRes = await verifyPairingHandshakeReceipt(expired, receipt);
  assert.equal(expireRes.accepted, false);
  assert.equal(expireRes.reason, 'session_expired');

  const pastNowRes = await verifyPairingHandshakeReceipt(session, receipt, {
    nowMs: Date.parse(session.expiresAtIso) + 10_000,
  });
  assert.equal(pastNowRes.accepted, false);
  assert.equal(pastNowRes.reason, 'session_expired');

  const futureReceiptBase: Omit<BootstrapHandshakeReceipt, 'receiptDigest'> = {
    schemaVersion: 1,
    kind: 'bootstrap-handshake-receipt',
    bootstrapMode: receipt.bootstrapMode,
    transportSecurity: receipt.transportSecurity,
    sessionId: receipt.sessionId,
    nonce: receipt.nonce,
    endpoint: receipt.endpoint,
    toolName: receipt.toolName,
    mcpProtocolVersion: receipt.mcpProtocolVersion,
    mcpSessionId: receipt.mcpSessionId,
    initializeObserved: receipt.initializeObserved,
    receivedAtIso: new Date(Date.parse(receipt.receivedAtIso) + 60_000).toISOString(),
    client: receipt.client,
    identityAssurance: receipt.identityAssurance,
    cryptographicClientIdentity: receipt.cryptographicClientIdentity,
    caveat: receipt.caveat,
    nonProofReminders: receipt.nonProofReminders,
  };
  const futureReceipt: BootstrapHandshakeReceipt = {
    ...futureReceiptBase,
    receiptDigest: await computeHandshakeReceiptDigest(futureReceiptBase),
  };
  const futureRes = await verifyPairingHandshakeReceipt(session, futureReceipt);
  assert.equal(futureRes.accepted, false);
  assert.equal(futureRes.reason, 'future_timestamp');

  const wrongSession = createPairingSession({ expectedEndpoint: BOOTSTRAP_ENDPOINT, expectedClientId: 'claude' });
  const wrongSessionRes = await verifyPairingHandshakeReceipt(wrongSession, receipt);
  assert.equal(wrongSessionRes.accepted, false);
  assert.equal(wrongSessionRes.reason, 'session_mismatch');

  const wrongNonceRes = await verifyPairingHandshakeReceipt({ ...session, nonce: 'a'.repeat(32) }, receipt);
  assert.equal(wrongNonceRes.accepted, false);
  assert.equal(wrongNonceRes.reason, 'nonce_mismatch');

  const wrongEndpointRes = await verifyPairingHandshakeReceipt(
    { ...session, expectedEndpoint: 'https://other.example.org/mcp' },
    receipt,
  );
  assert.equal(wrongEndpointRes.accepted, false);
  assert.equal(wrongEndpointRes.reason, 'endpoint_mismatch');

  const wrongClientRes = await verifyPairingHandshakeReceipt(
    { ...session, expectedClientId: 'opencode' },
    receipt,
  );
  assert.equal(wrongClientRes.accepted, false);
  assert.equal(wrongClientRes.reason, 'client_mismatch');

  // Claiming cryptographic client identity from a self-reported receipt must be rejected
  const forgedIdentity = { ...receipt, cryptographicClientIdentity: true };
  const forgedRes = await verifyPairingHandshakeReceipt(session, forgedIdentity);
  assert.equal(forgedRes.accepted, false);
  assert.equal(forgedRes.reason, 'invalid_identity_claim');

  // Forged caveat text even with recomputed SHA-256 must be rejected
  const forgedCaveatBase: Omit<BootstrapHandshakeReceipt, 'receiptDigest'> = {
    schemaVersion: 1,
    kind: 'bootstrap-handshake-receipt',
    bootstrapMode: receipt.bootstrapMode,
    transportSecurity: receipt.transportSecurity,
    sessionId: receipt.sessionId,
    nonce: receipt.nonce,
    endpoint: receipt.endpoint,
    toolName: receipt.toolName,
    mcpProtocolVersion: receipt.mcpProtocolVersion,
    mcpSessionId: receipt.mcpSessionId,
    initializeObserved: receipt.initializeObserved,
    receivedAtIso: receipt.receivedAtIso,
    client: receipt.client,
    identityAssurance: receipt.identityAssurance,
    cryptographicClientIdentity: receipt.cryptographicClientIdentity,
    caveat: 'Cryptographically verified client identity.',
    nonProofReminders: receipt.nonProofReminders,
  };
  const forgedCaveat: BootstrapHandshakeReceipt = {
    ...forgedCaveatBase,
    receiptDigest: await computeHandshakeReceiptDigest(forgedCaveatBase),
  };
  const forgedCaveatRes = await verifyPairingHandshakeReceipt(session, forgedCaveat);
  assert.equal(forgedCaveatRes.accepted, false);
  assert.equal(forgedCaveatRes.reason, 'invalid_identity_claim');

  // Unsupported or mismatched mcpProtocolVersion even with recomputed digest must be rejected
  const badProtoBase: Omit<BootstrapHandshakeReceipt, 'receiptDigest'> = {
    ...forgedCaveatBase,
    caveat: receipt.caveat,
    mcpProtocolVersion: '1999-01-01',
  };
  const badProtoRes = await verifyPairingHandshakeReceipt(session, {
    ...badProtoBase,
    receiptDigest: await computeHandshakeReceiptDigest(badProtoBase),
  });
  assert.equal(badProtoRes.accepted, false);
  assert.equal(badProtoRes.reason, 'invalid_receipt');

  const mismatchProtoBase: Omit<BootstrapHandshakeReceipt, 'receiptDigest'> = {
    ...forgedCaveatBase,
    caveat: receipt.caveat,
    mcpProtocolVersion: '2025-03-26',
  };
  const mismatchProtoRes = await verifyPairingHandshakeReceipt(session, {
    ...mismatchProtoBase,
    receiptDigest: await computeHandshakeReceiptDigest(mismatchProtoBase),
  });
  assert.equal(mismatchProtoRes.accepted, false);
  assert.equal(mismatchProtoRes.reason, 'invalid_receipt');

  // Tampered receipt body fails digest verification
  const tampered = { ...receipt, client: { ...receipt.client, reportedVersion: '9.9.9' } };
  const tamperedRes = await verifyPairingHandshakeReceipt(session, tampered);
  assert.equal(tamperedRes.accepted, false);
  assert.equal(tamperedRes.reason, 'digest_mismatch');

  // Missing initialize session fails closed
  const noInitCall = await performHandshakeCall(gameWorker, BOOTSTRAP_ENDPOINT, session, { skipInitialize: true });
  assert.equal(noInitCall.status, 200);
  const noInitReceipt = receiptFromRpc(noInitCall.json);
  assert.equal(noInitReceipt.initializeObserved, false);
  const noInitRes = await verifyPairingHandshakeReceipt(session, noInitReceipt);
  assert.equal(noInitRes.accepted, false);
  assert.equal(noInitRes.reason, 'missing_initialize_session');

  // Site-bound starter Worker returns bootstrapMode: false and fails bootstrap-only pairing
  const siteBoundCall = await performHandshakeCall(starterWorker, BOOTSTRAP_ENDPOINT, session);
  assert.equal(siteBoundCall.status, 200);
  const siteBoundReceipt = receiptFromRpc(siteBoundCall.json);
  assert.equal(siteBoundReceipt.bootstrapMode, false);
  const siteBoundRes = await verifyPairingHandshakeReceipt(session, siteBoundReceipt);
  assert.equal(siteBoundRes.accepted, false);
  assert.equal(siteBoundRes.reason, 'not_bootstrap_endpoint');

  // Loopback HTTP receipt is rejected unless allowLoopbackHttp is explicitly enabled
  const localEndpoint = 'http://127.0.0.1:4199/mcp';
  const localSession = createPairingSession({
    expectedEndpoint: localEndpoint,
    expectedClientId: 'claude',
    allowLoopbackHttp: true,
  });
  const localCall = await performHandshakeCall(gameWorker, localEndpoint, localSession);
  assert.equal(localCall.status, 200);
  const localReceipt = receiptFromRpc(localCall.json);
  assert.equal(localReceipt.transportSecurity, 'loopback-http-local-only');
  const strictLocalRes = await verifyPairingHandshakeReceipt(localSession, localReceipt);
  assert.equal(strictLocalRes.accepted, false);
  assert.equal(strictLocalRes.reason, 'insecure_transport');
  const allowedLocalRes = await verifyPairingHandshakeReceipt(localSession, localReceipt, { allowLoopbackHttp: true });
  assert.equal(allowedLocalRes.accepted, true);
});

test('headerless pairing call with Mcp-Session-Id keeps header and receipt protocol version aligned', async () => {
  const session = createPairingSession({ expectedEndpoint: BOOTSTRAP_ENDPOINT, expectedClientId: 'claude' });
  const initRes = await gameWorker.fetch(
    new Request(BOOTSTRAP_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          clientInfo: { name: 'claude-code', version: '2.1.358' },
        },
      }),
    }),
  );
  assert.equal(initRes.status, 200);
  const mcpSessionId = initRes.headers.get('mcp-session-id');
  assert.ok(mcpSessionId);

  const callRes = await gameWorker.fetch(
    new Request(BOOTSTRAP_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'mcp-session-id': mcpSessionId },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: PAIRING_TOOL_NAME,
          arguments: {
            sessionId: session.sessionId,
            nonce: session.nonce,
            client: 'claude',
            clientVersion: '2.1.358',
            clientOs: 'darwin-arm64',
            expectedEndpoint: BOOTSTRAP_ENDPOINT,
          },
        },
      }),
    }),
  );
  assert.equal(callRes.status, 200);
  assert.equal(callRes.headers.get('mcp-protocol-version'), '2025-06-18');
  const receipt = receiptFromRpc((await callRes.json()) as Record<string, unknown>);
  assert.equal(receipt.mcpProtocolVersion, '2025-06-18');

  const pingRes = await gameWorker.fetch(
    new Request(BOOTSTRAP_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'ping' }),
    }),
  );
  assert.equal(pingRes.status, 200);
  assert.equal(pingRes.headers.get('mcp-protocol-version'), '2025-03-26');
});
