/**
 * Zero-dependency stored PKZIP archive builder and multi-surface MCP setup ZIP generator.
 */
import { DESKTOP_CLIENTS, buildM365PluginManifest, buildMcpSnippet } from './clients.ts';
import { exportHarborSnapshot, normalizeState } from './harbor-model.ts';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function createStoredZip(files: Record<string, Uint8Array | string>): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const [rawName, rawContent] of Object.entries(files)) {
    const nameBytes = enc.encode(rawName);
    const data = rawContent instanceof Uint8Array ? rawContent : enc.encode(String(rawContent));
    const crc = crc32(data);

    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    localParts.push(lh, data);
    centralParts.push(ch);
    offset += lh.length + data.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, centralParts.length, true);
  ev.setUint16(10, centralParts.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + centralSize + 22;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of [...localParts, ...centralParts, eocd]) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function mcpMergeGuide(endpoint: string): string {
  const rows = DESKTOP_CLIENTS.map((c) => `- **${c.label}** (\`${c.id}\`, \`${c.format}\`): \`${c.mcpConfigPath}\` (untested export)`);
  return [
    `# Untested MCP Config Exports (${DESKTOP_CLIENTS.length} Surfaces)`,
    '',
    `Remote endpoint: ${endpoint}`,
    '',
    'Generated config files are untested exports; run an actual `/mcp` tool call in your client to verify pairing.',
    '',
    '## Provider Subscriptions & Policy',
    '',
    '- Cloud and commercial AI clients require your own separate account or subscription with that provider; Webseidon never bills or subscribes automatically.',
    '- Direct Streamable HTTP `/mcp` pairing remains required; identity/Persona-based OpenAI directory submission is declined by owner policy.',
    '- GitHub and Cloudflare account creation, 2FA/recovery, terms, and any billing stay provider-owned (`https://github.com/signup` and `https://dash.cloudflare.com/sign-up`).',
    '- Requests go only to your connected AI app and Worker; blocked domains use isBlockedPrcDomain().',
    '',
    'Workspace configs at the ZIP root load directly in project folders; files under `mcp-configs/` merge cleanly into global client configs:',
    '',
    ...rows,
    '',
  ].join('\n');
}

function defaultSkillMd(siteName: string, endpoint: string): string {
  return `---
name: webseidon-site
description: Guide AI assistants when building, auditing, and shipping ${siteName} on Cloudflare Free Workers with Remote /mcp.
---

# Webseidon Site Assistant (${siteName})

- Remote Streamable HTTP \`/mcp\`: \`${endpoint}\`
- Design Floor: Light-only ground (\`#FFFFFF\`, \`#EBF5FE\`), State Blue ink \`#001970\`, zero dark gradients
- Edge Rule: Keep \`assets.run_worker_first\` strictly scoped to \`["/mcp", "/api/*"]\`
- Adventures: Structure, Theme, Brand, SEO, AEO (\`/llms.txt\` + JSON-LD), Security CSP, Domain/DNSSEC, Launch Loop
`;
}

export function buildSetupBundle({
  siteName,
  workersUrl,
  harborSnapshot,
}: {
  siteName: string;
  workersUrl: string;
  harborSnapshot?: unknown;
}): Uint8Array {
  const safe = normalizeState({ siteName, workersUrl });
  const endpoint = `${safe.workersUrl.replace(/\/+$/, '')}/mcp`;
  const snapshotPayload = harborSnapshot ?? exportHarborSnapshot(safe);
  const entries: Record<string, string> = {};

  for (const client of DESKTOP_CLIENTS) {
    const snippet = buildMcpSnippet(safe.workersUrl, client.id);
    entries[client.mcpConfigPath] = `${snippet.configText}\n`;
    if (client.id === 'm365') {
      entries['mcp-configs/m365/mcp-plugin.json'] = `${JSON.stringify(buildM365PluginManifest(safe.workersUrl), null, 2)}\n`;
    }
  }

  entries['mcp-configs/README.md'] = mcpMergeGuide(endpoint);
  entries['.agents/skills/webseidon-site/SKILL.md'] = defaultSkillMd(safe.siteName, endpoint);
  entries['.github/copilot-instructions.md'] =
    `# Webseidon Site (${safe.siteName})\n\n- Remote /mcp: ${endpoint}\n- Light-only floor: #001970\n- Scoped run_worker_first: ["/mcp", "/api/*"]\n`;
  entries['.webseidon/harbor.json'] = `${JSON.stringify(snapshotPayload, null, 2)}\n`;
  return createStoredZip(entries);
}
