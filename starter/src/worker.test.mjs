import assert from 'node:assert/strict';
import { test } from 'node:test';

import starterWorker from './worker.mjs';

test('starter /api/blueprint and /mcp reject non-object JSON payloads cleanly', async () => {
  for (const badBody of ['null', '[]', '"str"', '42']) {
    const bp = await starterWorker.fetch(new Request('https://example.org/api/blueprint', {
      method: 'POST',
      body: badBody,
    }));
    assert.equal(bp.status, 400);

    const mcpCall = await starterWorker.fetch(new Request('https://example.org/mcp', {
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'audit_harbor', arguments: JSON.parse(badBody) } }),
    }));
    assert.equal(mcpCall.status, 400);
    const err = await mcpCall.json();
    assert.equal(err.error.code, -32602);
  }
});
