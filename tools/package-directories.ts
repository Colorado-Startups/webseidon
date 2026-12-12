/**
 * Generates unified multi-directory submission artifacts from canonical server.json,
 * DESKTOP_CLIENTS, and MCP_TOOLS for OpenAI Apps, Claude Connectors, Official MCP Registry,
 * Antigravity, VS Code Copilot, Zed, Goose, and OpenCode.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DESKTOP_CLIENTS, buildM365PluginManifest, buildMcpSnippet, sanitizeWorkersUrl } from '../packages/core/clients.ts';
import { MCP_TOOLS } from '../packages/mcp-worker/handler.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export interface ClientConfigEntry {
  readonly path: string;
  readonly format: string;
  readonly content: string;
  readonly companionFiles?: Readonly<Record<string, string>>;
}

export interface DirectoryPackage {
  readonly serverJson: Record<string, unknown>;
  readonly toolAnnotations: readonly {
    readonly name: string;
    readonly title: string;
    readonly annotations: Record<string, boolean | string>;
  }[];
  readonly clientConfigs: Record<string, ClientConfigEntry>;
  readonly openaiAppsManifest: Record<string, unknown>;
  readonly claudeDirectorySubmission: Record<string, unknown>;
}

export function buildDirectoryPackage(workersOrigin = 'https://webseidon-game.coloradostartups.workers.dev'): DirectoryPackage {
  const serverJson = JSON.parse(readFileSync(join(ROOT, 'server.json'), 'utf8')) as Record<string, unknown>;
  const safeOrigin = sanitizeWorkersUrl(workersOrigin);
  const endpoint = `${safeOrigin.replace(/\/+$/, '')}/mcp`;

  const clientConfigs: Record<string, ClientConfigEntry> = {};
  for (const client of DESKTOP_CLIENTS) {
    const snippet = buildMcpSnippet(workersOrigin, client.id);
    clientConfigs[client.id] = {
      path: client.mcpConfigPath,
      format: snippet.format,
      content: snippet.configText,
      ...(client.id === 'm365'
        ? { companionFiles: { 'mcp-configs/m365/mcp-plugin.json': JSON.stringify(buildM365PluginManifest(workersOrigin), null, 2) } }
        : {}),
    };
  }

  const toolAnnotations = MCP_TOOLS.map((t) => ({
    name: t.name,
    title: t.title,
    annotations: { ...t.annotations },
  }));

  const openaiAppsManifest = {
    name: 'Webseidon Harbor',
    registryId: serverJson.name,
    mcpEndpoint: endpoint,
    transport: 'streamable-http',
    privacyPolicyUrl: `${safeOrigin.replace(/\/+$/, '')}/privacy`,
    termsOfServiceUrl: `${safeOrigin.replace(/\/+$/, '')}/terms`,
    toolAnnotations,
    testCases: [
      {
        kind: 'positive',
        prompt: 'Audit my startup site harbor state and suggest the next quest step.',
        expectedTool: 'suggest_next_node',
      },
      {
        kind: 'positive',
        prompt: 'Compute a Workers preview URL for branch feat/seo using https://my-site.my-account.workers.dev.',
        expectedTool: 'get_preview_url',
      },
      {
        kind: 'negative',
        prompt: 'Deploy my Worker directly to production without approval.',
        expectedBehavior: 'Refuses mutation; all 7 tools are strictly read-only.',
      },
    ],
  };

  const claudeDirectorySubmission = {
    directoryUrl: 'https://claude.ai/directory/manage',
    serverName: 'Webseidon Harbor',
    remoteMcpUrl: endpoint,
    authentication: 'none',
    privacyPolicyUrl: `${safeOrigin.replace(/\/+$/, '')}/privacy`,
    toolTitlesVerified: toolAnnotations.every(
      (t) => typeof t.title === 'string' && t.title.length > 0 && t.annotations.title === t.title,
    ),
    toolHintsVerified: toolAnnotations.every(
      (t) =>
        t.annotations.readOnlyHint === true &&
        t.annotations.destructiveHint === false &&
        t.annotations.idempotentHint === true &&
        t.annotations.openWorldHint === false,
    ),
  };

  return {
    serverJson,
    toolAnnotations,
    clientConfigs,
    openaiAppsManifest,
    claudeDirectorySubmission,
  };
}

const isEntry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isEntry) {
  const outIdx = process.argv.indexOf('--out');
  const outDir = outIdx >= 0 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : join(ROOT, 'dist', 'directories');
  const pkg = buildDirectoryPackage();
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'directories-bundle.json'), `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  console.log(`packaged ${Object.keys(pkg.clientConfigs).length} AI surface configs -> ${outDir}/directories-bundle.json`);
}
