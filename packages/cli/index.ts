#!/usr/bin/env node
/**
 * @coloradostartups/webseidon CLI: scaffold .webseidon/harbor.json, generate 13-client MCP snippets & ZIPs,
 * and evaluate Harbor tier, Voyage XP, 8 Adventures, and Boss Audits locally.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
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

function readFlag(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

function hasFlag(args: readonly string[], flag: string): boolean {
  return args.includes(flag);
}

function formatHelp(): string {
  const clientIds = DESKTOP_CLIENTS.map((c) => c.id).join(', ');
  return [
    'Usage: webseidon <command> [options]',
    '',
    'Commands:',
    '  init <site-name> [--dir <path>] [--url <workers-url>] [--class <site-class>] [--json]',
    '      Create <dir>/.webseidon/harbor.json (schemaVersion 2) and AI pairing overview.',
    '  pair --client <id> [--url <workers-url>] [--json]',
    `      Print Streamable HTTP /mcp setup snippet for any client (${clientIds}).`,
    '  bundle --site <name> [--url <workers-url>] [--out <file.zip>] [--json]',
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
  const asJson = hasFlag(rest, '--json');

  try {
    if (sub === 'init') {
      const rawSite = rest.find((a) => !a.startsWith('-')) ?? 'my-webseidon-site';
      const siteName = sanitizeSiteSlug(rawSite);
      const targetDir = resolve(cwd, readFlag(rest, '--dir') ?? '.');
      const workersUrl = sanitizeWorkersUrl(readFlag(rest, '--url') ?? 'https://webseidon-game.coloradostartups.workers.dev');
      const siteClass = readFlag(rest, '--class') ?? 'startup';
      const state = normalizeState({ siteName, workersUrl, siteClass });
      const snapshot = exportHarborSnapshot(state);
      const outDir = join(targetDir, '.webseidon');
      const outFile = join(outDir, 'harbor.json');
      mkdirSync(outDir, { recursive: true });
      writeFileSync(outFile, `${JSON.stringify(snapshot, null, 2)}\n`);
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
      const clientId = readFlag(rest, '--client') ?? 'antigravity';
      const url = sanitizeWorkersUrl(readFlag(rest, '--url') ?? 'https://webseidon-game.coloradostartups.workers.dev');
      const snippet = buildMcpSnippet(url, clientId);
      const clientMeta = DESKTOP_CLIENTS.find((c) => c.id === snippet.clientId);
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(snippet, null, 2), stderr: '' };
      }
      const lines = [
        `${clientMeta?.label ?? snippet.clientId} (${snippet.clientId}) -> ${snippet.endpoint}`,
        `Config file: ${snippet.configPath}`,
        snippet.configText,
      ];
      return { code: 0, stdout: lines.join('\n'), stderr: '' };
    }

    if (sub === 'bundle') {
      const siteName = sanitizeSiteSlug(readFlag(rest, '--site') ?? 'my-webseidon-site');
      const workersUrl = sanitizeWorkersUrl(readFlag(rest, '--url') ?? 'https://webseidon-game.coloradostartups.workers.dev');
      const outPath = resolve(cwd, readFlag(rest, '--out') ?? `${siteName}-webseidon-setup.zip`);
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
      const filePath = resolve(cwd, readFlag(rest, '--file') ?? '.webseidon/harbor.json');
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
  process.exit(res.code);
}
