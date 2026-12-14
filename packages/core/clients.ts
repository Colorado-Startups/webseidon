/**
 * Canonical Desktop & Enterprise AI client registry and Streamable HTTP /mcp snippet builder,
 * derived from @colorado-startups/character-kit/registry with PRC data-sovereignty policy.
 */
import {
  AI_CLIENTS,
  PRC_BLOCKED_DOMAINS,
  getClient,
  type AiClientEntry,
  type RemoteConfigKind,
} from '@colorado-startups/character-kit/registry';

export type ClientFormat = 'json' | 'yaml' | 'toml';
type SnippetKind = RemoteConfigKind | 'portal';

export interface DesktopClient {
  readonly id: string;
  readonly label: string;
  readonly category: 'cloud' | 'desktop' | 'ide' | 'enterprise' | 'generic';
  readonly mcpConfigPath: string;
  readonly format: ClientFormat;
  readonly supportsLoopback?: boolean;
}

export { PRC_BLOCKED_DOMAINS };

export const PRC_DATA_SOVEREIGNTY_POLICY =
  `PRC-hosted cloud AI backends (${PRC_BLOCKED_DOMAINS.length} blocked domains) remain excluded for data sovereignty; all non-PRC desktop, local, and enterprise AI surfaces are supported.`;

interface ClientDescriptor {
  readonly client: DesktopClient;
  readonly kind: SnippetKind;
}

const SKIP_KIT_IDS = new Set(['ollama', 'cursor']);

function basenameOf(pathStr: string): string {
  const idx = pathStr.lastIndexOf('/');
  return idx >= 0 ? pathStr.slice(idx + 1) : pathStr;
}

function buildClientDescriptors(): { descriptors: ClientDescriptor[]; kitIdMap: Map<string, string> } {
  const descriptors: ClientDescriptor[] = [];
  const kitIdMap = new Map<string, string>();
  const cursorEntry = getClient('cursor');

  const push = (
    id: string,
    label: string,
    category: DesktopClient['category'],
    mcpConfigPath: string,
    format: ClientFormat,
    kind: SnippetKind,
    supportsLoopback = true,
  ) => {
    descriptors.push({
      client: { id, label, category, mcpConfigPath, format, ...(supportsLoopback ? { supportsLoopback: true } : {}) },
      kind,
    });
  };

  for (const entry of AI_CLIENTS) {
    if (SKIP_KIT_IDS.has(entry.id) || entry.remoteConfigKind === 'windsurfServerUrl') continue;

    const base = basenameOf(entry.configPath);
    if (entry.configFormat === 'portal') {
      const id = 'm365';
      kitIdMap.set(entry.id, id);
      push(id, entry.name, 'enterprise', `mcp-configs/${id}/declarative-agent.json`, 'json', 'portal', false);
    } else if (entry.id === 'grok') {
      kitIdMap.set(entry.id, entry.id);
      if (cursorEntry) kitIdMap.set(cursorEntry.id, entry.id);
      push(
        entry.id,
        `${entry.name} / ${cursorEntry?.name ?? 'Cursor'}`,
        'ide',
        (cursorEntry?.configPath ?? '.cursor/mcp.json').replace(/^~\//, ''),
        'json',
        cursorEntry?.remoteConfigKind ?? 'mcpServers',
      );
    } else if (entry.configFormat === 'toml' && entry.aliases.length > 0) {
      const id = entry.aliases[0];
      kitIdMap.set(entry.id, id);
      push(id, entry.name, 'cloud', entry.configPath.replace(/^~\//, ''), 'toml', entry.remoteConfigKind, false);
    } else if (entry.remoteConfigKind === 'vscodeServers') {
      const id = entry.aliases[0] ?? entry.id;
      kitIdMap.set(entry.id, id);
      push(id, entry.name, 'ide', entry.configPath, 'json', entry.remoteConfigKind);
    } else if (entry.remoteConfigKind === 'zedContextServers') {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, 'ide', `mcp-configs/${entry.id}/${base}`, 'json', entry.remoteConfigKind);
    } else if (entry.remoteConfigKind === 'opencodeMcp') {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, 'desktop', base, 'json', entry.remoteConfigKind);
    } else if (entry.remoteConfigKind === 'gooseYaml') {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, 'desktop', `mcp-configs/${entry.id}/${base}`, 'yaml', entry.remoteConfigKind);
    } else if (entry.id === 'antigravity') {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, 'desktop', `mcp-configs/${entry.id}/${base}`, 'json', 'windsurfServerUrl');
    } else {
      kitIdMap.set(entry.id, entry.id);
      const mcpConfigPath = !entry.configPath.startsWith('~') && !entry.configPath.startsWith('.')
        ? '.mcp.json'
        : entry.configPath.startsWith('~/.config/')
          ? entry.configPath.replace(/^~\/\.config\//, '.')
          : `mcp-configs/${entry.id}/${base}`;
      const primaryLabel = entry.aliases.length === 1 ? entry.name.split('/')[0].trim() : entry.name;
      push(entry.id, primaryLabel, 'desktop', mcpConfigPath, 'json', entry.remoteConfigKind);

      if (entry.aliases.length === 1 && entry.remoteConfigKind === 'mcpServers') {
        const aliasId = entry.aliases[0];
        const aliasLabel = entry.name.split('/')[1]?.trim() ?? aliasId;
        push(aliasId, aliasLabel, 'desktop', `mcp-configs/${aliasId}/${aliasId}_mcp_servers.json`, 'json', entry.remoteConfigKind);
      }
    }
  }

  push('generic', 'Any Streamable HTTP AI', 'generic', 'mcp-configs/generic/mcp.json', 'json', 'mcpServers');
  return { descriptors, kitIdMap };
}

const REGISTRY_STATE = buildClientDescriptors();
const DESCRIPTOR_BY_ID = new Map(REGISTRY_STATE.descriptors.map((d) => [d.client.id, d]));

export const DESKTOP_CLIENTS: readonly DesktopClient[] = REGISTRY_STATE.descriptors.map((d) => d.client);

export function resolveClientId(rawClient?: string): string {
  const key = String(rawClient ?? '').trim().toLowerCase();
  if (!key) return 'claude';
  if (DESCRIPTOR_BY_ID.has(key)) return key;
  const kitEntry: AiClientEntry | null = getClient(key);
  const mapped = kitEntry ? REGISTRY_STATE.kitIdMap.get(kitEntry.id) : undefined;
  return mapped && DESCRIPTOR_BY_ID.has(mapped) ? mapped : 'claude';
}

function isBlockedPrcHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, '');
  if (!host) return false;
  if (host === 'cn' || host.endsWith('.cn')) return true;
  return PRC_BLOCKED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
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
    if (isBlockedPrcHost(parsed.hostname)) return fallback;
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
  const { client, kind } = DESCRIPTOR_BY_ID.get(resolvedId) ?? REGISTRY_STATE.descriptors[0];

  let config: Record<string, unknown>;
  let configText: string | undefined;

  if (kind === 'tomlMcpServers') {
    config = { mcp_servers: { webseidon: { url: endpoint, transport: 'streamable_http' } } };
    configText = ['[mcp_servers.webseidon]', `url = "${endpoint}"`, 'transport = "streamable_http"'].join('\n');
  } else if (kind === 'vscodeServers') {
    config = { servers: { webseidon: { type: 'http', url: endpoint } } };
  } else if (kind === 'opencodeMcp') {
    config = { $schema: 'https://opencode.ai/config.json', mcp: { webseidon: { type: 'remote', url: endpoint, enabled: true } } };
  } else if (kind === 'zedContextServers') {
    config = { context_servers: { webseidon: { url: endpoint } } };
  } else if (kind === 'gooseYaml') {
    config = { extensions: { webseidon: { name: 'Webseidon', type: 'streamable_http', uri: endpoint, enabled: true, timeout: 300 } } };
    configText = [
      'extensions:',
      '  webseidon:',
      '    name: Webseidon',
      '    type: streamable_http',
      `    uri: ${endpoint}`,
      '    enabled: true',
      '    timeout: 300',
    ].join('\n');
  } else if (kind === 'windsurfServerUrl') {
    config = { mcpServers: { webseidon: { serverUrl: endpoint } } };
  } else if (kind === 'portal') {
    config = {
      $schema: 'https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.4/schema.json',
      version: 'v1.4',
      name: 'Webseidon',
      description: 'Audit website structure, theme, SEO, AEO, and Cloudflare Free Edge over Remote /mcp.',
      instructions:
        'Connect to the Webseidon Streamable HTTP /mcp action to inspect Voyage nodes, Adventure skills, Boss Audits, preview URLs, and blueprints without modifying user credentials.',
      actions: [{ id: 'webseidon', file: 'mcp-plugin.json' }],
    };
  } else {
    config = { mcpServers: { webseidon: { type: 'http', url: endpoint } } };
  }

  return {
    clientId: client.id,
    configPath: client.mcpConfigPath,
    format: client.format,
    endpoint,
    config,
    configText: configText ?? JSON.stringify(config, null, 2),
  };
}

export function buildM365PluginManifest(workersUrl: string): Record<string, unknown> {
  const endpoint = `${sanitizeWorkersUrl(workersUrl).replace(/\/+$/, '')}/mcp`;
  return {
    $schema: 'https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json',
    schema_version: 'v2.4',
    name_for_human: 'Webseidon',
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
