/**
 * Compiles game/client/*.entry.ts -> game/public/*.js via esbuild while keeping
 * canonical browser modules (./harbor-model.mjs, ./quests.js, ./glb-viewer.js,
 * ./studio-zip.js) external to stay well within the 15,360 B startup JS gzip budget.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild, { type Plugin } from 'esbuild';
import { slimAiClientsPlugin } from '../packages/core/sync-targets.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT_DIR = join(ROOT, 'game/client');
const OUT_DIR = join(ROOT, 'game/public');
const HEADER = '// GENERATED FROM game/client/ via node tools/build-studio.ts - DO NOT EDIT BY HAND.\n';

const externalStudioPlugin: Plugin = {
  name: 'external-studio-modules',
  setup(build) {
    build.onResolve(
      { filter: /^(?:\.\.\/public\/)?\.?\/?(harbor-model\.mjs|quests\.js|glb-viewer\.js|studio-zip\.js|desktop-bridge\.js|onboarding\.js)$/ },
      (args) => {
        const clean = args.path.replace(/^\.\.\/public\//, './').replace(/^\.\//, '');
        return { path: `./${clean}`, external: true };
      },
    );
  },
};

const ENTRIES = [
  { inFile: 'quests.entry.ts', outFile: 'quests.js', minify: false },
  { inFile: 'app.entry.ts', outFile: 'app.js', minify: true },
  { inFile: 'approve.entry.ts', outFile: 'approve.js', minify: true },
  { inFile: 'desktop-bridge.entry.ts', outFile: 'desktop-bridge.js', minify: true },
  { inFile: 'onboarding.entry.ts', outFile: 'onboarding.js', minify: true },
  { inFile: 'studio-zip.entry.ts', outFile: 'studio-zip.js', minify: true },
] as const;

export async function buildStudio(checkOnly = false): Promise<{ updated: string[]; drifted: string[] }> {
  mkdirSync(OUT_DIR, { recursive: true });
  const updated: string[] = [];
  const drifted: string[] = [];

  for (const spec of ENTRIES) {
    const absIn = join(ROOT, 'game/client', spec.inFile);
    if (!existsSync(absIn)) {
      throw new Error(`Missing Studio entry: ${spec.inFile}`);
    }
    const result = await esbuild.build({
      entryPoints: [absIn],
      bundle: true,
      minify: spec.minify,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      write: false,
      legalComments: 'none',
      plugins: [externalStudioPlugin, slimAiClientsPlugin],
    });
    const code = HEADER + result.outputFiles[0].text;
    const absOut = join(OUT_DIR, spec.outFile);
    const prev = existsSync(absOut) ? readFileSync(absOut, 'utf8') : '';
    if (prev !== code) {
      if (checkOnly) drifted.push(`game/public/${spec.outFile}`);
      else {
        writeFileSync(absOut, code, 'utf8');
        updated.push(`game/public/${spec.outFile}`);
      }
    }
  }
  return { updated, drifted };
}

const isEntry = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  const checkOnly = process.argv.includes('--check');
  const res = await buildStudio(checkOnly);
  if (checkOnly && res.drifted.length > 0) {
    console.error(`build-studio drift detected: ${res.drifted.join(', ')}`);
    process.exitCode = 1;
  } else {
    console.log(checkOnly ? 'build-studio: in sync' : `build-studio: updated ${res.updated.length} file(s)`);
  }
}
