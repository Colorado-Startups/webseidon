#!/usr/bin/env node

// node_modules/@colorado-startups/character-kit/packages/pack/cli.mjs
import { mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

// node_modules/@colorado-startups/character-kit/packages/pack/zip.mjs
import { deflateRawSync } from "node:zlib";
var DOS_EPOCH_TIME = 0;
var DOS_EPOCH_DATE = 33;
var UTF8_FLAG = 2048;
var enc = new TextEncoder();
var CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? (3988292384 ^ c >>> 1) >>> 0 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();
function crc32(bytes) {
  let crc = 4294967295;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}
function normalizeZipPath(rawPath) {
  if (typeof rawPath !== "string" || rawPath.length === 0) {
    throw new TypeError("ZIP entry path must be a non-empty string");
  }
  if (rawPath.includes("\0") || rawPath.includes("\\")) {
    throw new TypeError(`ZIP entry path contains invalid characters: ${rawPath}`);
  }
  if (rawPath.startsWith("/")) {
    throw new TypeError(`ZIP entry path must be relative: ${rawPath}`);
  }
  const parts = rawPath.split("/");
  const clean = [];
  for (const seg of parts) {
    if (!seg || seg === "." || seg === "..") {
      throw new TypeError(`ZIP entry path contains invalid segment: ${rawPath}`);
    }
    clean.push(seg);
  }
  const joined = clean.join("/");
  if (enc.encode(joined).length > 65535) {
    throw new RangeError(`ZIP entry path exceeds 65535 bytes: ${joined}`);
  }
  return joined;
}
function toBytes(content) {
  if (typeof content === "string") return enc.encode(content);
  if (content instanceof Uint8Array) return content;
  if (ArrayBuffer.isView(content)) {
    return new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
  }
  throw new TypeError("ZIP entry content must be a string or Uint8Array");
}
function u16(view, offset, val) {
  view.setUint16(offset, val & 65535, true);
}
function u32(view, offset, val) {
  view.setUint32(offset, val >>> 0, true);
}
function buildZip(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new TypeError("buildZip requires a non-empty array of entries");
  }
  if (entries.length > 65535) {
    throw new RangeError("ZIP archive cannot contain more than 65535 entries");
  }
  const seen = /* @__PURE__ */ new Set();
  const normalized = entries.map((entry) => {
    if (!entry || typeof entry !== "object") {
      throw new TypeError("Each ZIP entry must be an object with path and content");
    }
    const cleanPath = normalizeZipPath(entry.path);
    if (seen.has(cleanPath)) {
      throw new TypeError(`Duplicate ZIP entry path: ${cleanPath}`);
    }
    seen.add(cleanPath);
    const raw = toBytes(entry.content);
    const deflated = raw.length > 0 ? deflateRawSync(raw) : raw;
    const useDeflate = raw.length > 0 && deflated.length < raw.length;
    const payload = useDeflate ? deflated : raw;
    return {
      path: cleanPath,
      nameBytes: enc.encode(cleanPath),
      method: useDeflate ? 8 : 0,
      crc: crc32(raw),
      rawSize: raw.length,
      compSize: payload.length,
      payload
    };
  });
  normalized.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const item of normalized) {
    const localHeader = new Uint8Array(30 + item.nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    u32(lv, 0, 67324752);
    u16(lv, 4, 20);
    u16(lv, 6, UTF8_FLAG);
    u16(lv, 8, item.method);
    u16(lv, 10, DOS_EPOCH_TIME);
    u16(lv, 12, DOS_EPOCH_DATE);
    u32(lv, 14, item.crc);
    u32(lv, 18, item.compSize);
    u32(lv, 22, item.rawSize);
    u16(lv, 26, item.nameBytes.length);
    u16(lv, 28, 0);
    localHeader.set(item.nameBytes, 30);
    const centralHeader = new Uint8Array(46 + item.nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    u32(cv, 0, 33639248);
    u16(cv, 4, 798);
    u16(cv, 6, 20);
    u16(cv, 8, UTF8_FLAG);
    u16(cv, 10, item.method);
    u16(cv, 12, DOS_EPOCH_TIME);
    u16(cv, 14, DOS_EPOCH_DATE);
    u32(cv, 16, item.crc);
    u32(cv, 20, item.compSize);
    u32(cv, 24, item.rawSize);
    u16(cv, 28, item.nameBytes.length);
    u16(cv, 30, 0);
    u16(cv, 32, 0);
    u16(cv, 34, 0);
    u16(cv, 36, 0);
    u32(cv, 38, 33188 << 16);
    u32(cv, 42, offset);
    centralHeader.set(item.nameBytes, 46);
    localParts.push(localHeader, item.payload);
    centralParts.push(centralHeader);
    offset += localHeader.length + item.payload.length;
  }
  let cdSize = 0;
  for (const part of centralParts) cdSize += part.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  u32(ev, 0, 101010256);
  u16(ev, 4, 0);
  u16(ev, 6, 0);
  u16(ev, 8, normalized.length);
  u16(ev, 10, normalized.length);
  u32(ev, 12, cdSize);
  u32(ev, 16, offset);
  u16(ev, 20, 0);
  const totalSize = offset + cdSize + eocd.length;
  const archive = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  archive.set(eocd, cursor);
  return archive;
}

// node_modules/@colorado-startups/character-kit/packages/pack/manifests.mjs
var SERVER_SCHEMA_URL = "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json";
var PRC_BLOCKED_DOMAINS = Object.freeze([
  "deepseek.com",
  "moonshot.ai",
  "moonshot.cn",
  "zhipuai.cn",
  "bigmodel.cn",
  "baichuan-ai.com",
  "minimax.chat",
  "minimaxi.com",
  "01.ai",
  "aliyun.com",
  "alibabacloud.com",
  "aliyuncs.com",
  "volces.com",
  "bytedance.com",
  "baidu.com",
  "tencent.com",
  "sensetime.com",
  "lingyiwanwu.com"
]);
function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function stripTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return value.slice(0, end);
}
function stripTrailingDots(value) {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 46) {
    end -= 1;
  }
  return value.slice(0, end);
}
function requireNonEmptyString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(`${label} must be a non-empty string`);
  }
  return value.trim();
}
function isBlockedPrcHost(hostname) {
  const normalized = stripTrailingDots(String(hostname || "").trim().toLowerCase());
  if (!normalized) return false;
  if (normalized === "cn" || normalized.endsWith(".cn")) return true;
  return PRC_BLOCKED_DOMAINS.some((domain) => normalized === domain || normalized.endsWith(`.${domain}`));
}
function assertSafePublicUrl(rawUrl, label = "URL", opts = {}) {
  const clean = requireNonEmptyString(rawUrl, label);
  for (let i = 0; i < clean.length; i += 1) {
    const code = clean.charCodeAt(i);
    if (code <= 31 || code === 127 || code === 34 || code === 39 || code === 32) {
      throw new TypeError(`${label} contains unsafe whitespace, quotes, or control characters`);
    }
  }
  const hasHttpsPrefix = clean.startsWith("https://");
  const hasLocalHttpPrefix = opts.allowLocalhostHttp === true && (clean.startsWith("http://localhost:") || clean.startsWith("http://localhost/") || clean === "http://localhost" || clean.startsWith("http://127.0.0.1:") || clean.startsWith("http://127.0.0.1/") || clean === "http://127.0.0.1");
  if (!hasHttpsPrefix && !hasLocalHttpPrefix) {
    throw new TypeError(`${label} must start with https://`);
  }
  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    throw new TypeError(`${label} is not a valid URL: ${clean}`);
  }
  const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(opts.allowLocalhostHttp === true && isLocal && parsed.protocol === "http:")) {
    throw new TypeError(`${label} must use https:// (got ${parsed.protocol})`);
  }
  if (parsed.username || parsed.password) {
    throw new TypeError(`${label} must not embed credentials`);
  }
  if (isBlockedPrcHost(parsed.hostname)) {
    throw new TypeError(`${label} references a blocked PRC-hosted domain: ${parsed.hostname}`);
  }
  return parsed;
}
function validateToolAnnotations(tools) {
  if (!Array.isArray(tools) || tools.length === 0) {
    throw new TypeError("tools must be a non-empty array");
  }
  const seen = /* @__PURE__ */ new Set();
  return tools.map((tool, index) => {
    if (!isPlainObject(tool)) {
      throw new TypeError(`tools[${index}] must be an object`);
    }
    const name = requireNonEmptyString(tool.name, `tools[${index}].name`);
    if (seen.has(name)) {
      throw new TypeError(`Duplicate tool name: ${name}`);
    }
    seen.add(name);
    const description = requireNonEmptyString(tool.description, `tools[${index}].description`);
    if (!isPlainObject(tool.inputSchema)) {
      throw new TypeError(`tools[${index}].inputSchema must be an object`);
    }
    if (!isPlainObject(tool.annotations)) {
      throw new TypeError(`Tool "${name}" must define annotations`);
    }
    const title = requireNonEmptyString(tool.annotations.title, `Tool "${name}" annotations.title`);
    return {
      name,
      description,
      inputSchema: tool.inputSchema,
      annotations: { ...tool.annotations, title }
    };
  });
}
function jsonText(obj) {
  return `${JSON.stringify(obj, null, 2)}
`;
}
function expandUrlTemplateForCheck(url, label) {
  if (!url.startsWith("https://")) {
    throw new TypeError(`${label} must start with https://`);
  }
  let out = "";
  let i = 0;
  while (i < url.length) {
    const ch = url[i];
    if (ch === "{") {
      const close = url.indexOf("}", i + 1);
      if (close === -1) {
        throw new TypeError(`${label} has an unclosed placeholder`);
      }
      const name = url.slice(i + 1, close);
      if (!name || name.includes("{") || !/^[A-Za-z0-9_.-]+$/.test(name)) {
        throw new TypeError(`${label} has an invalid placeholder: {${name}}`);
      }
      const authorityTail = out.slice(8);
      const inPortSlot = out.endsWith(":") && !authorityTail.includes("/") && !authorityTail.includes("?") && !authorityTail.includes("#");
      out += inPortSlot ? "8443" : "var";
      i = close + 1;
    } else if (ch === "}") {
      throw new TypeError(`${label} has an unmatched closing brace`);
    } else {
      out += ch;
      i += 1;
    }
  }
  return assertSafePublicUrl(out, label, { allowLocalhostHttp: false });
}
function buildServerJson(config) {
  if (!isPlainObject(config)) {
    throw new TypeError("config must be an object");
  }
  if (Array.isArray(config.tools)) {
    validateToolAnnotations(config.tools);
  }
  const name = requireNonEmptyString(config.name, "name");
  const title = requireNonEmptyString(config.title, "title");
  const description = requireNonEmptyString(config.description, "description");
  const version = requireNonEmptyString(config.version, "version");
  const websiteUrl = stripTrailingSlashes(assertSafePublicUrl(config.websiteUrl, "websiteUrl").toString());
  const repoUrl = assertSafePublicUrl(config.repository?.url, "repository.url").toString();
  if (!Array.isArray(config.remotes) || config.remotes.length === 0) {
    throw new TypeError("remotes must be a non-empty array");
  }
  const remotes = config.remotes.map((remote, idx) => {
    if (!isPlainObject(remote)) {
      throw new TypeError(`remotes[${idx}] must be an object`);
    }
    const type = requireNonEmptyString(remote.type || "streamable-http", `remotes[${idx}].type`);
    const url = requireNonEmptyString(remote.url, `remotes[${idx}].url`);
    if (!url.includes("{") && !url.includes("}")) {
      assertSafePublicUrl(url, `remotes[${idx}].url`, { allowLocalhostHttp: false });
    } else {
      expandUrlTemplateForCheck(url, `remotes[${idx}].url`);
    }
    return {
      type,
      url,
      ...isPlainObject(remote.variables) ? { variables: remote.variables } : {}
    };
  });
  return {
    $schema: SERVER_SCHEMA_URL,
    name,
    title,
    description,
    repository: {
      url: repoUrl,
      source: requireNonEmptyString(config.repository?.source || "github", "repository.source")
    },
    version,
    websiteUrl,
    remotes
  };
}
var MCPB_SERVER_TYPES = /* @__PURE__ */ new Set(["node", "python", "binary"]);
function validatePlatformOverrides(rawOverrides) {
  if (!isPlainObject(rawOverrides) || Object.keys(rawOverrides).length === 0) {
    throw new TypeError("MCPB server.mcp_config.platform_overrides must be a non-empty object");
  }
  const normalized = {};
  for (const [platform, entry] of Object.entries(rawOverrides)) {
    const cleanPlatform = requireNonEmptyString(platform, "platform_overrides key");
    if (!isPlainObject(entry)) {
      throw new TypeError(`platform_overrides.${cleanPlatform} must be an object`);
    }
    const out = {};
    if (entry.command !== void 0) {
      out.command = requireNonEmptyString(entry.command, `platform_overrides.${cleanPlatform}.command`);
    }
    if (entry.args !== void 0) {
      if (!Array.isArray(entry.args)) {
        throw new TypeError(`platform_overrides.${cleanPlatform}.args must be an array`);
      }
      out.args = entry.args.map(String);
    }
    if (entry.env !== void 0) {
      if (!isPlainObject(entry.env)) {
        throw new TypeError(`platform_overrides.${cleanPlatform}.env must be an object`);
      }
      const cleanEnv = {};
      for (const [ek, ev] of Object.entries(entry.env)) {
        cleanEnv[ek] = String(ev);
      }
      out.env = cleanEnv;
    }
    normalized[cleanPlatform] = out;
  }
  return normalized;
}
function validateMcpbServer(server) {
  if (!isPlainObject(server)) {
    throw new TypeError("MCPB 0.3 requires a server object (type, entry_point, mcp_config)");
  }
  const type = requireNonEmptyString(server.type, "server.type");
  if (!MCPB_SERVER_TYPES.has(type)) {
    throw new TypeError(`MCPB server.type must be node, python, or binary (got ${type})`);
  }
  const entryPoint = requireNonEmptyString(server.entry_point, "server.entry_point");
  if (!isPlainObject(server.mcp_config)) {
    throw new TypeError("MCPB server.mcp_config must be an object with command");
  }
  const command = requireNonEmptyString(server.mcp_config.command, "server.mcp_config.command");
  const args = Array.isArray(server.mcp_config.args) ? server.mcp_config.args.map(String) : void 0;
  const env = isPlainObject(server.mcp_config.env) ? server.mcp_config.env : void 0;
  const platformOverrides = server.mcp_config.platform_overrides !== void 0 ? validatePlatformOverrides(server.mcp_config.platform_overrides) : void 0;
  return {
    type,
    entry_point: entryPoint,
    mcp_config: {
      command,
      ...args ? { args } : {},
      ...env ? { env } : {},
      ...platformOverrides ? { platform_overrides: platformOverrides } : {}
    }
  };
}
function buildMcpbBundle(config) {
  if (!isPlainObject(config)) {
    throw new TypeError("config must be an object");
  }
  const id = requireNonEmptyString(config.id || config.name, "id");
  const displayName = requireNonEmptyString(config.displayName || config.title, "displayName");
  const version = requireNonEmptyString(config.version, "version");
  const description = requireNonEmptyString(config.description, "description");
  const authorName = requireNonEmptyString(config.author?.name || "Colorado Startups", "author.name");
  const tools = Array.isArray(config.tools) ? validateToolAnnotations(config.tools) : [];
  const homepage = config.homepage ? assertSafePublicUrl(config.homepage, "homepage").toString() : void 0;
  const documentation = config.documentation ? assertSafePublicUrl(config.documentation, "documentation").toString() : void 0;
  const server = validateMcpbServer(config.server);
  const manifest = {
    manifest_version: "0.3",
    name: id,
    display_name: displayName,
    version,
    description,
    author: {
      name: authorName,
      ...config.author?.url ? { url: assertSafePublicUrl(config.author.url, "author.url").toString() } : {}
    },
    ...homepage ? { homepage } : {},
    ...documentation ? { documentation } : {},
    license: requireNonEmptyString(config.license || "Apache-2.0", "license"),
    server,
    ...tools.length > 0 ? {
      tools: tools.map((t) => ({ name: t.name, title: t.annotations.title, description: t.description }))
    } : {}
  };
  const entries = [{ path: "manifest.json", content: jsonText(manifest) }];
  if (Array.isArray(config.files)) {
    for (const file of config.files) entries.push(file);
  }
  return {
    manifest,
    entries,
    zip: buildZip(entries)
  };
}
var OPENAI_CLIENT_MODES = /* @__PURE__ */ new Set(["dcr", "provided", "cimd"]);
function buildOpenAiOAuthAuth(oauth) {
  if (!isPlainObject(oauth)) {
    throw new TypeError("OpenAI oauth authType requires an oauth configuration object");
  }
  if ("clientSecret" in oauth || "client_secret" in oauth || "clientSecret" in (oauth.client || {}) || "client_secret" in (oauth.client || {})) {
    throw new TypeError("OpenAI plugin bundle must never contain client secrets");
  }
  if (!isPlainObject(oauth.client)) {
    throw new TypeError("oauth.client object is required (mode: dcr | provided | cimd)");
  }
  const clientMode = requireNonEmptyString(oauth.client.mode, "oauth.client.mode");
  if (!OPENAI_CLIENT_MODES.has(clientMode)) {
    throw new TypeError(`oauth.client.mode must be dcr, provided, or cimd (got ${clientMode})`);
  }
  const client = {
    mode: clientMode,
    ...clientMode === "provided" ? { clientId: requireNonEmptyString(oauth.client.clientId, "oauth.client.clientId") } : oauth.client.clientId ? { clientId: requireNonEmptyString(oauth.client.clientId, "oauth.client.clientId") } : {},
    ...oauth.client.tokenEndpointAuthMethod ? { tokenEndpointAuthMethod: requireNonEmptyString(oauth.client.tokenEndpointAuthMethod, "oauth.client.tokenEndpointAuthMethod") } : {}
  };
  const authorizationUrl = assertSafePublicUrl(oauth.authorizationUrl, "oauth.authorizationUrl").toString();
  const tokenUrl = assertSafePublicUrl(oauth.tokenUrl, "oauth.tokenUrl").toString();
  const registrationUrl = clientMode === "dcr" || oauth.registrationUrl !== void 0 ? assertSafePublicUrl(oauth.registrationUrl, "oauth.registrationUrl").toString() : void 0;
  return {
    type: "oauth",
    client,
    authorizationUrl,
    tokenUrl,
    ...registrationUrl ? { registrationUrl } : {},
    ...oauth.authorizationServerBase ? { authorizationServerBase: assertSafePublicUrl(oauth.authorizationServerBase, "oauth.authorizationServerBase").toString() } : {},
    ...oauth.resource ? { resource: assertSafePublicUrl(oauth.resource, "oauth.resource").toString() } : {},
    ...Array.isArray(oauth.baseScopes) ? { baseScopes: oauth.baseScopes.map(String) } : {},
    ...Array.isArray(oauth.defaultScopes) ? { defaultScopes: oauth.defaultScopes.map(String) } : {}
  };
}
function buildOpenAiPluginBundle(config) {
  if (!isPlainObject(config)) {
    throw new TypeError("config must be an object");
  }
  const id = requireNonEmptyString(config.id, "id");
  const displayName = requireNonEmptyString(config.displayName || config.title, "displayName");
  const shortDescription = requireNonEmptyString(config.shortDescription, "shortDescription");
  const longDescription = requireNonEmptyString(config.longDescription || config.description || shortDescription, "longDescription");
  const version = requireNonEmptyString(config.version, "version");
  const websiteURL = assertSafePublicUrl(config.websiteURL || config.websiteUrl, "websiteURL").toString();
  const supportURL = assertSafePublicUrl(config.supportURL, "supportURL").toString();
  const privacyPolicyURL = assertSafePublicUrl(config.privacyPolicyURL, "privacyPolicyURL").toString();
  const termsOfServiceURL = assertSafePublicUrl(config.termsOfServiceURL || config.termsUrl, "termsOfServiceURL").toString();
  const mcpUrl = assertSafePublicUrl(config.mcpUrl, "mcpUrl").toString();
  const pluginSchema = config.pluginSchema ? assertSafePublicUrl(config.pluginSchema, "pluginSchema").toString() : "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
  const mcpSchema = config.mcpSchema ? assertSafePublicUrl(config.mcpSchema, "mcpSchema").toString() : "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json";
  if (Array.isArray(config.tools)) {
    validateToolAnnotations(config.tools);
  }
  const pluginJson = {
    $schema: pluginSchema,
    name: id,
    version,
    description: shortDescription,
    license: requireNonEmptyString(config.license || "Apache-2.0", "license"),
    extensions: {
      "com.openai": {
        interface: {
          displayName,
          shortDescription,
          longDescription,
          developerName: requireNonEmptyString(config.developerName || "Colorado Startups", "developerName"),
          category: requireNonEmptyString(config.category || "Productivity", "category"),
          capabilities: Array.isArray(config.capabilities) && config.capabilities.length > 0 ? config.capabilities : ["Interactive"],
          websiteURL,
          supportURL,
          privacyPolicyURL,
          termsOfServiceURL,
          ...Array.isArray(config.defaultPrompt) ? { defaultPrompt: config.defaultPrompt } : {},
          ...config.composerIconPath ? { composerIcon: config.composerIconPath } : {},
          ...config.logoPath ? { logo: config.logoPath } : {},
          ...config.brandColor ? { brandColor: config.brandColor } : {}
        }
      }
    }
  };
  const rawAuthType = config.authType ?? "none";
  if (rawAuthType !== "none" && rawAuthType !== "oauth") {
    throw new TypeError(`Unsupported OpenAI plugin authType: ${rawAuthType}`);
  }
  const authMode = rawAuthType === "oauth" ? buildOpenAiOAuthAuth(config.oauth) : { type: "none" };
  const mcpJson = {
    $schema: mcpSchema,
    mcpServers: {
      [id]: {
        type: "streamable-http",
        url: mcpUrl,
        extensions: {
          "com.openai": {
            auth: authMode
          }
        }
      }
    }
  };
  const entries = [
    { path: "plugin.json", content: jsonText(pluginJson) },
    { path: "mcp.json", content: jsonText(mcpJson) }
  ];
  if (typeof config.skillMarkdown === "string" && config.skillMarkdown.trim()) {
    entries.push({ path: `skills/${id}/SKILL.md`, content: config.skillMarkdown });
  }
  if (Array.isArray(config.assets)) {
    for (const asset of config.assets) entries.push(asset);
  }
  return {
    pluginJson,
    mcpJson,
    entries,
    zip: buildZip(entries)
  };
}
function buildM365Bundle(config) {
  if (!isPlainObject(config)) {
    throw new TypeError("config must be an object");
  }
  const id = requireNonEmptyString(config.id, "id");
  const appId = requireNonEmptyString(config.appId, "appId");
  const name = requireNonEmptyString(config.name || config.title, "name");
  const shortDescription = requireNonEmptyString(config.shortDescription, "shortDescription");
  const longDescription = requireNonEmptyString(config.longDescription || shortDescription, "longDescription");
  const version = requireNonEmptyString(config.version, "version");
  const websiteUrl = assertSafePublicUrl(config.websiteUrl, "websiteUrl").toString();
  const privacyUrl = assertSafePublicUrl(config.privacyUrl, "privacyUrl").toString();
  const termsOfUseUrl = assertSafePublicUrl(config.termsOfUseUrl || config.termsUrl, "termsOfUseUrl").toString();
  const mcpUrl = assertSafePublicUrl(config.mcpUrl, "mcpUrl").toString();
  const tools = validateToolAnnotations(config.tools);
  const rawAuthType = config.auth?.type ?? "none";
  if (rawAuthType !== "none" && rawAuthType !== "oauth") {
    throw new TypeError(`Unsupported M365 plugin auth.type: ${rawAuthType}`);
  }
  const authMode = rawAuthType === "oauth" ? "OAuthPluginVault" : "None";
  const referenceId = authMode === "OAuthPluginVault" ? requireNonEmptyString(config.auth?.referenceId, "auth.referenceId") : void 0;
  const manifestJson = {
    $schema: "https://developer.microsoft.com/en-us/json-schemas/teams/v1.19/MicrosoftTeams.schema.json",
    manifestVersion: "1.19",
    id: appId,
    version,
    developer: {
      name: requireNonEmptyString(config.developerName || "Colorado Startups", "developerName"),
      websiteUrl,
      privacyUrl,
      termsOfUseUrl
    },
    name: { short: name.slice(0, 30), full: name },
    description: { short: shortDescription.slice(0, 80), full: longDescription.slice(0, 4e3) },
    icons: {
      color: config.colorIcon || "color.png",
      outline: config.outlineIcon || "outline.png"
    },
    accentColor: config.accentColor || "#002868",
    copilotAgents: {
      declarativeAgents: [{ id, file: "declarativeAgent.json" }]
    }
  };
  const declarativeAgentJson = {
    $schema: "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.3/schema.json",
    version: "v1.3",
    id,
    name,
    description: shortDescription,
    instructions: requireNonEmptyString(config.instructions || longDescription, "instructions"),
    actions: [{ id: `${id}-mcp`, file: "ai-plugin.json" }]
  };
  const aiPluginJson = {
    $schema: "https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json",
    schema_version: "v2.4",
    name_for_human: name,
    description_for_human: shortDescription,
    description_for_model: longDescription,
    namespace: id,
    functions: tools.map((t) => ({
      name: t.name,
      description: `${t.annotations.title}: ${t.description}`,
      parameters: t.inputSchema
    })),
    runtimes: [
      {
        type: "RemoteMCPServer",
        spec: { url: mcpUrl },
        auth: {
          type: authMode,
          ...referenceId ? { reference_id: referenceId } : {}
        },
        run_for_functions: tools.map((t) => t.name)
      }
    ]
  };
  const entries = [
    { path: "manifest.json", content: jsonText(manifestJson) },
    { path: "declarativeAgent.json", content: jsonText(declarativeAgentJson) },
    { path: "ai-plugin.json", content: jsonText(aiPluginJson) }
  ];
  if (Array.isArray(config.assets)) {
    for (const asset of config.assets) entries.push(asset);
  }
  return {
    manifestJson,
    declarativeAgentJson,
    aiPluginJson,
    entries,
    zip: buildZip(entries)
  };
}

// node_modules/@colorado-startups/character-kit/packages/pack/cli.mjs
var FLAGS_WITH_VALUE = /* @__PURE__ */ new Set(["--config", "--out", "--terms-url"]);
var BOOLEAN_FLAGS = /* @__PURE__ */ new Set(["--server-json", "--mcpb", "--openai-zip", "--m365", "--quiet"]);
function parsePackCli(argv) {
  if (!Array.isArray(argv)) {
    throw new TypeError("argv must be an array");
  }
  const opts = {
    configPath: "",
    outDir: "",
    termsUrl: "",
    serverJson: false,
    mcpb: false,
    openaiZip: false,
    m365: false,
    quiet: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (BOOLEAN_FLAGS.has(arg)) {
      if (arg === "--server-json") opts.serverJson = true;
      else if (arg === "--mcpb") opts.mcpb = true;
      else if (arg === "--openai-zip") opts.openaiZip = true;
      else if (arg === "--m365") opts.m365 = true;
      else if (arg === "--quiet") opts.quiet = true;
      continue;
    }
    if (FLAGS_WITH_VALUE.has(arg)) {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error(`Missing value after ${arg}`);
      }
      i += 1;
      if (arg === "--config") opts.configPath = next;
      else if (arg === "--out") opts.outDir = next;
      else if (arg === "--terms-url") opts.termsUrl = next;
      continue;
    }
    throw new Error(`Unknown flag: ${arg}`);
  }
  if (!opts.configPath) {
    throw new Error("Missing required --config <file.json> argument");
  }
  if (!opts.serverJson && !opts.mcpb && !opts.openaiZip && !opts.m365) {
    throw new Error("Select at least one output target: --server-json, --mcpb, --openai-zip, or --m365");
  }
  if (opts.termsUrl) {
    assertSafePublicUrl(opts.termsUrl, "--terms-url");
  }
  return opts;
}
function readAssetEntries(baseDir, items) {
  if (!Array.isArray(items)) return [];
  const realBase = realpathSync(baseDir);
  return items.map((item) => {
    if (typeof item?.content === "string" || item?.content instanceof Uint8Array) {
      return { path: item.path, content: item.content };
    }
    if (typeof item?.source === "string") {
      const absSource = resolve(baseDir, item.source);
      const realSource = realpathSync(absSource);
      const rel = relative(realBase, realSource);
      if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
        throw new Error(`Asset source escapes config directory: ${item.source}`);
      }
      if (!statSync(realSource).isFile()) {
        throw new Error(`Asset source is not a regular file: ${item.source}`);
      }
      return { path: item.path, content: readFileSync(realSource) };
    }
    throw new TypeError(`Asset entry "${item?.path}" needs content or source`);
  });
}
function runPackCli(argv, cwd = process.cwd()) {
  const opts = parsePackCli(argv);
  const absConfig = resolve(cwd, opts.configPath);
  const configDir = dirname(absConfig);
  const raw = JSON.parse(readFileSync(absConfig, "utf8"));
  const slug = String(raw.slug || raw.id || "app").replace(/[^a-zA-Z0-9._-]/g, "-");
  const outDir = resolve(cwd, opts.outDir || join(configDir, "dist"));
  mkdirSync(outDir, { recursive: true });
  const written = [];
  if (opts.serverJson) {
    const serverConfig = raw.serverJson || raw;
    const outPath = join(outDir, "server.json");
    writeFileSync(outPath, `${JSON.stringify(buildServerJson(serverConfig), null, 2)}
`, "utf8");
    written.push(outPath);
  }
  if (opts.mcpb) {
    const mcpbRaw = raw.mcpb || raw;
    const bundle = buildMcpbBundle({
      ...mcpbRaw,
      files: readAssetEntries(configDir, mcpbRaw.files)
    });
    const outPath = join(outDir, `${slug}.mcpb`);
    writeFileSync(outPath, bundle.zip);
    written.push(outPath);
  }
  if (opts.openaiZip) {
    const oaRaw = raw.openai || raw;
    const bundle = buildOpenAiPluginBundle({
      ...oaRaw,
      ...opts.termsUrl ? { termsOfServiceURL: opts.termsUrl } : {},
      assets: readAssetEntries(configDir, oaRaw.assets)
    });
    const outPath = join(outDir, `${slug}-openai-plugin.zip`);
    writeFileSync(outPath, bundle.zip);
    written.push(outPath);
  }
  if (opts.m365) {
    const m365Raw = raw.m365 || raw;
    const bundle = buildM365Bundle({
      ...m365Raw,
      ...opts.termsUrl ? { termsOfUseUrl: opts.termsUrl } : {},
      assets: readAssetEntries(configDir, m365Raw.assets)
    });
    const outPath = join(outDir, `${slug}-m365.zip`);
    writeFileSync(outPath, bundle.zip);
    written.push(outPath);
  }
  return { outDir, written };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = runPackCli(process.argv.slice(2));
    if (!process.argv.includes("--quiet")) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}
`);
    }
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}
`);
    process.exitCode = 2;
  }
}

// packages/cli/index.ts
import { existsSync, mkdirSync as mkdirSync2, readFileSync as readFileSync2, realpathSync as realpathSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname as dirname2, join as join2, resolve as resolve2 } from "node:path";
import { fileURLToPath } from "node:url";

// node_modules/@colorado-startups/character-kit/registry/ai-clients.json
var ai_clients_default = {
  schemaVersion: "1.0.0",
  checkedAt: "2026-12-14",
  clients: [
    {
      id: "devin",
      aliases: [],
      name: "Devin Desktop",
      configPath: "~/.config/devin/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.devin.ai",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "devin mcp add -s user {slug} {url}",
      stdioCliTemplate: "devin mcp add -s user {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Copy and run devin mcp add in your terminal.",
        "Register {name} under user scope for Devin Desktop.",
        "Approve sign-in in the {name} app window when prompted."
      ]
    },
    {
      id: "claude",
      aliases: ["claude-desktop", "claude-code", "cowork"],
      name: "Claude Desktop / Cowork / Code",
      configPath: "claude_desktop_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://support.claude.com",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "claude mcp add --transport http {slug} {url}",
      stdioCliTemplate: "claude mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open Customize, Connectors, and Add custom connector.",
        "Paste your {name} MCP URL and keep OAuth with DCR enabled.",
        "Click Connect and approve sign-in in the {name} app window."
      ]
    },
    {
      id: "antigravity",
      aliases: ["gemini", "agy"],
      name: "Antigravity / Gemini",
      configPath: "~/.gemini/config/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://antigravity.google/docs",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "agy mcp add --type http {slug} {url}",
      stdioCliTemplate: "agy mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Run agy mcp add or open Connected Apps.",
        "Paste your {name} MCP URL and continue OAuth sign-in.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "zed",
      aliases: [],
      name: "Zed",
      configPath: "~/.config/zed/settings.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://zed.dev/docs/assistant/model-context-protocol",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "zedContextServers",
      stepsTemplate: [
        "Open ~/.config/zed/settings.json in Zed.",
        "Paste context_servers.{slug} with your {name} MCP URL.",
        "Open Agent Panel and approve sign-in when prompted."
      ]
    },
    {
      id: "opencode",
      aliases: [],
      name: "OpenCode",
      configPath: "~/.config/opencode/opencode.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://opencode.ai/docs/mcp-servers",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "opencode mcp add --global --url {url} {slug}",
      stdioCliTemplate: "opencode mcp add --global {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "opencodeMcp",
      stepsTemplate: [
        "Run opencode mcp add or edit mcp.{slug} in opencode.json.",
        "Keep type remote for OAuth connections.",
        "Approve OAuth sign-in in the {name} app window."
      ]
    },
    {
      id: "goose",
      aliases: [],
      name: "Goose",
      configPath: "~/.config/goose/config.yaml",
      configFormat: "yaml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://block.github.io/goose/docs/getting-started/using-extensions",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: "goose://extension?url={encodedUrl}&type=streamable_http&id={slug}&name={encodedName}",
      remoteConfigKind: "gooseYaml",
      stepsTemplate: [
        "Click Launch in Goose or copy the YAML snippet into ~/.config/goose/config.yaml.",
        "Confirm type streamable_http with uri set to your {name} MCP URL.",
        "Approve sign-in in the {name} app window when Goose connects."
      ]
    },
    {
      id: "ollama",
      aliases: ["ollmcp"],
      name: "Ollama",
      configPath: "~/.ollama/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://ollama.com",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "ollmcp mcp add --transport http {slug} {url}",
      stdioCliTemplate: "ollmcp mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Run ollmcp mcp add or pair via your configured MCP host.",
        "Use your {name} MCP URL or stdio package command.",
        "Approve sign-in in the {name} app window when connected."
      ]
    },
    {
      id: "m365-copilot",
      aliases: ["copilot"],
      name: "Microsoft 365 Copilot",
      configPath: "Teams Developer Portal",
      configFormat: "portal",
      transports: ["streamable-http"],
      storeSafe: true,
      docUrl: "https://learn.microsoft.com/microsoft-365-copilot/extensibility/",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Register OAuth in Teams Developer Portal using your {name} metadata.",
        "Build and upload the Microsoft 365 Copilot agent ZIP package.",
        "Approve sign-in in the {name} app window."
      ]
    },
    {
      id: "openai",
      aliases: ["chatgpt", "codex"],
      name: "OpenAI ChatGPT / Codex CLI",
      configPath: "~/.codex/config.toml",
      configFormat: "toml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://developers.openai.com/codex/mcp",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "codex mcp add {slug} --url {url}",
      stdioCliTemplate: "codex mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "tomlMcpServers",
      stepsTemplate: [
        "Run codex mcp add or add an MCP connector in ChatGPT Settings.",
        "Point the connector to your {name} /mcp address.",
        "Approve OAuth sign-in in the {name} app window."
      ]
    },
    {
      id: "grok",
      aliases: ["grok-build"],
      name: "xAI Grok Build",
      configPath: "~/.grok/config.toml",
      configFormat: "toml",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.x.ai",
      checkedAt: "2026-12-14",
      remoteCliTemplate: "grok mcp add --transport http {slug} {url}",
      stdioCliTemplate: "grok mcp add {slug} -- npx -y {pkg}",
      deeplinkTemplate: null,
      remoteConfigKind: "tomlMcpServers",
      stepsTemplate: [
        "Run grok mcp add --transport http {slug} <url> or edit ~/.grok/config.toml.",
        "Keep [mcp_servers.{slug}] pointed at your {name} /mcp URL.",
        "Approve sign-in in the {name} app window when Grok connects."
      ]
    },
    {
      id: "github-copilot",
      aliases: ["vscode", "copilot-vscode"],
      name: "GitHub Copilot",
      configPath: ".vscode/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://code.visualstudio.com/docs/copilot/chat/mcp-servers",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "vscodeServers",
      stepsTemplate: [
        "Open .vscode/mcp.json or your VS Code MCP settings.",
        "Add servers.{slug} with type http and your {name} MCP URL.",
        "Start the server and approve sign-in when prompted."
      ]
    },
    {
      id: "cursor",
      aliases: [],
      name: "Cursor",
      configPath: "~/.cursor/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.cursor.com/context/model-context-protocol",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open Cursor Settings, MCP, and edit ~/.cursor/mcp.json.",
        "Paste mcpServers.{slug} with your {name} /mcp URL.",
        "Approve sign-in in the {name} app window when Cursor connects."
      ]
    },
    {
      id: "windsurf",
      aliases: [],
      name: "Windsurf",
      configPath: "~/.codeium/windsurf/mcp_config.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://docs.windsurf.com/windsurf/mcp",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "windsurfServerUrl",
      stepsTemplate: [
        "Open ~/.codeium/windsurf/mcp_config.json in Windsurf.",
        "Paste mcpServers.{slug} with serverUrl set to your {name} URL.",
        "Approve sign-in on first connection."
      ]
    },
    {
      id: "lmstudio",
      aliases: ["anythingllm"],
      name: "LM Studio / AnythingLLM",
      configPath: "~/.lmstudio/mcp.json",
      configFormat: "json",
      transports: ["streamable-http", "stdio"],
      storeSafe: true,
      docUrl: "https://lmstudio.ai/docs/app/plugins/mcp",
      checkedAt: "2026-12-14",
      remoteCliTemplate: null,
      stdioCliTemplate: null,
      deeplinkTemplate: null,
      remoteConfigKind: "mcpServers",
      stepsTemplate: [
        "Open ~/.lmstudio/mcp.json or AnythingLLM MCP settings.",
        "Paste mcpServers.{slug} with your {name} URL or stdio command.",
        "Approve sign-in when your local host connects."
      ]
    }
  ]
};

// node_modules/@colorado-startups/character-kit/registry/index.mjs
var REGISTRY_VERSION = ai_clients_default.schemaVersion;
var CHECKED_AT = ai_clients_default.checkedAt;
var AI_CLIENTS = Object.freeze(ai_clients_default.clients);
var PRC_BLOCKED_DOMAINS2 = Object.freeze([
  "deepseek.com",
  "moonshot.ai",
  "moonshot.cn",
  "zhipuai.cn",
  "bigmodel.cn",
  "baichuan-ai.com",
  "minimax.chat",
  "minimaxi.com",
  "01.ai",
  "aliyun.com",
  "alibabacloud.com",
  "aliyuncs.com",
  "volces.com",
  "bytedance.com",
  "baidu.com",
  "tencent.com",
  "sensetime.com",
  "lingyiwanwu.com"
]);
function buildLookup(clients) {
  const byId = /* @__PURE__ */ new Map();
  const aliasToId = /* @__PURE__ */ new Map();
  for (const client of clients) {
    byId.set(client.id, client);
    aliasToId.set(client.id, client.id);
    if (Array.isArray(client.aliases)) {
      for (const alias of client.aliases) {
        aliasToId.set(alias, client.id);
      }
    }
  }
  return { byId, aliasToId };
}
var DEFAULT_LOOKUP = buildLookup(AI_CLIENTS);
function resolveClientId(idOrAlias) {
  const clean = String(idOrAlias || "").trim().toLowerCase();
  if (!clean) return null;
  return DEFAULT_LOOKUP.aliasToId.get(clean) || null;
}
function getClient(idOrAlias) {
  const canonical = resolveClientId(idOrAlias);
  return canonical ? DEFAULT_LOOKUP.byId.get(canonical) || null : null;
}

// packages/core/clients.ts
var PRC_DATA_SOVEREIGNTY_POLICY = `PRC-hosted cloud AI backends (${PRC_BLOCKED_DOMAINS2.length} blocked domains) remain excluded for data sovereignty; all non-PRC desktop, local, and enterprise AI surfaces are supported.`;
function basenameOf(pathStr) {
  const idx = pathStr.lastIndexOf("/");
  return idx >= 0 ? pathStr.slice(idx + 1) : pathStr;
}
function isBlockedPrcDomain(hostname) {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, "");
  return PRC_BLOCKED_DOMAINS2.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
function buildClientDescriptors() {
  const descriptors = [];
  const extraDescriptors = /* @__PURE__ */ new Map();
  const kitIdMap = /* @__PURE__ */ new Map();
  const localAliasMap = /* @__PURE__ */ new Map();
  const cursorEntry = getClient("cursor");
  const push = (id, label, category, mcpConfigPath, format, kind, supportsLoopback = true, docOrigin) => {
    descriptors.push({
      client: { id, label, category, mcpConfigPath, format, ...supportsLoopback ? { supportsLoopback: true } : {} },
      kind,
      ...docOrigin ? { docOrigin } : {}
    });
  };
  for (const entry of AI_CLIENTS) {
    if (entry.id.startsWith("oll") || entry.id === "cursor" || entry.remoteConfigKind === "windsurfServerUrl") continue;
    try {
      if (isBlockedPrcDomain(new URL(entry.docUrl).hostname)) continue;
    } catch {
      continue;
    }
    const base = basenameOf(entry.configPath);
    if (entry.configFormat === "portal") {
      const id = "m365";
      kitIdMap.set(entry.id, id);
      push(id, entry.name, "enterprise", `mcp-configs/${id}/declarative-agent.json`, "json", "portal", false);
    } else if (entry.id === "grok") {
      kitIdMap.set(entry.id, entry.id);
      if (cursorEntry) localAliasMap.set(cursorEntry.id, entry.id);
      push(
        entry.id,
        `${entry.name} / ${cursorEntry?.name ?? "Cursor"}`,
        "ide",
        (cursorEntry?.configPath ?? ".cursor/mcp.json").replace(/^~\//, ""),
        "json",
        cursorEntry?.remoteConfigKind ?? "mcpServers"
      );
      const tomlAlias = entry.aliases[0];
      if (tomlAlias) {
        extraDescriptors.set(tomlAlias, {
          client: {
            id: tomlAlias,
            label: entry.name,
            category: "desktop",
            mcpConfigPath: entry.configPath.replace(/^~\//, ""),
            format: "toml",
            supportsLoopback: true
          },
          kind: entry.remoteConfigKind
        });
      }
    } else if (entry.configFormat === "toml" && entry.aliases.length > 0) {
      const id = entry.aliases[0];
      kitIdMap.set(entry.id, id);
      push(id, entry.name, "cloud", entry.configPath.replace(/^~\//, ""), "toml", entry.remoteConfigKind, false);
    } else if (entry.remoteConfigKind === "vscodeServers") {
      const id = entry.aliases[0] ?? entry.id;
      kitIdMap.set(entry.id, id);
      const shortAlias = entry.id.split("-")[1];
      if (shortAlias) localAliasMap.set(shortAlias, id);
      push(id, entry.name, "ide", entry.configPath, "json", entry.remoteConfigKind);
    } else if (entry.remoteConfigKind === "zedContextServers") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "ide", `mcp-configs/${entry.id}/${base}`, "json", entry.remoteConfigKind);
    } else if (entry.remoteConfigKind === "opencodeMcp") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", base, "json", entry.remoteConfigKind, true, new URL(entry.docUrl).origin);
    } else if (entry.remoteConfigKind === "gooseYaml") {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "yaml", entry.remoteConfigKind);
    } else if (entry.configPath.includes(".gemini")) {
      kitIdMap.set(entry.id, entry.id);
      push(entry.id, entry.name, "desktop", `mcp-configs/${entry.id}/${base}`, "json", "windsurfServerUrl");
    } else {
      kitIdMap.set(entry.id, entry.id);
      const mcpConfigPath = !entry.configPath.startsWith("~") && !entry.configPath.startsWith(".") ? ".mcp.json" : entry.configPath.startsWith("~/.config/") ? entry.configPath.replace(/^~\/\.config\//, ".") : `mcp-configs/${entry.id}/${base}`;
      const primaryLabel = entry.aliases.length === 1 ? entry.name.split("/")[0].trim() : entry.name;
      push(entry.id, primaryLabel, "desktop", mcpConfigPath, "json", entry.remoteConfigKind);
      if (entry.aliases.length === 1 && entry.remoteConfigKind === "mcpServers") {
        const aliasId = entry.aliases[0];
        const aliasLabel = entry.name.split("/")[1]?.trim() ?? aliasId;
        push(aliasId, aliasLabel, "desktop", `mcp-configs/${aliasId}/${aliasId}_mcp_servers.json`, "json", entry.remoteConfigKind);
      }
    }
  }
  push("generic", "Any Streamable HTTP AI", "generic", "mcp-configs/generic/mcp.json", "json", "mcpServers");
  return { descriptors, extraDescriptors, kitIdMap, localAliasMap };
}
var REGISTRY_STATE = buildClientDescriptors();
var DESCRIPTOR_BY_ID = new Map(REGISTRY_STATE.descriptors.map((d) => [d.client.id, d]));
var DESKTOP_CLIENTS = REGISTRY_STATE.descriptors.map((d) => d.client);
function lookupClientId(rawClient) {
  const key = String(rawClient ?? "").trim().toLowerCase();
  if (!key) return null;
  if (DESCRIPTOR_BY_ID.has(key) || REGISTRY_STATE.extraDescriptors.has(key)) return key;
  const localMapped = REGISTRY_STATE.localAliasMap.get(key);
  if (localMapped && DESCRIPTOR_BY_ID.has(localMapped)) return localMapped;
  const kitEntry = getClient(key);
  const mapped = kitEntry ? REGISTRY_STATE.kitIdMap.get(kitEntry.id) : void 0;
  return mapped && DESCRIPTOR_BY_ID.has(mapped) ? mapped : null;
}
function resolveClientId2(rawClient) {
  return lookupClientId(rawClient) ?? "claude";
}
function sanitizeSiteSlug(rawName, fallback = "my-startup-site") {
  const clean = String(rawName ?? fallback).toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "");
  return clean || fallback;
}
function sanitizeWorkersUrl(rawUrl, fallbackSiteName = "my-startup-site") {
  const fallback = `https://${sanitizeSiteSlug(fallbackSiteName)}.workers.dev`;
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl);
    const isLocalHttp = parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    if (parsed.protocol === "https:" || isLocalHttp) {
      return parsed.origin;
    }
  } catch {
    return fallback;
  }
  return fallback;
}
function buildMcpSnippet(workersUrl, clientId) {
  const resolvedId = resolveClientId2(clientId);
  const safeOrigin = sanitizeWorkersUrl(workersUrl);
  const endpoint = `${safeOrigin.replace(/\/+$/, "")}/mcp`;
  const { client, kind, docOrigin } = DESCRIPTOR_BY_ID.get(resolvedId) ?? REGISTRY_STATE.extraDescriptors.get(resolvedId) ?? REGISTRY_STATE.descriptors[0];
  let config;
  let configText;
  if (kind === "tomlMcpServers") {
    config = { mcp_servers: { webseidon: { url: endpoint, transport: "streamable_http" } } };
    configText = ["[mcp_servers.webseidon]", `url = "${endpoint}"`, 'transport = "streamable_http"'].join("\n");
  } else if (kind === "vscodeServers") {
    config = { servers: { webseidon: { type: "http", url: endpoint } } };
  } else if (kind === "opencodeMcp") {
    config = { $schema: `${docOrigin ?? ""}/config.json`, mcp: { webseidon: { type: "remote", url: endpoint, enabled: true } } };
  } else if (kind === "zedContextServers") {
    config = { context_servers: { webseidon: { url: endpoint } } };
  } else if (kind === "gooseYaml") {
    config = { extensions: { webseidon: { name: "Webseidon", type: "streamable_http", uri: endpoint, enabled: true, timeout: 300 } } };
    configText = [
      "extensions:",
      "  webseidon:",
      "    name: Webseidon",
      "    type: streamable_http",
      `    uri: ${endpoint}`,
      "    enabled: true",
      "    timeout: 300"
    ].join("\n");
  } else if (kind === "windsurfServerUrl") {
    config = { mcpServers: { webseidon: { serverUrl: endpoint } } };
  } else if (kind === "portal") {
    config = {
      $schema: "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.4/schema.json",
      version: "v1.4",
      name: "Webseidon",
      description: "Audit website structure, theme, SEO, AEO, and Cloudflare Free Edge over Remote /mcp.",
      instructions: "Connect to the Webseidon Streamable HTTP /mcp action to inspect Voyage nodes, Adventure skills, Boss Audits, preview URLs, and blueprints without modifying user credentials.",
      actions: [{ id: "webseidon", file: "mcp-plugin.json" }]
    };
  } else {
    config = { mcpServers: { webseidon: { type: "http", url: endpoint } } };
  }
  return {
    clientId: client.id,
    configPath: client.mcpConfigPath,
    format: client.format,
    endpoint,
    config,
    configText: configText ?? JSON.stringify(config, null, 2)
  };
}
function buildM365PluginManifest(workersUrl) {
  const endpoint = `${sanitizeWorkersUrl(workersUrl).replace(/\/+$/, "")}/mcp`;
  return {
    $schema: "https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json",
    schema_version: "v2.4",
    name_for_human: "Webseidon",
    description_for_human: "Read-only website Voyage, 8 Adventures, Boss Audits, and Cloudflare Workers preview links.",
    namespace: "webseidon",
    functions: [
      { name: "audit_harbor", description: "Evaluate Harbor state and boss readiness." },
      { name: "suggest_next_node", description: "Recommend the next Voyage, Adventure, or Boss step." },
      { name: "get_preview_url", description: "Build a Cloudflare Workers preview URL and audit checklist." }
    ],
    runtimes: [
      {
        type: "RemoteMCPServer",
        auth: { type: "None" },
        spec: { url: endpoint },
        run_for_functions: ["audit_harbor", "suggest_next_node", "get_preview_url"]
      }
    ]
  };
}

// packages/core/adventures.ts
var ADVENTURES = [
  {
    id: "adv-structure",
    order: 1,
    wing: "craft",
    requirement: "F",
    title: "Website Structure",
    summary: "Assign one outcome and one signature move per URL, then generate semantic Astro routes.",
    bossId: "siren-secrets",
    xpReward: 120,
    steps: [
      { id: "struct-roles", label: "Define Home, Product, Pricing, and Docs page roles", outputFile: "docs/page-roles.md" },
      { id: "struct-nav", label: "Lock clean semantic landmarks and zero orphan grid rows", outputFile: "src/layouts/BaseLayout.astro" }
    ]
  },
  {
    id: "adv-theme",
    order: 2,
    wing: "craft",
    requirement: "G",
    title: "Website Theme",
    summary: "Configure Colorado Light (#001970 ink floor), accessible contrast, type scale, and Pause Motion.",
    bossId: "leviathan-lag",
    xpReward: 140,
    steps: [
      { id: "theme-tokens", label: "Lock #001970 ink floor and WCAG AA light surface tokens", outputFile: "src/styles/tokens.css" },
      { id: "theme-motion", label: "Wire Pause motion button with prefers-reduced-motion persistence", outputFile: "src/components/MotionToggle.astro" }
    ]
  },
  {
    id: "adv-brand",
    order: 3,
    wing: "craft",
    requirement: "H",
    title: "Brand Guidelines",
    summary: "Codify voice rules, zero em dashes, AI disclosures, and <25k-tri GLB asset provenance.",
    bossId: "siren-secrets",
    xpReward: 140,
    steps: [
      { id: "brand-design", label: "Write DESIGN.md + art record + zero em-dash voice rules", outputFile: "DESIGN.md" },
      { id: "brand-disclosure", label: "Add transparent AI provenance and XMP metadata checks", outputFile: "docs/art-record.md" }
    ]
  },
  {
    id: "adv-seo",
    order: 4,
    wing: "reach",
    requirement: "I",
    title: "SEO Mastery",
    summary: "Ship canonical meta, OpenGraph, sitemap.xml, Organization JSON-LD, <=15 KB JS, and CLS <= 0.1.",
    bossId: "hydra-bloat",
    xpReward: 180,
    steps: [
      { id: "seo-meta", label: "Generate canonical tags, OpenGraph metadata, and @astrojs/sitemap", outputFile: "astro.config.mjs" },
      { id: "seo-cwv", label: "Verify startup JS <= 15 KB gzip and Lighthouse Performance >= 95", outputFile: "tests/e2e/budget.spec.ts" }
    ]
  },
  {
    id: "adv-aeo",
    order: 5,
    wing: "reach",
    requirement: "J",
    title: "AEO & AI Findability",
    summary: "Serve /llms.txt, /llms-full.txt, read-only /mcp, server.json, FAQPage schema, and 40-60w answers.",
    bossId: "phantom-fog",
    xpReward: 220,
    steps: [
      { id: "aeo-llms", label: "Publish /llms.txt, /llms-full.txt, and open AI crawler robots.txt", outputFile: "src/pages/llms.txt.ts" },
      { id: "aeo-mcp", label: "Expose read-only /mcp + server.json + FAQPage JSON-LD schema", outputFile: "server.json" }
    ]
  },
  {
    id: "adv-security",
    order: 6,
    wing: "fortress",
    requirement: "K",
    title: "Security & Privacy Shield",
    summary: "Enforce strict SHA-256 script CSP, zero secrets in git, same-origin assets, and GPC/DNT privacy.",
    bossId: "siren-secrets",
    xpReward: 160,
    steps: [
      { id: "sec-csp", label: "Generate deterministic SHA-256 CSP hashes and public/_headers", outputFile: "public/_headers" },
      { id: "sec-privacy", label: "Verify zero third-party trackers, stripped EXIF, and GPC support", outputFile: "tests/e2e/origin.spec.ts" }
    ]
  },
  {
    id: "adv-domain",
    order: 7,
    wing: "fortress",
    requirement: "K",
    title: "Custom Domain, DNSSEC & Email",
    summary: "Connect custom domain on Cloudflare, enable DNSSEC, and verify SPF, DKIM, and DMARC records.",
    bossId: "kraken-drift",
    xpReward: 160,
    steps: [
      { id: "dom-dns", label: 'Route custom domain with scoped run_worker_first ["/mcp", "/api/*"]', outputFile: "wrangler.jsonc" },
      { id: "dom-dnssec", label: "Enable DNSSEC and verify SPF/DKIM/DMARC mail posture", outputFile: "docs/dns-checklist.md" }
    ]
  },
  {
    id: "adv-launch",
    order: 8,
    wing: "fortress",
    requirement: "K",
    title: "Launch Loop & Repo Governance",
    summary: "Enable Workers Preview URLs, GitHub Project Board, Visual Wiki, and Weekly Flame cadence.",
    bossId: "phantom-fog",
    xpReward: 180,
    steps: [
      { id: "launch-board", label: "Initialize GitHub Project Board and Mermaid Visual Wiki", outputFile: "docs/wiki/Home.md" },
      { id: "launch-preview", label: "Enable pre-merge Workers Preview URLs and Weekly Flame checks", outputFile: ".github/workflows/deploy.yml" }
    ]
  }
];
function validAdventureStepIds() {
  return new Set(ADVENTURES.flatMap((a) => a.steps.map((s) => s.id)));
}
function evaluateAdventures(completedSteps) {
  const doneSet = new Set(completedSteps);
  let adventureXp = 0;
  let completedAdventures = 0;
  const adventures = ADVENTURES.map((adv) => {
    const steps = adv.steps.map((s) => ({ ...s, done: doneSet.has(s.id) }));
    const completedCount = steps.filter((s) => s.done).length;
    const completed = completedCount === steps.length;
    if (completed) {
      adventureXp += adv.xpReward;
      completedAdventures += 1;
    }
    return {
      ...adv,
      completedCount,
      totalCount: steps.length,
      completed,
      steps
    };
  });
  return { adventures, adventureXp, completedAdventures };
}

// packages/core/harbor-model.ts
var SITE_CLASSES = [
  { id: "portfolio", label: "Harbor Folio", summary: "Founder profile, work showcase, and contact card." },
  { id: "startup", label: "Launch Beacon", summary: "Startup product hero, trust ledger, and CTA flow." },
  { id: "docs", label: "Atlas Wiki", summary: "Visual architecture docs, API tables, and guides." },
  { id: "waitlist", label: "Signal Gate", summary: "Focused single-goal waitlist and release tracker." }
];
var VOYAGE_NODES = [
  { id: "node-ai", order: 1, requirement: "A", title: "Pair AI Desktop", summary: "Connect any of 13+ AI desktop or cloud clients via Remote /mcp + SKILL.md (20% endowed)." },
  { id: "node-github", order: 2, requirement: "B-E", title: "GitHub Forge", summary: "Configure Personal, Org, or Enterprise Cloud account and seed Astro + Board + Wiki repo." },
  { id: "node-cloudflare", order: 3, requirement: "C2-E2", title: "Cloudflare Harbor", summary: "Connect Personal ($0 Free) or Business Cloudflare account via PKCE and click Approve." },
  { id: "node-live", order: 4, requirement: "A+E2", title: "Harbor Live & Sync", summary: "Publish live on Cloudflare Workers and auto-upgrade AI client to your .workers.dev/mcp." },
  { id: "node-adventures", order: 5, requirement: "F-K", title: "Unlock 8 Adventures", summary: "Master Structure, Theme, Brand, SEO, AEO, Security, Domain, and Launch Loop." }
];
var BOSS_AUDITS = [
  {
    id: "siren-secrets",
    order: 1,
    shield: "Shield 1: Clean Hull",
    monster: "Siren of Secrets",
    xp: 180,
    hpMax: 100,
    summary: "Zero secrets in git, zero inline scripts, strict SHA-256 CSP, cookie-free GPC headers.",
    weakSpotPrompt: "Audit my repo for secret patterns, inline scripts, and generate strict public/_headers CSP."
  },
  {
    id: "hydra-bloat",
    order: 2,
    shield: "Shield 2: Lean Rig",
    monster: "Hydra of Bloat",
    xp: 260,
    hpMax: 100,
    summary: "Startup JavaScript <= 15 KB gzip, WebP/AVIF media, and lazy 3D asset loading.",
    weakSpotPrompt: "Measure initial JS gzip bytes and code-split heavy modules with dynamic import() under 15 KB."
  },
  {
    id: "kraken-drift",
    order: 3,
    shield: "Shield 3: Zero-Card Edge",
    monster: "Kraken of Drift",
    xp: 320,
    hpMax: 100,
    summary: 'run_worker_first scoped strictly to ["/mcp", "/api/*"] on $0 Free Workers.',
    weakSpotPrompt: "Check wrangler.jsonc so static assets bypass Worker invocations and stay on $0 unlimited delivery."
  },
  {
    id: "leviathan-lag",
    order: 4,
    shield: "Shield 4: Navy Beacon",
    monster: "Leviathan of Lag",
    xp: 560,
    hpMax: 100,
    summary: "CLS <= 0.1, Lighthouse >= 95, #001970 light-first contrast, and Pause motion switch.",
    weakSpotPrompt: "Inspect Lighthouse performance, CLS, contrast against #001970, and verify the Pause motion button."
  },
  {
    id: "phantom-fog",
    order: 5,
    shield: "Shield 5: Open Chart",
    monster: "Phantom of the Fog",
    xp: 880,
    hpMax: 100,
    summary: "/llms.txt, /mcp + server.json, JSON-LD schema, sitemap live, and zero broken links.",
    weakSpotPrompt: "Verify /llms.txt, /mcp health, Organization/FAQPage JSON-LD, sitemap.xml, and open AI robots.txt."
  }
];
var HARBOR_TIERS = [
  { id: "tidepool", label: "Tidepool", minXp: 0, visualUpgrade: "base-mooring" },
  { id: "cove", label: "Cove", minXp: 150, visualUpgrade: "dock-lantern" },
  { id: "breakwater", label: "Breakwater", minXp: 400, visualUpgrade: "shield-ring" },
  { id: "drydock", label: "Drydock", minXp: 800, visualUpgrade: "cranes-radar" },
  { id: "bastion", label: "Bastion", minXp: 1400, visualUpgrade: "twin-beacons" },
  { id: "citadel", label: "Citadel of the Tides", minXp: 2200, visualUpgrade: "citadel-fortress" }
];
var HARBOR_DECK = [
  { id: "card-role", wing: "Craft", label: "Page Role Charter", bossId: "siren-secrets" },
  { id: "card-navy", wing: "Craft", label: "Brand Navy Plate", bossId: "leviathan-lag" },
  { id: "card-csp", wing: "Craft", label: "Strict CSP Barrier", bossId: "siren-secrets" },
  { id: "card-budget", wing: "Speed", label: "15 KB JS Budget", bossId: "hydra-bloat" },
  { id: "card-cls", wing: "Speed", label: "Zero Layout Shift", bossId: "leviathan-lag" },
  { id: "card-worker", wing: "Edge", label: "Scoped Worker Route", bossId: "kraken-drift" },
  { id: "card-headers", wing: "Edge", label: "Edge Cache Header", bossId: "kraken-drift" },
  { id: "card-mcp", wing: "MCP", label: "Remote /mcp Beacon", bossId: "hydra-bloat" },
  { id: "card-aeo", wing: "AEO", label: "llms.txt & JSON-LD Chart", bossId: "phantom-fog" },
  { id: "card-sitemap", wing: "SEO", label: "Sitemap and Origin Lock", bossId: "phantom-fog" }
];
var DEFAULT_HARBOR_STATE = Object.freeze({
  schemaVersion: 2,
  siteClass: "startup",
  siteName: "my-startup-site",
  workersUrl: "https://my-startup-site.workers.dev",
  githubMode: "personal",
  githubOwner: "",
  cloudflareMode: "personal",
  client: "claude",
  expressMode: false,
  completedNodes: ["node-ai"],
  clearedBosses: [],
  completedAdventureSteps: [],
  telemetry: {},
  weeklyStreak: 1,
  graceWeeksUsed: 0,
  lastShippedIso: null
});
var V1_NODE_MAP = {
  "node-anchor": "node-ai",
  "node-trident": "node-ai",
  "node-forge": "node-github",
  "node-harbor": "node-cloudflare",
  "node-lantern": "node-live"
};
function uniqueValid(list, validSet, legacyMap) {
  if (!Array.isArray(list)) return [];
  const seen = /* @__PURE__ */ new Set();
  for (const rawItem of list) {
    if (typeof rawItem !== "string") continue;
    const item = legacyMap?.[rawItem] ?? rawItem;
    if (validSet.has(item)) seen.add(item);
  }
  return [...seen];
}
function clampTelemetry(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const src = raw;
  const num = (v, min, max) => {
    if (typeof v !== "number" && (typeof v !== "string" || v.trim() === "")) return void 0;
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : void 0;
  };
  const bool = (v) => typeof v === "boolean" ? v : void 0;
  return {
    ...num(src.lighthouseScore, 0, 100) !== void 0 ? { lighthouseScore: num(src.lighthouseScore, 0, 100) } : {},
    ...num(src.cls, 0, 10) !== void 0 ? { cls: num(src.cls, 0, 10) } : {},
    ...num(src.initialJsGzipBytes, 0, 5e6) !== void 0 ? { initialJsGzipBytes: num(src.initialJsGzipBytes, 0, 5e6) } : {},
    ...num(src.pageViewsMonthly, 0, 1e8) !== void 0 ? { pageViewsMonthly: num(src.pageViewsMonthly, 0, 1e8) } : {},
    ...bool(src.hasLlmsTxt) !== void 0 ? { hasLlmsTxt: bool(src.hasLlmsTxt) } : {},
    ...bool(src.hasServerJson) !== void 0 ? { hasServerJson: bool(src.hasServerJson) } : {},
    ...bool(src.hasCspHeaders) !== void 0 ? { hasCspHeaders: bool(src.hasCspHeaders) } : {},
    ...bool(src.scopedWorker) !== void 0 ? { scopedWorker: bool(src.scopedWorker) } : {},
    ...typeof src.measuredAtIso === "string" && src.measuredAtIso ? { measuredAtIso: src.measuredAtIso.slice(0, 64) } : {}
  };
}
function normalizeState(raw = {}) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const siteClass = SITE_CLASSES.some((c) => c.id === src.siteClass) ? src.siteClass : DEFAULT_HARBOR_STATE.siteClass;
  const client = resolveClientId2(src.client);
  const nodeIds = new Set(VOYAGE_NODES.map((n) => n.id));
  const bossIds = new Set(BOSS_AUDITS.map((b) => b.id));
  const advStepIds = validAdventureStepIds();
  const nodes = uniqueValid(["node-ai", ...Array.isArray(src.completedNodes) ? src.completedNodes : []], nodeIds, V1_NODE_MAP);
  const bosses = uniqueValid(src.clearedBosses, bossIds);
  const adventureSteps = uniqueValid(src.completedAdventureSteps, advStepIds);
  const rawSiteName = typeof src.siteName === "string" && src.siteName.trim() ? src.siteName : DEFAULT_HARBOR_STATE.siteName;
  const cleanName = sanitizeSiteSlug(rawSiteName, DEFAULT_HARBOR_STATE.siteName);
  const githubMode = src.githubMode === "organization" || src.githubMode === "enterprise" ? src.githubMode : "personal";
  const cloudflareMode = src.cloudflareMode === "business" ? "business" : "personal";
  const githubOwner = typeof src.githubOwner === "string" ? src.githubOwner.trim().replace(/[^a-zA-Z0-9-]/g, "").slice(0, 39) : "";
  return {
    schemaVersion: 2,
    siteClass,
    siteName: cleanName,
    workersUrl: sanitizeWorkersUrl(src.workersUrl, cleanName),
    githubMode,
    githubOwner,
    cloudflareMode,
    client,
    expressMode: Boolean(src.expressMode),
    completedNodes: nodes,
    clearedBosses: bosses,
    completedAdventureSteps: adventureSteps,
    telemetry: clampTelemetry(src.telemetry),
    weeklyStreak: Math.max(0, Math.min(520, Number(src.weeklyStreak ?? 1) || 0)),
    graceWeeksUsed: src.graceWeeksUsed ? 1 : 0,
    lastShippedIso: typeof src.lastShippedIso === "string" && src.lastShippedIso ? src.lastShippedIso : null
  };
}
function computeTier(xp) {
  let current = HARBOR_TIERS[0];
  for (const t of HARBOR_TIERS) {
    if (xp >= t.minXp) current = t;
  }
  const idx = HARBOR_TIERS.findIndex((t) => t.id === current.id);
  const nextTier = HARBOR_TIERS[idx + 1] ?? null;
  return { current, nextTier, xpToNext: nextTier ? Math.max(0, nextTier.minXp - xp) : 0 };
}
function autoClearedFromTelemetry(t) {
  const out = /* @__PURE__ */ new Set();
  if (t.hasCspHeaders) out.add("siren-secrets");
  if (t.initialJsGzipBytes !== void 0 && t.initialJsGzipBytes <= 15360) out.add("hydra-bloat");
  if (t.scopedWorker) out.add("kraken-drift");
  if (t.lighthouseScore !== void 0 && t.lighthouseScore >= 95 && (t.cls === void 0 || t.cls <= 0.1)) {
    out.add("leviathan-lag");
  }
  if (t.hasLlmsTxt && t.hasServerJson) out.add("phantom-fog");
  return out;
}
function evaluateHarbor(raw = {}) {
  const state = normalizeState(raw);
  const nodeSet = new Set(state.completedNodes);
  const telemetryCleared = autoClearedFromTelemetry(state.telemetry);
  const bossSet = /* @__PURE__ */ new Set([...state.clearedBosses, ...telemetryCleared]);
  const voyagePct = Math.round(state.completedNodes.length / VOYAGE_NODES.length * 100);
  const bossXp = BOSS_AUDITS.reduce((sum, b) => sum + (bossSet.has(b.id) ? b.xp : 0), 0);
  const maxXp = BOSS_AUDITS.reduce((sum, b) => sum + b.xp, 0);
  const advEval = evaluateAdventures(state.completedAdventureSteps);
  const xp = bossXp;
  const totalScoreXp = bossXp + advEval.adventureXp;
  const hullShields = bossSet.size;
  const tierInfo = computeTier(xp);
  const nextNode = VOYAGE_NODES.find((n) => !nodeSet.has(n.id)) ?? null;
  const nextBoss = BOSS_AUDITS.find((b) => !bossSet.has(b.id)) ?? null;
  const mcp = buildMcpSnippet(state.workersUrl, state.client);
  const bosses = BOSS_AUDITS.map((b) => {
    const cleared = bossSet.has(b.id);
    return {
      ...b,
      cleared,
      hpRemaining: cleared ? 0 : b.hpMax,
      telemetryAutoCleared: telemetryCleared.has(b.id)
    };
  });
  const deck = HARBOR_DECK.map((card) => ({
    ...card,
    unlocked: bossSet.has(card.bossId),
    rank: bossSet.has(card.bossId) ? xp >= 1400 ? 3 : xp >= 800 ? 2 : 1 : 0
  }));
  const clocks = [
    { id: "clock-cadence", label: "Shipping Cadence", filled: Math.min(4, state.weeklyStreak), segments: 4 },
    { id: "clock-js", label: "JS Budget <= 15 KB", filled: bossSet.has("hydra-bloat") ? 4 : 1, segments: 4 },
    { id: "clock-secrets", label: "Clean Secrets & CSP", filled: bossSet.has("siren-secrets") ? 4 : 1, segments: 4 },
    { id: "clock-edge", label: "$0 Edge Route Lock", filled: bossSet.has("kraken-drift") ? 4 : 1, segments: 4 },
    { id: "clock-aeo", label: "AEO & Lighthouse 95+", filled: bossSet.has("leviathan-lag") && bossSet.has("phantom-fog") ? 4 : bossSet.has("leviathan-lag") || bossSet.has("phantom-fog") ? 2 : 1, segments: 4 }
  ];
  return {
    state,
    voyagePct,
    xp,
    maxXp,
    adventureXp: advEval.adventureXp,
    totalScoreXp,
    completedAdventures: advEval.completedAdventures,
    totalAdventures: advEval.adventures.length,
    adventures: advEval.adventures,
    bosses,
    hullShields,
    maxShields: BOSS_AUDITS.length,
    tier: tierInfo.current,
    nextTier: tierInfo.nextTier,
    xpToNext: tierInfo.xpToNext,
    nextNode,
    nextBoss,
    deck,
    clocks,
    flame: {
      weeklyStreak: state.weeklyStreak,
      graceRemaining: state.graceWeeksUsed ? 0 : 1,
      status: state.weeklyStreak > 0 ? "lit" : "ember"
    },
    mcp,
    repoLinks: {
      webseidon: "https://github.com/Colorado-Startups/webseidon",
      brand: "https://github.com/Colorado-Startups/brand",
      storeApp: "https://coloradostartups.org/webseidon-app/"
    }
  };
}
function exportHarborSnapshot(raw = {}) {
  const ev = evaluateHarbor(raw);
  return {
    schemaVersion: 2,
    character: "Webseidon",
    generatedAt: ev.state.lastShippedIso || "snapshot-local",
    siteClass: ev.state.siteClass,
    siteName: ev.state.siteName,
    workersUrl: ev.state.workersUrl,
    githubMode: ev.state.githubMode,
    githubOwner: ev.state.githubOwner,
    cloudflareMode: ev.state.cloudflareMode,
    expressMode: ev.state.expressMode,
    voyagePct: ev.voyagePct,
    completedNodes: ev.state.completedNodes,
    clearedBosses: ev.state.clearedBosses,
    completedAdventureSteps: ev.state.completedAdventureSteps,
    telemetry: ev.state.telemetry,
    hullShields: ev.hullShields,
    tier: ev.tier.id,
    xp: ev.xp,
    adventureXp: ev.adventureXp,
    weeklyStreak: ev.state.weeklyStreak,
    graceWeeksUsed: ev.state.graceWeeksUsed
  };
}
function parseHarborSnapshot(jsonText2) {
  const parsed = JSON.parse(String(jsonText2));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || Number(parsed.schemaVersion) !== 1 && Number(parsed.schemaVersion) !== 2) {
    throw new Error("Invalid .webseidon/harbor.json snapshot schemaVersion");
  }
  return evaluateHarbor(parsed);
}

// packages/core/zip.ts
var CRC_TABLE2 = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc322(bytes) {
  let c = 4294967295;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE2[(c ^ bytes[i]) & 255] ^ c >>> 8;
  return (c ^ 4294967295) >>> 0;
}
function createStoredZip(files) {
  const enc2 = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [rawName, rawContent] of Object.entries(files)) {
    const nameBytes = enc2.encode(rawName);
    const data = rawContent instanceof Uint8Array ? rawContent : enc2.encode(String(rawContent));
    const crc = crc322(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 67324752, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 33639248, true);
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
  ev.setUint32(0, 101010256, true);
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
function mcpMergeGuide(endpoint) {
  const rows = DESKTOP_CLIENTS.map((c) => `- **${c.label}** (\`${c.id}\`, \`${c.format}\`): \`${c.mcpConfigPath}\``);
  return [
    `# Desktop AI MCP Setup (${DESKTOP_CLIENTS.length} Surfaces)`,
    "",
    `Remote Streamable HTTP endpoint: ${endpoint}`,
    "",
    `Policy: ${PRC_DATA_SOVEREIGNTY_POLICY}`,
    "",
    "Workspace configs at the ZIP root load directly in project folders; files under `mcp-configs/` merge cleanly into global client configs:",
    "",
    ...rows,
    ""
  ].join("\n");
}
function defaultSkillMd(siteName, endpoint) {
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
function buildSetupBundle({
  siteName,
  workersUrl,
  harborSnapshot
}) {
  const safe = normalizeState({ siteName, workersUrl });
  const endpoint = `${safe.workersUrl.replace(/\/+$/, "")}/mcp`;
  const snapshotPayload = harborSnapshot ?? exportHarborSnapshot(safe);
  const entries = {};
  for (const client of DESKTOP_CLIENTS) {
    const snippet = buildMcpSnippet(safe.workersUrl, client.id);
    entries[client.mcpConfigPath] = `${snippet.configText}
`;
    if (client.id === "m365") {
      entries["mcp-configs/m365/mcp-plugin.json"] = `${JSON.stringify(buildM365PluginManifest(safe.workersUrl), null, 2)}
`;
    }
  }
  entries["mcp-configs/README.md"] = mcpMergeGuide(endpoint);
  entries[".agents/skills/webseidon-site/SKILL.md"] = defaultSkillMd(safe.siteName, endpoint);
  entries[".github/copilot-instructions.md"] = `# Webseidon Site (${safe.siteName})

- Remote /mcp: ${endpoint}
- Light-only floor: #001970
- Scoped run_worker_first: ["/mcp", "/api/*"]
`;
  entries[".webseidon/harbor.json"] = `${JSON.stringify(snapshotPayload, null, 2)}
`;
  return createStoredZip(entries);
}

// packages/cli/index.ts
var VALUE_FLAGS = /* @__PURE__ */ new Set(["--dir", "--url", "--class", "--client", "--out", "--file", "--site"]);
var BOOL_FLAGS = /* @__PURE__ */ new Set(["--json", "--help", "-h", "--force"]);
function parseSubArgs(args) {
  const flags = /* @__PURE__ */ new Map();
  const bools = /* @__PURE__ */ new Set();
  const positionals = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (BOOL_FLAGS.has(arg)) {
      bools.add(arg);
      continue;
    }
    if (VALUE_FLAGS.has(arg)) {
      const next = args[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error(`Missing value for ${arg}`);
      }
      flags.set(arg, next);
      i += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`Unknown flag: ${arg}`);
    }
    positionals.push(arg);
  }
  return { flags, bools, positionals };
}
function formatHelp() {
  const clientIds = DESKTOP_CLIENTS.map((c) => c.id).join(", ");
  return [
    "Usage: webseidon <command> [options]",
    "",
    "Commands:",
    "  init [site-name] [--dir <path>] [--url <workers-url>] [--class <site-class>] [--force] [--json]",
    "      Create <dir>/.webseidon/harbor.json (schemaVersion 2) without overwriting existing progress unless --force.",
    "  pair [--client <id>] [--url <workers-url>] [--json]",
    `      Print Streamable HTTP /mcp setup snippet for any client (${clientIds}).`,
    "  bundle [--site <name>] [--url <workers-url>] [--out <file.zip>] [--json]",
    "      Generate 13-client Setup ZIP bundle (.mcp.json, M365 v1.4/v2.4, SKILL.md, harbor.json).",
    "  harbor [--file <path/to/harbor.json>] [--json]",
    "      Evaluate Harbor tier, Voyage %, 8 Adventures, and 5 Sea-Monster Boss shields."
  ].join("\n");
}
function runCli(argv, cwd = process.cwd()) {
  const [sub, ...rest] = argv;
  if (!sub || sub === "--help" || sub === "-h" || sub === "help") {
    return { code: 0, stdout: formatHelp(), stderr: "" };
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    return { code: 0, stdout: formatHelp(), stderr: "" };
  }
  let parsed;
  try {
    parsed = parseSubArgs(rest);
  } catch (err) {
    return { code: 2, stdout: "", stderr: `webseidon argument error: ${err instanceof Error ? err.message : String(err)}

${formatHelp()}` };
  }
  const asJson = parsed.bools.has("--json");
  try {
    if (sub === "init") {
      const rawSite = parsed.flags.get("--site") ?? parsed.positionals[0] ?? "my-webseidon-site";
      const siteName = sanitizeSiteSlug(rawSite);
      const targetDir = resolve2(cwd, parsed.flags.get("--dir") ?? ".");
      const workersUrl = sanitizeWorkersUrl(
        parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev",
        siteName
      );
      const siteClass = parsed.flags.get("--class") ?? "startup";
      const state = normalizeState({ siteName, workersUrl, siteClass });
      const snapshot = exportHarborSnapshot(state);
      const outDir = join2(targetDir, ".webseidon");
      const outFile = join2(outDir, "harbor.json");
      mkdirSync2(outDir, { recursive: true });
      const writeFlag = parsed.bools.has("--force") ? "w" : "wx";
      try {
        writeFileSync2(outFile, `${JSON.stringify(snapshot, null, 2)}
`, { flag: writeFlag });
      } catch (err) {
        if (err?.code === "EEXIST") {
          return {
            code: 1,
            stdout: "",
            stderr: `Existing Harbor state preserved at ${outFile}. Pass --force to overwrite.`
          };
        }
        throw err;
      }
      const summary = {
        file: outFile,
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        mcpEndpoint: `${state.workersUrl.replace(/\/+$/, "")}/mcp`,
        clientsSupported: DESKTOP_CLIENTS.length,
        harbor: snapshot
      };
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(summary, null, 2) : `Initialized ${outFile} (site=${state.siteName}, mcp=${summary.mcpEndpoint}, clients=${DESKTOP_CLIENTS.length})`,
        stderr: ""
      };
    }
    if (sub === "pair") {
      const clientId = parsed.flags.get("--client") ?? "antigravity";
      const url = sanitizeWorkersUrl(parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev");
      const snippet = buildMcpSnippet(url, clientId);
      const clientMeta = DESKTOP_CLIENTS.find((c) => c.id === snippet.clientId);
      const companionFile = snippet.clientId === "m365" ? {
        path: "mcp-configs/m365/mcp-plugin.json",
        config: buildM365PluginManifest(url)
      } : void 0;
      if (asJson) {
        const payload = companionFile ? { ...snippet, companionFile } : snippet;
        return { code: 0, stdout: JSON.stringify(payload, null, 2), stderr: "" };
      }
      const lines = [
        `${clientMeta?.label ?? snippet.clientId} (${snippet.clientId}) -> ${snippet.endpoint}`,
        `Config file: ${snippet.configPath}`,
        snippet.configText,
        ...companionFile ? ["", `Companion file: ${companionFile.path}`, JSON.stringify(companionFile.config, null, 2)] : []
      ];
      return { code: 0, stdout: lines.join("\n"), stderr: "" };
    }
    if (sub === "bundle") {
      const siteName = sanitizeSiteSlug(parsed.flags.get("--site") ?? parsed.positionals[0] ?? "my-webseidon-site");
      const workersUrl = sanitizeWorkersUrl(
        parsed.flags.get("--url") ?? "https://webseidon-game.coloradostartups.workers.dev",
        siteName
      );
      const hostname = new URL(workersUrl).hostname.trim().toLowerCase().replace(/\.+$/, "");
      if (PRC_BLOCKED_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))) {
        throw new Error(`Blocked host: ${hostname}`);
      }
      const outPath = resolve2(cwd, parsed.flags.get("--out") ?? `${siteName}-webseidon-setup.zip`);
      const state = normalizeState({ siteName, workersUrl });
      const snapshot = exportHarborSnapshot(state);
      const endpoint = `${state.workersUrl.replace(/\/+$/, "")}/mcp`;
      const clientCount = DESKTOP_CLIENTS.length;
      const zipBytes = buildSetupBundle({
        siteName: state.siteName,
        workersUrl: state.workersUrl,
        harborSnapshot: snapshot
      });
      mkdirSync2(dirname2(outPath), { recursive: true });
      writeFileSync2(outPath, zipBytes);
      const summary = { outPath, endpoint, clientCount, byteLength: zipBytes.byteLength };
      return {
        code: 0,
        stdout: asJson ? JSON.stringify(summary, null, 2) : `Wrote ${outPath} (${zipBytes.byteLength} bytes, ${clientCount} AI clients)`,
        stderr: ""
      };
    }
    if (sub === "harbor") {
      const filePath = resolve2(cwd, parsed.flags.get("--file") ?? ".webseidon/harbor.json");
      if (!existsSync(filePath)) {
        return { code: 1, stdout: "", stderr: `Harbor file not found: ${filePath}` };
      }
      const rawText = readFileSync2(filePath, "utf8");
      const evaluation = parseHarborSnapshot(rawText);
      if (asJson) {
        return { code: 0, stdout: JSON.stringify(evaluation, null, 2), stderr: "" };
      }
      return {
        code: 0,
        stdout: [
          `Site: ${evaluation.state.siteName} (${evaluation.state.siteClass})`,
          `Tier: ${evaluation.tier.label} | XP: ${evaluation.xp}/${evaluation.maxXp} | Voyage: ${evaluation.voyagePct}%`,
          `Adventures: ${evaluation.completedAdventures}/${evaluation.totalAdventures} | Cleared Bosses: ${evaluation.hullShields}/${evaluation.maxShields}`
        ].join("\n"),
        stderr: ""
      };
    }
    return { code: 2, stdout: "", stderr: `Unknown command: ${sub}

${formatHelp()}` };
  } catch (err) {
    return { code: 1, stdout: "", stderr: `webseidon error: ${err instanceof Error ? err.message : String(err)}` };
  }
}
function isCliEntry() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync2(resolve2(process.argv[1])) === realpathSync2(fileURLToPath(import.meta.url));
  } catch {
    return resolve2(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}
if (isCliEntry()) {
  const res = runCli(process.argv.slice(2));
  if (res.stdout) process.stdout.write(`${res.stdout}
`);
  if (res.stderr) process.stderr.write(`${res.stderr}
`);
  process.exitCode = res.code;
}
export {
  runCli
};
