// Unit tests for tests/privacy.mjs: validates redaction, local-only metric filtering, and private-term paths.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isTextAsset, privacyProblems, termPaths, termWhere, termsPattern, textProblems } from './privacy.mjs';

test('isTextAsset skips binary media while scanning HTML, JS, CSS, and SVG', () => {
  assert.equal(isTextAsset('dist/index.html'), true);
  assert.equal(isTextAsset('dist/webseidon-fx.js'), true);
  assert.equal(isTextAsset('dist/webseidon-hero.png'), false);
  assert.equal(isTextAsset('dist/webseidon-hero-loop.mp4'), false);
});

test('textProblems flags categories without echoing matched values', () => {
  const terms = termsPattern('(?i)secretcodename');
  const hits = textProblems('Path /Users/alice/app, mail alice@example.com, SecretCodename', ['alice'], terms);
  assert.deepEqual(hits, ['home path (1 match)', 'email (1 match)', 'account name (1 match)', 'private term']);
  assert.ok(!hits.join('\n').includes('alice'));
  assert.ok(!hits.join('\n').includes('secretcodename'));
});

test('privacyProblems enforces ci mode and strips local-only metric values', () => {
  const run = {
    mode: 'local',
    metrics: { 'claude.sessions': { value: 3 } },
  };
  const out = privacyProblems(run, { localIds: new Set(['claude.sessions']) });
  assert.equal(out.length, 2);
});

test('termPaths and termWhere locate matches without leaking text', () => {
  const terms = termsPattern('secretword');
  assert.deepEqual(termPaths({ a: 'has secretword here' }, terms), ['a at 4 of 19']);
  assert.equal(termWhere('<div id="card">secretword</div>', terms), 'near #card');
});
