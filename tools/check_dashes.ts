#!/usr/bin/env node
/** Fail on Unicode em dashes or spaced en dashes in tracked text files. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SKIP_DIRS = new Set(['.git', 'node_modules', '.astro', 'dist', '__pycache__', 'target']);
const EXTS = new Set([
  '.md',
  '.mjs',
  '.mts',
  '.js',
  '.ts',
  '.astro',
  '.json',
  '.jsonc',
  '.yml',
  '.yaml',
  '.html',
  '.css',
  '.py',
  '.sh',
  '.toml',
  '.rs',
]);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

export function scanDashes(root = ROOT): string[] {
  const hits: string[] = [];
  const emDash = '\u2014';
  const spacedEnDash = ` \u2013 `;

  for (const full of walk(root)) {
    const name = basename(full);
    const ext = extname(full);
    if (!EXTS.has(ext) && name !== 'NOTICE' && name !== 'LICENSE') continue;
    if (name === 'check_dashes.ts') continue;
    const rel = relative(root, full).replace(/\\/g, '/');
    const parts = rel.split('/');
    if (parts.includes('bad') && parts.includes('fixture')) continue;
    // Skip empty/large non-regular check
    if (statSync(full).size > 2_000_000) continue;

    const lines = readFileSync(full, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].includes(emDash) || lines[i].includes(spacedEnDash)) {
        hits.push(`${rel}:${i + 1}`);
      }
    }
  }
  return hits;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const hits = scanDashes();
  if (hits.length > 0) {
    console.error(`Dash check failed: ${hits.join(', ')}`);
    process.exit(1);
  }
  console.log('check_dashes: 0 finding(s)');
}
