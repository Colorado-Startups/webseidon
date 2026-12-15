#!/usr/bin/env node
/**
 * @colorado-startups/webseidon CLI: scaffold .webseidon/harbor.json, generate 13-client MCP snippets & ZIPs,
 * and evaluate Harbor tier, Voyage XP, 8 Adventures, and Boss Audits locally.
 */
import { PRC_BLOCKED_DOMAINS } from '@colorado-startups/character-kit/pack';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildM365PluginManifest,
  buildMcpSnippet,
  buildSetupBundle,
  DESKTOP_CLIENTS,
  exportHarborSnapshot,
  normalizeState,
  parseHarborSnapshot,
  sanitizeSiteSlug,
  sanitizeWorkersUrl,
} from '../core/index.ts';

export interface CliResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

const VALUE_FLAGS = new Set(['--dir', '--url', '--class', '--client', '--out', '--file', '--site']);
const BOOL_FLAGS = new Set(['--json', '--help', '-h', '--force']);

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
    '  init [site-name] [--dir <path>] [--url <workers-url>] [--class <site-class>] [--force] [--json]',
    '      Create <dir>/.webseidon/harbor.json (schemaVersion 2) without overwriting existing progress unless --force.',
    '  pair [--client <id>] [--url <workers-url>] [--json]',
    `      Print Streamable HTTP /mcp setup snippet for any client (${clientIds}).`,
    '  bundle [--site <name>] [--url <workers-url>] [--out <file.zip>] [--json]',
    '      Generate 13-client Setup ZIP bundle (.mcp.json, M365 v1.4/v2.4, SKILL.md, harbor.json).',
    '  harbor [--file <path/to/harbor.json>] [--json]',
    '      Evaluate Harbor tier, Voyage %, 8 Adventures, and 5 Sea-Monster Boss shields.',
  ].join('\n');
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

  try {
    if (sub === 'init') {
      const rawSite = parsed.flags.get('--site') ?? parsed.positionals[0] ?? 'my-webseidon-site';
      const siteName = sanitizeSiteSlug(rawSite);
      const targetDir = resolve(cwd, parsed.flags.get('--dir') ?? '.');
      const workersUrl = sanitizeWorkersUrl(
        parsed.flags.get('--url') ?? 'https://webseidon-game.coloradostartups.workers.dev',
        siteName,
      );
      const siteClass = parsed.flags.get('--class') ?? 'startup';
      const state = normalizeState({ siteName, workersUrl, siteClass });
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
      };
      return {
        code: 0,
        stdout: asJson
          ? JSON.stringify(summary, null, 2)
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
      const hostname = new URL(workersUrl).hostname.trim().toLowerCase().replace(/\.+$/, '');
      if (PRC_BLOCKED_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))) {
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
