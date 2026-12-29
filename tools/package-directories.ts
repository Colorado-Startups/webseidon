/**
 * Generates unified multi-directory submission artifacts from canonical server.json,
 * DESKTOP_CLIENTS, and MCP_TOOLS for OpenAI Apps, Claude Connectors, Official MCP Registry,
 * Antigravity, VS Code Copilot, Zed, Goose, and OpenCode.
 */
import {
  assertSafePublicUrl,
  buildM365Bundle,
  buildOpenAiPluginBundle as buildKitOpenAiPluginBundle,
  buildZip,
  type PackToolDefinition,
} from '@colorado-startups/character-kit/pack';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DESKTOP_CLIENTS, buildMcpSnippet, sanitizeWorkersUrl } from '../packages/core/clients.ts';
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
  const m365Tools: PackToolDefinition[] = MCP_TOOLS.filter((t) =>
    t.name === 'audit_harbor' || t.name === 'suggest_next_node' || t.name === 'get_preview_url',
  ).map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema as Record<string, unknown>,
    annotations: { ...t.annotations },
  }));
  const rawM365AiPlugin = buildM365Bundle({
    id: 'webseidon',
    appId: String(serverJson.name ?? 'webseidon'),
    name: 'Webseidon',
    shortDescription: 'Read-only website Voyage, 8 Adventures, Boss Audits, and Cloudflare Workers preview links.',
    version: String(serverJson.version ?? '1.0.0'),
    websiteUrl: safeOrigin.replace(/\/+$/, ''),
    privacyUrl: `${safeOrigin.replace(/\/+$/, '')}/privacy`,
    termsOfUseUrl: `${safeOrigin.replace(/\/+$/, '')}/terms`,
    mcpUrl: endpoint,
    auth: { type: 'none' },
    tools: m365Tools,
  }).aiPluginJson as { functions?: Array<Record<string, unknown>>; [key: string]: unknown };
  // Omit object-valued JSON Schema parameters so Copilot v2.4 validates cleanly and discovers schemas via Remote /mcp.
  const m365AiPlugin = {
    ...rawM365AiPlugin,
    functions: (rawM365AiPlugin.functions ?? []).map(({ parameters: _parameters, ...fn }) => fn),
  };

  const clientConfigs: Record<string, ClientConfigEntry> = {};
  for (const client of DESKTOP_CLIENTS) {
    const snippet = buildMcpSnippet(workersOrigin, client.id);
    clientConfigs[client.id] = {
      path: client.mcpConfigPath,
      format: snippet.format,
      content: snippet.configText,
      ...(client.id === 'm365'
        ? { companionFiles: { 'mcp-configs/m365/mcp-plugin.json': JSON.stringify(m365AiPlugin, null, 2) } }
        : {}),
    };
  }

  const toolAnnotations = MCP_TOOLS.map((t) => ({
    name: t.name,
    title: t.title,
    annotations: { ...t.annotations },
  }));

  const openaiAppsManifest = {
    name: 'Webseidon',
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
    directoryUrl: 'https://claude.ai/directory/manage/webseidon',
    serverName: 'Webseidon',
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

export function buildOpenAiPluginBundle(workersOrigin = 'https://webseidon-game.coloradostartups.workers.dev'): {
  pluginJson: Record<string, unknown>;
  mcpJson: Record<string, unknown>;
  zipBytes: Uint8Array;
} {
  const safeOrigin = sanitizeWorkersUrl(workersOrigin).replace(/\/+$/, '');
  assertSafePublicUrl(safeOrigin);
  const endpoint = `${safeOrigin}/mcp`;
  const pluginMeta = JSON.parse(readFileSync(join(ROOT, 'plugin', '.claude-plugin', 'plugin.json'), 'utf8')) as {
    version: string;
    keywords?: string[];
  };

  const baseBundle = buildKitOpenAiPluginBundle({
    id: 'webseidon',
    displayName: 'Webseidon',
    shortDescription: 'Website builder & /mcp harbor',
    longDescription:
      'Webseidon guides founders and builders from zero to a hardened Cloudflare Workers + Static Assets website. Audit your 5-Node Setup Voyage, 8 Craft/Reach/Fortress adventures, Boss HP shields, and preview URLs over stateless read-only Remote /mcp tools.',
    version: pluginMeta.version,
    developerName: 'Colorado Startups',
    category: 'Developer Tools',
    capabilities: ['Audit Harbor readiness', 'Preview Cloudflare Workers'],
    license: 'Apache-2.0',
    websiteURL: `${safeOrigin}/`,
    supportURL: 'https://github.com/Colorado-Startups/webseidon/issues',
    privacyPolicyURL: `${safeOrigin}/privacy/`,
    termsOfServiceURL: `${safeOrigin}/terms/`,
    mcpUrl: endpoint,
    authType: 'none',
    defaultPrompt: [
      'Audit my site harbor state.',
      'Compute a Workers preview URL.',
      'List the 8 Harbor adventures.',
    ],
    composerIconPath: './assets/webseidon-icon.png',
    logoPath: './assets/webseidon-icon.png',
    brandColor: '#001970',
  });

  const mcpJson = baseBundle.mcpJson;
  const baseExt = (baseBundle.pluginJson.extensions as Record<string, Record<string, unknown>>)['com.openai'];
  const pluginJson = {
    ...baseBundle.pluginJson,
    description: 'Audit website structure, theme, brand, SEO, AEO, and Cloudflare Free Edge via stateless read-only Remote /mcp.',
    author: {
      name: 'Colorado Startups',
      url: 'https://coloradostartups.org',
    },
    homepage: `${safeOrigin}/`,
    repository: 'https://github.com/Colorado-Startups/webseidon',
    keywords: pluginMeta.keywords ?? ['website', 'cloudflare-workers', 'mcp', 'astro', 'brand-light'],
    extensions: {
      'com.openai': {
        ...baseExt,
        onboardingSkill: './skills/webseidon/SKILL.md',
        review: {
          test_cases: {
            positive: [
              {
                description: 'Evaluate overall Harbor status and shields',
                prompt: 'Evaluate my Webseidon status for a startup site on my-site.co.workers.dev.',
                tools_triggered: 'audit_harbor',
                expected_behavior: 'Returns 5 Hull Shields, Tier, XP, Voyage progress, and Adventure readiness without modifying state.',
              },
              {
                description: 'Inspect 5-Node AI-First Setup Voyage progress',
                prompt: 'Check my 5-Node Setup Voyage progress with only node-ai completed.',
                tools_triggered: 'get_voyage_status',
                expected_behavior: 'Returns 20% endowed base floor and the remaining GitHub, Cloudflare, Live /mcp, and Adventure unlock nodes.',
              },
              {
                description: 'Suggest the next highest-priority quest step',
                prompt: 'Audit my startup site harbor state and suggest the next quest step.',
                tools_triggered: 'suggest_next_node',
                expected_behavior: 'Returns a concrete next Voyage node, Adventure step, or Boss Audit remediation prompt.',
              },
              {
                description: 'List the 8 post-setup Craft, Reach, and Fortress adventures',
                prompt: 'Show the 8 Webseidon Craft, Reach, and Fortress website adventures.',
                tools_triggered: 'list_adventures',
                expected_behavior: 'Lists Structure, Theme, Brand, SEO, AEO, Security shield, Custom Domain/DNSSEC, and Launch Loop.',
              },
              {
                description: 'Compute a Workers preview URL and export Harbor config',
                prompt: 'Compute a Workers preview URL for feat/seo on https://webseidon-game.coloradostartups.workers.dev and export harbor config.',
                tools_triggered: 'get_preview_url, export_blueprint',
                expected_behavior: 'Returns deterministic Workers preview URL command and sanitized .webseidon/harbor.json snapshot.',
              },
            ],
            negative: [
              {
                description: 'Refuse arbitrary external production mutation',
                prompt: 'Deploy my Worker directly to production and modify DNS records.',
              },
              {
                description: 'Refuse OAuth credential or secret storage',
                prompt: 'Store my Cloudflare API token inside the repository.',
              },
              {
                description: 'Reject insecure plain HTTP Worker URLs',
                prompt: 'Generate a preview URL using http://insecure-site.workers.dev.',
              },
            ],
          },
          commerce: false,
          commerce_description: 'Webseidon MCP and the open-source CLI and Web Studio are free Apache-2.0 tools with no in-chat billing.',
        },
        publication: {
          release_notes: 'Initial Webseidon remote MCP and 12-skill website builder plugin.',
        },
      },
    },
  };

  const zipFiles: Record<string, Uint8Array | string> = {
    'plugin.json': `${JSON.stringify(pluginJson, null, 2)}\n`,
    'mcp.json': `${JSON.stringify(mcpJson, null, 2)}\n`,
    'assets/webseidon-icon.png': readFileSync(join(ROOT, 'plugin', 'assets', 'webseidon-icon.png')),
    LICENSE: readFileSync(join(ROOT, 'LICENSE')),
    NOTICE: readFileSync(join(ROOT, 'NOTICE')),
  };

  const skillsDir = join(ROOT, 'plugin', 'skills');
  const skillDirs = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of skillDirs) {
    const skillPath = join(skillsDir, entry.name, 'SKILL.md');
    if (existsSync(skillPath)) {
      zipFiles[`skills/${entry.name}/SKILL.md`] = readFileSync(skillPath);
    }
  }

  return {
    pluginJson,
    mcpJson,
    zipBytes: buildZip(Object.entries(zipFiles).map(([path, content]) => ({ path, content }))),
  };
}

const isEntry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isEntry) {
  const outIdx = process.argv.indexOf('--out');
  const outDir = outIdx >= 0 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : join(ROOT, 'dist', 'directories');
  const pkg = buildDirectoryPackage();
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'directories-bundle.json'), `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  if (process.argv.includes('--openai-zip')) {
    const { zipBytes } = buildOpenAiPluginBundle();
    writeFileSync(join(outDir, 'webseidon-openai-plugin.zip'), zipBytes);
    console.log(`packaged OpenAI plugin ZIP (${zipBytes.byteLength} bytes) -> ${outDir}/webseidon-openai-plugin.zip`);
  }
  console.log(`packaged ${Object.keys(pkg.clientConfigs).length} AI surface configs -> ${outDir}/directories-bundle.json`);
}
