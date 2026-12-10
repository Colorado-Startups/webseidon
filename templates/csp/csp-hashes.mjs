#!/usr/bin/env node
/**
 * csp-hashes.mjs: scan built HTML files with a quote-aware character scanner (no HTML regexes) and compute
 * deterministic SHA-256 CSP script-src hashes for inline <script> blocks without 'unsafe-inline'.
 *
 * Usage:
 *   node csp-hashes.mjs --dist dist --out src/data/csp-hashes.json
 *   node csp-hashes.mjs --dist dist --out src/data/csp-hashes.json --check
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function walkHtml(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkHtml(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

const NON_EXECUTABLE_TYPES = new Set(['application/ld+json', 'application/json', 'importmap']);

function advanceWhile(str, pos, pred) {
  while (pos < str.length && pred(str[pos])) pos++;
  return pos;
}

function readQuotedValue(tag, i) {
  const quote = tag[i];
  const end = advanceWhile(tag, i + 1, (ch) => ch !== quote);
  return [tag.slice(i + 1, end), end < tag.length ? end + 1 : end];
}

function readAttrValue(tag, i) {
  const ch = tag[i];
  if (ch === '"' || ch === "'") return readQuotedValue(tag, i);
  const end = advanceWhile(tag, i, (c) => !/[\s>]/.test(c));
  return [tag.slice(i, end), end];
}

function readAttrPair(tag, i) {
  const endKey = advanceWhile(tag, i, (c) => !/[\s=/>]/.test(c));
  const key = tag.slice(i, endKey).toLowerCase();
  let next = advanceWhile(tag, endKey, (c) => /\s/.test(c));
  if (tag[next] !== '=') return [key, '', next];
  next = advanceWhile(tag, next + 1, (c) => /\s/.test(c));
  const [val, after] = readAttrValue(tag, next);
  return [key, val, after];
}

function parseAttrs(tag) {
  const attrs = Object.create(null);
  let i = advanceWhile(tag, 0, (c) => !/\s/.test(c));
  while (i < tag.length) {
    i = advanceWhile(tag, i, (c) => /[\s/]/.test(c));
    if (i >= tag.length) break;
    const [key, val, next] = readAttrPair(tag, i);
    if (key) attrs[key] = val;
    i = next;
  }
  return attrs;
}

function nextQuoteState(ch, quote) {
  if (quote) return ch === quote ? '' : quote;
  return ch === '"' || ch === "'" ? ch : '';
}

function findTagEnd(html, start) {
  let quote = '';
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (!quote && ch === '>') return i;
    quote = nextQuoteState(ch, quote);
  }
  return -1;
}

function closeTagBounds(lower, html, gt) {
  const close = lower.indexOf('</script', gt + 1);
  if (close === -1) return null;
  const closeEnd = html.indexOf('>', close + 8);
  return closeEnd === -1 ? null : [close, closeEnd];
}

function isExecutable(attrs) {
  const type = (attrs.type ?? '').trim().toLowerCase();
  return !Object.hasOwn(attrs, 'src') && !NON_EXECUTABLE_TYPES.has(type);
}

function readScriptAt(html, lower, start) {
  const next = lower[start + 7];
  if (next && !/[\s/>]/.test(next)) return { body: '', pos: start + 7 };
  const gt = findTagEnd(html, start + 7);
  const bounds = gt === -1 ? null : closeTagBounds(lower, html, gt);
  if (!bounds) return null;
  const [close, closeEnd] = bounds;
  const attrs = parseAttrs(html.slice(start + 1, gt));
  const body = isExecutable(attrs) ? html.slice(gt + 1, close) : '';
  return { body, pos: closeEnd + 1 };
}

/** Extract executable inline script bodies from HTML using case-insensitive ASCII slices. */
export function inlineScripts(html) {
  const lower = html.toLowerCase();
  const out = [];
  let pos = 0;
  while (pos < html.length) {
    const start = lower.indexOf('<script', pos);
    if (start === -1) break;
    const hit = readScriptAt(html, lower, start);
    if (!hit) break;
    if (hit.body.length > 0) out.push(hit.body);
    pos = hit.pos;
  }
  return out;
}

/** Return sorted unique `'sha256-...'` tokens across built HTML files under distDir. */
export function collectHashes(distDir) {
  const hashes = new Set();
  for (const file of walkHtml(distDir)) {
    const html = readFileSync(file, 'utf8');
    for (const body of inlineScripts(html)) {
      const digest = createHash('sha256').update(body, 'utf8').digest('base64');
      hashes.add(`'sha256-${digest}'`);
    }
  }
  return [...hashes].sort();
}

function runCli(argv = process.argv.slice(2)) {
  const dist = argv.includes('--dist') ? argv[argv.indexOf('--dist') + 1] : 'dist';
  const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'src/data/csp-hashes.json';
  const check = argv.includes('--check');
  const computed = collectHashes(dist);

  if (check) {
    const current = JSON.parse(readFileSync(out, 'utf8'));
    if (JSON.stringify(current) !== JSON.stringify(computed)) {
      console.error(`CSP hashes drifted: ${out} has ${current.length}, build emitted ${computed.length}.`);
      process.exit(1);
    }
    console.log(`CSP script hashes verified (${computed.length} hashes).`);
  } else {
    writeFileSync(out, JSON.stringify(computed, null, 2) + '\n', 'utf8');
    console.log(`Wrote ${computed.length} CSP script hashes to ${out}.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runCli();
}
