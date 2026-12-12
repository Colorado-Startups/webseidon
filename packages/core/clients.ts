/**
 * Canonical 13+ Desktop & Enterprise AI client registry and Streamable HTTP /mcp snippet builder.
 * Supports all major AI surfaces while keeping the PRC-hosted data-sovereignty guardrail.
 */

export type ClientFormat = 'json' | 'yaml' | 'toml';

export interface DesktopClient {
  readonly id: string;
  readonly label: string;
  readonly category: 'cloud' | 'desktop' | 'ide' | 'enterprise' | 'generic';
  readonly mcpConfigPath: string;
  readonly format: ClientFormat;
  readonly supportsLoopback?: boolean;
}

export const PRC_DATA_SOVEREIGNTY_POLICY =
  'PRC-hosted cloud AI backends remain excluded for data sovereignty; all non-PRC desktop, local, and enterprise AI surfaces are supported.';

export const DESKTOP_CLIENTS: readonly DesktopClient[] = [
  { id: 'chatgpt', label: 'ChatGPT / Codex', category: 'cloud', mcpConfigPath: '.codex/config.toml', format: 'toml' },
  { id: 'vscode', label: 'VS Code / Copilot', category: 'ide', mcpConfigPath: '.vscode/mcp.json', format: 'json', supportsLoopback: true },
  { id: 'claude', label: 'Claude Desktop / Code', category: 'desktop', mcpConfigPath: '.mcp.json', format: 'json', supportsLoopback: true },
  { id: 'grok', label: 'Grok Build / Cursor', category: 'ide', mcpConfigPath: '.cursor/mcp.json', format: 'json', supportsLoopback: true },
  { id: 'devin', label: 'Devin Desktop / CLI', category: 'desktop', mcpConfigPath: '.devin/mcp_config.json', format: 'json', supportsLoopback: true },
  { id: 'opencode', label: 'OpenCode', category: 'desktop', mcpConfigPath: 'opencode.json', format: 'json', supportsLoopback: true },
  { id: 'lmstudio', label: 'LM Studio', category: 'desktop', mcpConfigPath: 'mcp-configs/lmstudio/mcp.json', format: 'json', supportsLoopback: true },
  { id: 'antigravity', label: 'Antigravity', category: 'desktop', mcpConfigPath: 'mcp-configs/antigravity/mcp_config.json', format: 'json', supportsLoopback: true },
  { id: 'anythingllm', label: 'AnythingLLM', category: 'desktop', mcpConfigPath: 'mcp-configs/anythingllm/anythingllm_mcp_servers.json', format: 'json', supportsLoopback: true },
  { id: 'goose', label: 'Goose Desktop', category: 'desktop', mcpConfigPath: 'mcp-configs/goose/config.yaml', format: 'yaml', supportsLoopback: true },
  { id: 'zed', label: 'Zed Desktop', category: 'ide', mcpConfigPath: 'mcp-configs/zed/settings.json', format: 'json', supportsLoopback: true },
  { id: 'm365', label: 'Microsoft 365 Copilot', category: 'enterprise', mcpConfigPath: 'mcp-configs/m365/declarative-agent.json', format: 'json' },
  { id: 'generic', label: 'Any Streamable HTTP AI', category: 'generic', mcpConfigPath: 'mcp-configs/generic/mcp.json', format: 'json', supportsLoopback: true },
];

const CLIENT_ALIASES: Record<string, string> = {
  cursor: 'grok',
  codex: 'chatgpt',
  copilot: 'vscode',
};

export function resolveClientId(rawClient?: string): string {
  const key = String(rawClient ?? '').trim().toLowerCase();
  const mapped = CLIENT_ALIASES[key] ?? key;
  return DESKTOP_CLIENTS.some((c) => c.id === mapped) ? mapped : 'claude';
}

export function sanitizeSiteSlug(rawName: unknown, fallback = 'my-startup-site'): string {
  const clean = String(rawName ?? fallback)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || fallback;
}

export function sanitizeWorkersUrl(rawUrl: unknown, fallbackSiteName = 'my-startup-site'): string {
  const fallback = `https://${sanitizeSiteSlug(fallbackSiteName)}.workers.dev`;
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl);
    const isLocalHttp = parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
    if (parsed.protocol === 'https:' || isLocalHttp) {
      return parsed.origin;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export interface McpSnippet {
  readonly clientId: string;
  readonly configPath: string;
  readonly format: ClientFormat;
  readonly endpoint: string;
  readonly config: Record<string, unknown>;
  readonly configText: string;
}

export function buildMcpSnippet(workersUrl: string, clientId?: string): McpSnippet {
  const resolvedId = resolveClientId(clientId);
  const safeOrigin = sanitizeWorkersUrl(workersUrl);
  const endpoint = `${safeOrigin.replace(/\/+$/, '')}/mcp`;
  const client = DESKTOP_CLIENTS.find((c) => c.id === resolvedId) ?? DESKTOP_CLIENTS[0];

  if (client.id === 'chatgpt') {
    const config = {
      mcp_servers: {
        webseidon: {
          url: endpoint,
          transport: 'streamable_http',
        },
      },
    };
    const configText = [
      '[mcp_servers.webseidon]',
      `url = "${endpoint}"`,
      'transport = "streamable_http"',
    ].join('\n');
    return { clientId: client.id, configPath: client.mcpConfigPath, format: 'toml', endpoint, config, configText };
  }

  if (client.id === 'vscode') {
    const config = { servers: { webseidon: { type: 'http', url: endpoint } } };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: 'json', endpoint, config, configText: JSON.stringify(config, null, 2) };
  }

  if (client.id === 'opencode') {
    const config = {
      $schema: 'https://opencode.ai/config.json',
      mcp: { webseidon: { type: 'remote', url: endpoint, enabled: true } },
    };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: 'json', endpoint, config, configText: JSON.stringify(config, null, 2) };
  }

  if (client.id === 'zed') {
    const config = { context_servers: { webseidon: { url: endpoint } } };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: 'json', endpoint, config, configText: JSON.stringify(config, null, 2) };
  }

  if (client.id === 'goose') {
    const config = {
      extensions: {
        webseidon: {
          name: 'Webseidon Harbor',
          type: 'streamable_http',
          uri: endpoint,
          enabled: true,
          timeout: 300,
        },
      },
    };
    const configText = [
      'extensions:',
      '  webseidon:',
      '    name: Webseidon Harbor',
      '    type: streamable_http',
      `    uri: ${endpoint}`,
      '    enabled: true',
      '    timeout: 300',
    ].join('\n');
    return { clientId: client.id, configPath: client.mcpConfigPath, format: 'yaml', endpoint, config, configText };
  }

  if (client.id === 'antigravity') {
    const config = { mcpServers: { webseidon: { serverUrl: endpoint } } };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: 'json', endpoint, config, configText: JSON.stringify(config, null, 2) };
  }

  if (client.id === 'm365') {
    const config = {
      $schema: 'https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.4/schema.json',
      version: 'v1.4',
      name: 'Webseidon Harbor',
      description: 'Audit website structure, theme, SEO, AEO, and Cloudflare Free Edge over Remote /mcp.',
      instructions:
        'Connect to the Webseidon Streamable HTTP /mcp action to inspect Voyage nodes, Adventure skills, Boss Audits, preview URLs, and blueprints without modifying user credentials.',
      actions: [{ id: 'webseidon', file: 'mcp-plugin.json' }],
    };
    return { clientId: client.id, configPath: client.mcpConfigPath, format: 'json', endpoint, config, configText: JSON.stringify(config, null, 2) };
  }

  const config = { mcpServers: { webseidon: { type: 'http', url: endpoint } } };
  return { clientId: client.id, configPath: client.mcpConfigPath, format: 'json', endpoint, config, configText: JSON.stringify(config, null, 2) };
}

export function buildM365PluginManifest(workersUrl: string): Record<string, unknown> {
  const endpoint = `${sanitizeWorkersUrl(workersUrl).replace(/\/+$/, '')}/mcp`;
  return {
    $schema: 'https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json',
    schema_version: 'v2.4',
    name_for_human: 'Webseidon Harbor',
    description_for_human: 'Read-only website Voyage, 8 Adventures, Boss Audits, and Cloudflare Workers preview links.',
    namespace: 'webseidon',
    functions: [
      { name: 'audit_harbor', description: 'Evaluate Harbor state and boss readiness.' },
      { name: 'suggest_next_node', description: 'Recommend the next Voyage, Adventure, or Boss step.' },
      { name: 'get_preview_url', description: 'Build a Cloudflare Workers preview URL and audit checklist.' },
    ],
    runtimes: [
      {
        type: 'RemoteMCPServer',
        auth: { type: 'None' },
        spec: { url: endpoint },
        run_for_functions: ['audit_harbor', 'suggest_next_node', 'get_preview_url'],
      },
    ],
  };
}
