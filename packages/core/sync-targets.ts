/**
 * Deterministic generator syncing canonical packages/core/*.ts into standalone JS bundles
 * for starter/ and game/public/ so zero hand-edited duplicates remain.
 * Usage: node packages/core/sync-targets.ts [--check]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const HEADER = '// GENERATED FROM packages/core/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.\n';

export async function buildHarborModelBundle(): Promise<string> {
  const result = await esbuild.build({
    entryPoints: [join(ROOT, 'packages/core/runtime-entry.ts')],
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    write: false,
    legalComments: 'none',
  });
  return HEADER + result.outputFiles[0].text;
}

const TARGETS = [
  'game/public/harbor-model.mjs',
  'starter/src/harbor-model.mjs',
] as const;

export async function syncTargets(checkOnly = false): Promise<{ updated: string[]; drifted: string[] }> {
  const bundle = await buildHarborModelBundle();
  const updated: string[] = [];
  const drifted: string[] = [];

  for (const rel of TARGETS) {
    const abs = join(ROOT, rel);
    const current = readFileSync(abs, 'utf8');
    if (current !== bundle) {
      if (checkOnly) drifted.push(rel);
      else {
        writeFileSync(abs, bundle, 'utf8');
        updated.push(rel);
      }
    }
  }
  return { updated, drifted };
}

const isEntry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isEntry) {
  const checkOnly = process.argv.includes('--check');
  const res = await syncTargets(checkOnly);
  if (checkOnly && res.drifted.length > 0) {
    console.error(`sync-targets drift detected: ${res.drifted.join(', ')}`);
    process.exit(1);
  }
  console.log(checkOnly ? 'sync-targets: in sync' : `sync-targets: updated ${res.updated.length} file(s)`);
}
