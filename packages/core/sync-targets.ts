/**
 * Deterministic generator syncing canonical packages/core/ and packages/mcp-worker/ into
 * standalone JS bundles for starter/ and game/public/ so zero hand-edited duplicates remain.
 * Usage: node packages/core/sync-targets.ts [--check]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild, { type Plugin } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const CORE_HEADER = '// GENERATED FROM packages/core/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.\n';
const MCP_HEADER = '// GENERATED FROM packages/mcp-worker/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.\n';
const AUTH_HEADER = '// GENERATED FROM packages/starter-auth/ via node packages/core/sync-targets.ts - DO NOT EDIT BY HAND.\n';

/** Projects character-kit ai-clients.json to only the fields Webseidon reads at runtime so startup JS gzip stays <= 15,360 B. */
export const slimAiClientsPlugin: Plugin = {
  name: 'slim-ai-clients-json',
  setup(build) {
    build.onLoad({ filter: /registry[/\\]ai-clients\.json$/ }, (args) => {
      const raw = JSON.parse(readFileSync(args.path, 'utf8')) as {
        clients: Array<Record<string, unknown>>;
      };
      const projected = {
        clients: raw.clients.map((c) => ({
          id: c.id,
          aliases: c.aliases,
          name: c.name,
          configPath: c.configPath,
          configFormat: c.configFormat,
          remoteConfigKind: c.remoteConfigKind,
          docUrl: c.docUrl,
          tier: c.tier,
          oss: c.oss,
        })),
      };
      return { contents: JSON.stringify(projected), loader: 'json' };
    });
  },
};

export async function buildBundle(entryRel: string, header: string, minify: boolean): Promise<string> {
  const result = await esbuild.build({
    entryPoints: [join(ROOT, entryRel)],
    bundle: true,
    minify,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    write: false,
    legalComments: 'none',
    plugins: [slimAiClientsPlugin],
  });
  return header + result.outputFiles[0].text;
}

const TARGET_SPECS = [
  { entry: 'packages/core/runtime-entry.ts', header: CORE_HEADER, minify: true, files: ['game/public/harbor-model.mjs', 'starter/src/harbor-model.mjs'] },
  { entry: 'packages/mcp-worker/handler.ts', header: MCP_HEADER, minify: false, files: ['game/public/mcp-handler.mjs', 'starter/src/mcp-handler.mjs'] },
  { entry: 'packages/starter-auth/index.ts', header: AUTH_HEADER, minify: false, files: ['starter/auth/src/auth-handler.mjs'] },
] as const;

export async function syncTargets(checkOnly = false): Promise<{ updated: string[]; drifted: string[] }> {
  const updated: string[] = [];
  const drifted: string[] = [];

  for (const spec of TARGET_SPECS) {
    const bundle = await buildBundle(spec.entry, spec.header, spec.minify);
    for (const rel of spec.files) {
      const abs = join(ROOT, rel);
      const current = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
      if (current !== bundle) {
        if (checkOnly) drifted.push(rel);
        else {
          mkdirSync(dirname(abs), { recursive: true });
          writeFileSync(abs, bundle, 'utf8');
          updated.push(rel);
        }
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
