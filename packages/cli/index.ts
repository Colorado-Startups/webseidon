#!/usr/bin/env node
/**
 * @colorado-startups/webseidon CLI: scaffold .webseidon/harbor.json, generate 13-client MCP snippets & ZIPs,
 * and evaluate Harbor tier, Voyage XP, 8 Adventures, and Boss Audits locally.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildM365PluginManifest,
  buildMcpSnippet,
  buildSetupBundle,
  DESKTOP_CLIENTS,
  exportHarborSnapshot,
  isBlockedPrcDomain,
  normalizeState,
  parseHarborSnapshot,
  sanitizeSiteSlug,
  sanitizeWorkersUrl,
  strictHttpsRootOrigin,
} from '../core/index.ts';

import { packPublishArtifact } from './artifact.ts';

export interface CliResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

const VALUE_FLAGS = new Set(['--dir', '--url', '--class', '--client', '--out', '--file', '--site', '--repo', '--branch', '--commit']);
const BOOL_FLAGS = new Set(['--json', '--help', '-h', '--force', '--with-auth']);

interface ParsedArgs {
  readonly flags: Map<string, string>;
  readonly bools: Set<string>;
  readonly positionals: string[];
}

function parseSubArgs(args: readonly string[]): ParsedArgs {
  const flags = new Map<string, string>();
  const bools = new Set<string>();
  const positionals: string[] = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (BOOL_FLAGS.has(arg)) {
      bools.add(arg);
      continue;
    }
    if (VALUE_FLAGS.has(arg)) {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error(`Missing value for ${arg}`);
      }
      flags.set(arg, next);
      i += 1;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown flag: ${arg}`);
    }
    positionals.push(arg);
  }
  return { flags, bools, positionals };
}

function formatHelp(): string {
  const clientIds = DESKTOP_CLIENTS.map((c) => c.id).join(', ');
  return [
    'Usage: webseidon <command> [options]',
    '',
    'Commands:',
    '  create [site-name] --url <https-site-origin> [--dir <empty-path>] [--class <site-class>] [--with-auth] [--json]',
    '      Generate a complete Astro + Worker site in an empty directory (static-only by default; pass --with-auth for opt-in D1 login and /account/ portal). Never overwrites existing files.',
    '  init [site-name] [--dir <path>] [--url <workers-url>] [--class <site-class>] [--force] [--json]',
    '      Create <dir>/.webseidon/harbor.json (schemaVersion 2) without overwriting existing progress unless --force.',
    '  pair [--client <id>] [--url <workers-url>] [--json]',
    `      Print Streamable HTTP /mcp setup snippet for any client (${clientIds}).`,
    '  bundle [--site <name>] [--url <workers-url>] [--out <file.zip>] [--json]',
    '      Generate 13-client Setup ZIP bundle (.mcp.json, M365 v1.4/v2.4, SKILL.md, harbor.json).',
    '  harbor [--file <path/to/harbor.json>] [--json]',
    '      Evaluate Harbor tier, Voyage %, 8 Adventures, and 5 Sea-Monster Boss shields.',
    '  pack-artifact --dir <path> --repo <owner/repo> --branch <branch> --commit <40-hex> [--out <file>] [--json]',
    '      Pack a reproducible source-bound Worker + dist/ PublishArtifact manifest for desktop publish.',
  ].join('\n');
}

function requireSiteOrigin(raw: string | undefined): string {
  if (!raw) throw new Error('create requires --url with your actual HTTPS site origin.');
  const origin = strictHttpsRootOrigin(raw);
  if (origin === null) {
    throw new Error('create requires an HTTPS root origin without credentials, path, query or fragment.');
  }
  return origin;
}

function scaffoldStarter(
  targetDir: string,
  siteName: string,
  origin: string,
  options: { withAuth?: boolean } = {},
): void {
  const withAuth = options.withAuth === true;
  if (existsSync(targetDir) && (lstatSync(targetDir).isSymbolicLink() || !lstatSync(targetDir).isDirectory() || readdirSync(targetDir).length > 0)) {
    throw new Error(`Site directory must be empty and not a symlink: ${targetDir}`);
  }
  const moduleDir = dirname(realpathSync(fileURLToPath(import.meta.url)));
  const starter = [resolve(moduleDir, '../starter'), resolve(moduleDir, '../../starter')].find((candidate) => existsSync(join(candidate, 'astro.config.mjs')));
  if (!starter) throw new Error('Complete starter is missing from the Webseidon installation.');
  const files = new Map<string, Buffer>();
  const collect = (dir: string, prefix = '', skipDirs: ReadonlySet<string>) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const relative = join(prefix, entry.name);
      if (entry.isDirectory()) collect(join(dir, entry.name), relative, skipDirs);
      else if (entry.isFile()) files.set(relative, readFileSync(join(dir, entry.name)));
      else throw new Error(`Unsupported starter entry: ${relative}`);
    }
  };
  const baseSkip = new Set(['node_modules', 'dist', '.astro', '.git', '.wrangler', '.webseidon', 'auth']);
  collect(starter, '', baseSkip);
  if (withAuth) {
    const authOverlay = join(starter, 'auth');
    if (!existsSync(join(authOverlay, 'migrations/0001_core_auth.sql'))) {
      throw new Error('Auth starter overlay is missing from the Webseidon installation.');
    }
    const authSkip = new Set(['node_modules', 'dist', '.astro', '.git', '.wrangler', '.webseidon']);
    collect(authOverlay, '', authSkip);
  }
  files.set('.gitignore', Buffer.from('node_modules/\ndist/\n.astro/\n.wrangler/\n.env\n.env.*\n!.env.example\n.dev.vars\n.dev.vars.*\n'));
  for (const name of ['LICENSE', 'NOTICE']) files.set(name, readFileSync(join(starter, '..', name)));
  const manifest = JSON.parse(files.get('package.json')!.toString());
  manifest.name = siteName;
  if (withAuth) {
    manifest.scripts = {
      ...manifest.scripts,
      'db:migrate:local': 'wrangler d1 migrations apply DB --local',
      'db:migrate:remote': 'wrangler d1 migrations apply DB --remote',
    };
  }
  files.set('package.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));
  const lock = JSON.parse(files.get('package-lock.json')!.toString());
  lock.name = siteName;
  lock.packages[''].name = siteName;
  files.set('package-lock.json', Buffer.from(`${JSON.stringify(lock, null, 2)}\n`));
  const wrangler = JSON.parse(files.get('wrangler.jsonc')!.toString());
  wrangler.name = siteName;
  if (withAuth) {
    wrangler.d1_databases = [
      {
        binding: 'DB',
        database_name: `${siteName}-db`,
        database_id: 'REPLACE_WITH_D1_DATABASE_ID',
        migrations_dir: 'migrations',
      },
    ];
    wrangler.ratelimits = [
      {
        name: 'AUTH_RATE_LIMIT',
        namespace_id: '1001',
        simple: { limit: 10, period: 60 },
      },
    ];
    wrangler.vars = {
      ...(wrangler.vars ?? {}),
      TURNSTILE_SITE_KEY: '',
    };
  }
  files.set('wrangler.jsonc', Buffer.from(`${JSON.stringify(wrangler, null, 2)}\n`));
  const config = files.get('astro.config.mjs')!.toString();
  if (!config.includes("site: 'https://example.org'")) throw new Error('Starter site-origin configuration has changed.');
  files.set('astro.config.mjs', Buffer.from(config.replace("site: 'https://example.org'", `site: ${JSON.stringify(new URL(origin).origin)}`)));
  for (const [relative, bytes] of files) {
    const dest = join(targetDir, relative);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes, { flag: 'wx' });
  }
}

export function runCli(argv: readonly string[], cwd: string = process.cwd()): CliResult {
  const [sub, ...rest] = argv;
  if (!sub || sub === '--help' || sub === '-h' || sub === 'help') {
    return { code: 0, stdout: formatHelp(), stderr: '' };
  }
  if (rest.includes('--help') || rest.includes('-h')) {
    return { code: 0, stdout: formatHelp(), stderr: '' };
  }

  let parsed: ParsedArgs;
  try {
    parsed = parseSubArgs(rest);
  } catch (err) {
    return { code: 2, stdout: '', stderr: `webseidon argument error: ${err instanceof Error ? err.message : String(err)}\n\n${formatHelp()}` };
  }
  const asJson = parsed.bools.has('--json');
  const withAuth = parsed.bools.has('--with-auth');

  if (withAuth && sub !== 'create') {
    return {
      code: 2,
      stdout: '',
      stderr: `webseidon argument error: --with-auth is only supported with create\n\n${formatHelp()}`,
    };
  }

  try {
    if (sub === 'init' || sub === 'create') {
      const rawSite = parsed.flags.get('--site') ?? parsed.positionals[0] ?? 'my-webseidon-site';
      const siteName = sanitizeSiteSlug(rawSite);
      const targetDir = resolve(cwd, parsed.flags.get('--dir') ?? (sub === 'create' ? siteName : '.'));
      const workersUrl = sub === 'create'
        ? requireSiteOrigin(parsed.flags.get('--url'))
        : sanitizeWorkersUrl(parsed.flags.get('--url') ?? 'https://webseidon-game.coloradostartups.workers.dev', siteName);
      if (sub === 'create') scaffoldStarter(targetDir, siteName, workersUrl, { withAuth });
      const siteClass = parsed.flags.get('--class') ?? 'startup';
      const state = normalizeState({ siteName, workersUrl, siteClass, ...(sub === 'create' ? { completedNodes: [] } : {}) });
      const snapshot = exportHarborSnapshot(state);
      const outDir = join(targetDir, '.webseidon');
      const outFile = join(outDir, 'harbor.json');
      mkdirSync(outDir, { recursive: true });
      const writeFlag = parsed.bools.has('--force') ? 'w' : 'wx';
      try {
        writeFileSync(outFile, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: writeFlag });
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code === 'EEXIST') {
          return {
            code: 1,
            stdout: '',
            stderr: `Existing Harbor state preserved at ${outFile}. Pass --force to overwrite.`,
          };
        }
        throw err;
      }
      const summary = {
        file: outFile,
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        mcpEndpoint: `${state.workersUrl.replace(/\/+$/, '')}/mcp`,
        clientsSupported: DESKTOP_CLIENTS.length,
        harbor: snapshot,
        ...(sub === 'create'
          ? {
              directory: targetDir,
              ...(withAuth ? { authEnabled: true } : {}),
              nextSteps: withAuth
                ? ['npm install', 'npm run db:migrate:local', 'npm run build', 'npm run preview']
                : ['npm install', 'npm run build', 'npm run preview'],
            }
          : {}),
      };
      return {
        code: 0,
        stdout: asJson
          ? JSON.stringify(summary, null, 2)
          : sub === 'create'
            ? withAuth
              ? `Created auth-enabled site at ${targetDir}. In that directory, run npm install, npm run db:migrate:local, npm run build, then npm run preview. Set PASSWORD_PEPPER, RESEND_API_KEY, AUTH_FROM_EMAIL, PQ_KEM_PRIVATE_SEED, and PQ_SIGNING_PRIVATE_SEED with wrangler secret put before deploying (and if enabling Turnstile, set both build-time PUBLIC_TURNSTILE_SITE_KEY before npm run build and Worker secret TURNSTILE_SECRET_KEY).`
              : `Created complete site at ${targetDir}. In that directory, run npm install, npm run build, then npm run preview. Confirm your actual site origin before deploying.`
            : `Initialized ${outFile} (site=${state.siteName}, mcp=${summary.mcpEndpoint}, clients=${DESKTOP_CLIENTS.length})`,
        stderr: '',
      };
    }

    if (sub === 'pair') {
      const clientId = parsed.flags.get('--client') ?? 'antigravity';
      const url = sanitizeWorkersUrl(parsed.flags.get('--url') ?? 'https://webseidon-game.coloradostartups.workers.dev');
      const snippet = buildMcpSnippet(url, clientId);
      const clientMeta = DESKTOP_CLIENTS.find((c) => c.id === snippet.clientId);
      const companionFile =
        snippet.clientId === 'm365'
          ? {
              path: 'mcp-configs/m365/mcp-plugin.json',
              config: buildM365PluginManifest(url),
            }
          : undefined;
      if (asJson) {
        const payload = companionFile ? { ...snippet, companionFile } : snippet;
        return { code: 0, stdout: JSON.stringify(payload, null, 2), stderr: '' };
      }
      const lines = [
        `${clientMeta?.label ?? snippet.clientId} (${snippet.clientId}) -> ${snippet.endpoint}`,
        `Config file: ${snippet.configPath}`,
        snippet.configText,
        ...(companionFile
          ? ['', `Companion file: ${companionFile.path}`, JSON.stringify(companionFile.config, null, 2)]
          : []),
      ];
      return { code: 0, stdout: lines.join('\n'), stderr: '' };
    }

    if (sub === 'bundle') {
      const siteName = sanitizeSiteSlug(parsed.flags.get('--site') ?? parsed.positionals[0] ?? 'my-webseidon-site');
      const workersUrl = sanitizeWorkersUrl(
        parsed.flags.get('--url') ?? 'https://webseidon-game.coloradostartups.workers.dev',
        siteName,
      );
      const hostname = new URL(workersUrl).hostname;
      if (isBlockedPrcDomain(hostname)) {
        throw new Error(`Blocked host: ${hostname}`);
      }
      const outPath = resolve(cwd, parsed.flags.get('--out') ?? `${siteName}-webseidon-setup.zip`);
      const state = normalizeState({ siteName, workersUrl });
      const snapshot = exportHarborSnapshot(state);
      const endpoint = `${state.workersUrl.replace(/\/+$/, '')}/mcp`;
      const clientCount = DESKTOP_CLIENTS.length;
      const zipBytes = buildSetupBundle({
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        harborSnapshot: snapshot,
      });
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, zipBytes);
      const summary = { outPath, endpoint, clientCount, byteLength: zipBytes.byteLength };
      return {
        code: 0,
        stdout: asJson
          ? JSON.stringify(summary, null, 2)
          : `Wrote ${outPath} (${zipBytes.byteLength} bytes, ${clientCount} AI clients)`,
        stderr: '',
      };
    }

    if (sub === 'harbor') {
      const filePath = resolve(cwd, parsed.flags.get('--file') ?? '.webseidon/harbor.json');
      if (!existsSync(filePath)) {
        return { code: 1, stdout: '', stderr: `Harbor file not found: ${filePath}` };
      }
      const rawText = readFileSync(filePath, 'utf8');
      const evaluation = parseHarborSnapshot(rawText);
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(evaluation, null, 2), stderr: '' };
      }
      return {
        code: 0,
        stdout: [
          `Site: ${evaluation.state.siteName} (${evaluation.state.siteClass})`,
          `Tier: ${evaluation.tier.label} | XP: ${evaluation.xp}/${evaluation.maxXp} | Voyage: ${evaluation.voyagePct}%`,
          `Adventures: ${evaluation.completedAdventures}/${evaluation.totalAdventures} | Cleared Bosses: ${evaluation.hullShields}/${evaluation.maxShields}`,
        ].join('\n'),
        stderr: '',
      };
    }

    if (sub === 'pack-artifact') {
      const dirArg = parsed.flags.get('--dir');
      const repoArg = parsed.flags.get('--repo');
      const branch = parsed.flags.get('--branch');
      const commitSha = parsed.flags.get('--commit');
      if (!dirArg || !repoArg || !branch || !commitSha) {
        return {
          code: 2,
          stdout: '',
          stderr: `webseidon argument error: pack-artifact requires --dir, --repo <owner/repo>, --branch, and --commit <40-hex>\n\n${formatHelp()}`,
        };
      }
      const parts = repoArg.trim().split('/');
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return {
          code: 2,
          stdout: '',
          stderr: `webseidon argument error: --repo must use owner/repo format (got "${repoArg}")`,
        };
      }
      const artifact = packPublishArtifact({
        dir: resolve(cwd, dirArg),
        owner: parts[0],
        repo: parts[1],
        branch,
        commitSha,
      });
      const outArg = parsed.flags.get('--out');
      if (outArg) {
        const outPath = resolve(cwd, outArg);
        mkdirSync(dirname(outPath), { recursive: true });
        writeFileSync(outPath, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');
        const summary = {
          outPath,
          artifactDigest: artifact.artifactDigest,
          source: artifact.source,
          mainModule: artifact.mainModule,
          workerModuleCount: artifact.workerModules.length,
          assetCount: artifact.assets.length,
          headersSha256: artifact.headersSha256,
        };
        return {
          code: 0,
          stdout: asJson
            ? JSON.stringify(summary, null, 2)
            : `Wrote ${outPath} (digest=${artifact.artifactDigest}, modules=${artifact.workerModules.length}, assets=${artifact.assets.length})`,
          stderr: '',
        };
      }
      return {
        code: 0,
        stdout: asJson
          ? JSON.stringify(artifact, null, 2)
          : `Packed ${artifact.source.owner}/${artifact.source.repo}@${artifact.source.branch} (${artifact.source.commitSha}) digest=${artifact.artifactDigest} modules=${artifact.workerModules.length} assets=${artifact.assets.length}`,
        stderr: '',
      };
    }

    return { code: 2, stdout: '', stderr: `Unknown command: ${sub}\n\n${formatHelp()}` };
  } catch (err) {
    return { code: 1, stdout: '', stderr: `webseidon error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

function isCliEntry(): boolean {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isCliEntry()) {
  const res = runCli(process.argv.slice(2));
  if (res.stdout) process.stdout.write(`${res.stdout}\n`);
  if (res.stderr) process.stderr.write(`${res.stderr}\n`);
  process.exitCode = res.code;
}
