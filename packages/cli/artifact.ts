/**
 * Reproducible source-bound PublishArtifact packer for Webseidon Linux desktop deploys.
 * Collects Worker ES/JSON modules, static assets from dist/, headers digest, lockfile SHA-256,
 * and strict wrangler.jsonc policy checks into a canonically digested schemaVersion 1 artifact.
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, posix, relative, resolve, sep } from 'node:path';

export const ARTIFACT_SCHEMA_VERSION = 1;
export const REQUIRED_RUN_WORKER_FIRST = Object.freeze(['/mcp', '/api/*'] as const);
export const FORBIDDEN_PAID_BINDINGS = Object.freeze([
  'r2_buckets',
  'd1_databases',
  'kv_namespaces',
  'durable_objects',
  'queues',
  'vectorize',
  'hyperdrive',
  'ai',
  'analytics_engine_datasets',
] as const);

const MAX_WORKER_MODULES = 64;
const MAX_WORKER_MODULE_BYTES = 5 * 1024 * 1024;
const MAX_WORKER_TOTAL_BYTES = 10 * 1024 * 1024;
const MAX_ASSETS = 256;
const MAX_ASSET_BYTES = 25 * 1024 * 1024;
const MAX_ASSET_TOTAL_BYTES = 50 * 1024 * 1024;

const SHA256_LOWER_RE = /^[0-9a-f]{64}$/;
const COMMIT_SHA_LOWER_RE = /^[0-9a-f]{40}$/;
const COMPAT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const MIME_BY_EXT: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.webmanifest': 'application/manifest+json',
};

export interface ArtifactSource {
  readonly owner: string;
  readonly repo: string;
  readonly branch: string;
  readonly commitSha: string;
  readonly lockfileSha256: string | null;
}

export interface ArtifactConfig {
  readonly compatibilityDate: string;
  readonly compatibilityFlags: readonly string[];
  readonly runWorkerFirst: readonly string[];
  readonly paidBindings: readonly string[];
}

export interface ArtifactEntry {
  readonly path: string;
  readonly contentType: string;
  readonly size: number;
  readonly sha256: string;
  readonly base64: string;
}

export interface PublishArtifact {
  readonly schemaVersion: 1;
  readonly source: ArtifactSource;
  readonly config: ArtifactConfig;
  readonly mainModule: string;
  readonly workerModules: readonly ArtifactEntry[];
  readonly assets: readonly ArtifactEntry[];
  readonly headersSha256: string | null;
  readonly artifactDigest: string;
}

export interface PackArtifactOptions {
  readonly dir: string;
  readonly owner: string;
  readonly repo: string;
  readonly branch: string;
  readonly commitSha: string;
}

export function sha256Hex(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function compareCodeUnits(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function canonicalizeValue(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalizeValue);
  const rec = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(rec).sort(compareCodeUnits)) {
    out[key] = canonicalizeValue(rec[key]);
  }
  return out;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

export function canonicalSha256(value: unknown): string {
  return sha256Hex(canonicalJson(value));
}

export function computeArtifactDigest(artifact: Omit<PublishArtifact, 'artifactDigest'>): string {
  return canonicalSha256({
    schemaVersion: artifact.schemaVersion,
    source: artifact.source,
    config: artifact.config,
    mainModule: artifact.mainModule,
    workerModules: artifact.workerModules.map((m) => ({
      path: m.path,
      contentType: m.contentType,
      size: m.size,
      sha256: m.sha256.toLowerCase(),
    })),
    assets: artifact.assets.map((a) => ({
      path: a.path,
      contentType: a.contentType,
      size: a.size,
      sha256: a.sha256.toLowerCase(),
    })),
    headersSha256: artifact.headersSha256 ? artifact.headersSha256.toLowerCase() : null,
  });
}

function validateOwner(owner: string): string {
  const clean = owner.trim();
  if (
    !clean ||
    clean.length > 39 ||
    clean.startsWith('-') ||
    clean.endsWith('-') ||
    clean.includes('--') ||
    !/^[A-Za-z0-9-]+$/.test(clean)
  ) {
    throw new Error(`Invalid GitHub owner: ${owner}`);
  }
  return clean;
}

function validateRepo(repo: string): string {
  const clean = repo.trim();
  if (
    !clean ||
    clean.length > 63 ||
    clean.startsWith('-') ||
    clean.endsWith('-') ||
    !/^[a-z0-9-]+$/.test(clean)
  ) {
    throw new Error(`Invalid GitHub repo name (expected 1 to 63 lowercase letters, digits, or hyphens): ${repo}`);
  }
  return clean;
}

function validateBranch(branch: string): string {
  if (
    !branch ||
    branch.length > 128 ||
    branch.startsWith('/') ||
    branch.endsWith('/') ||
    branch.startsWith('-') ||
    branch.endsWith('.') ||
    branch.includes('..') ||
    branch.includes('//') ||
    branch.includes('@{') ||
    branch.split('/').some((seg) => !seg || seg.startsWith('.') || seg.endsWith('.lock')) ||
    /[\s\x00-\x1f\x7f~^:?*[\\]/.test(branch)
  ) {
    throw new Error(`Invalid Git branch name: ${branch}`);
  }
  return branch;
}

function validateCommitSha(sha: string): string {
  if (!COMMIT_SHA_LOWER_RE.test(sha)) {
    throw new Error(`Invalid commit SHA (expected 40 lowercase hex characters): ${sha}`);
  }
  return sha;
}

function assertNotSymlinkFile(filePath: string, label: string): void {
  const st = lstatSync(filePath);
  if (st.isSymbolicLink()) {
    throw new Error(`Refusing symlink for ${label}: ${filePath}`);
  }
  if (!st.isFile()) {
    throw new Error(`Expected regular file for ${label}: ${filePath}`);
  }
}

function assertNotSymlinkDir(dirPath: string, label: string): void {
  const st = lstatSync(dirPath);
  if (st.isSymbolicLink()) {
    throw new Error(`Refusing symlink directory for ${label}: ${dirPath}`);
  }
  if (!st.isDirectory()) {
    throw new Error(`Expected directory for ${label}: ${dirPath}`);
  }
}

/** Strips JSONC line/block comments and trailing commas without corrupting string literals. */
export function parseJsonc(raw: string): unknown {
  let out = '';
  let i = 0;
  let inString = false;
  while (i < raw.length) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < raw.length) {
        out += raw[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < raw.length && raw[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      let closed = false;
      while (i + 1 < raw.length) {
        if (raw[i] === '*' && raw[i + 1] === '/') {
          i += 2;
          closed = true;
          break;
        }
        if (raw[i] === '\n') out += '\n';
        i += 1;
      }
      if (!closed) throw new Error('Unterminated block comment in wrangler.jsonc');
      continue;
    }
    out += ch;
    i += 1;
  }

  // Strip trailing commas before } or ] outside strings.
  let cleaned = '';
  inString = false;
  i = 0;
  while (i < out.length) {
    const ch = out[i];
    if (inString) {
      cleaned += ch;
      if (ch === '\\' && i + 1 < out.length) {
        cleaned += out[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      i += 1;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j += 1;
      if (out[j] === '}' || out[j] === ']') {
        i += 1;
        continue;
      }
    }
    cleaned += ch;
    i += 1;
  }
  return JSON.parse(cleaned);
}

function assetMimeType(assetPath: string): string {
  const base = posix.basename(assetPath);
  if (base === '_headers' || base === '_redirects') return 'text/plain; charset=utf-8';
  const ext = extname(base).toLowerCase();
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

function workerModuleMimeType(modulePath: string): string {
  const ext = extname(modulePath).toLowerCase();
  if (ext === '.json') return 'application/json';
  if (ext === '.mjs' || ext === '.js') return 'application/javascript+module';
  throw new Error(`Unsupported Worker module extension: ${modulePath}`);
}

function validateSafeModuleName(name: string): void {
  if (
    !name ||
    name.length > 128 ||
    name.startsWith('/') ||
    name.startsWith('.') ||
    name.includes('\\') ||
    name.includes('..') ||
    /[\x00-\x1f\x7f"]/.test(name) ||
    name.split('/').some((seg) => !seg || seg === '.' || seg === '..' || seg.toLowerCase() === '.git')
  ) {
    throw new Error(`Unsafe Worker module path: ${name}`);
  }
}

function validateSafeAssetPath(assetPath: string): void {
  if (
    !assetPath.startsWith('/') ||
    assetPath.length > 512 ||
    assetPath.includes('\\') ||
    assetPath.includes('//') ||
    /[\x00-\x1f\x7f"]/.test(assetPath) ||
    assetPath
      .slice(1)
      .split('/')
      .some((seg) => !seg || seg === '.' || seg === '..' || seg.toLowerCase() === '.git')
  ) {
    throw new Error(`Unsafe static asset path: ${assetPath}`);
  }
}

function collectAssets(distDir: string): ArtifactEntry[] {
  assertNotSymlinkDir(distDir, 'dist directory');
  const entries: ArtifactEntry[] = [];
  const seen = new Set<string>();
  let totalBytes = 0;

  const walk = (dir: string) => {
    const dirEntries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      compareCodeUnits(a.name, b.name),
    );
    for (const entry of dirEntries) {
      const full = join(dir, entry.name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) {
        throw new Error(`Refusing symlink inside dist/: ${full}`);
      }
      if (st.isDirectory()) {
        walk(full);
        continue;
      }
      if (!st.isFile()) {
        throw new Error(`Unsupported entry inside dist/: ${full}`);
      }
      const rel = relative(distDir, full).split(sep).join('/');
      const assetPath = `/${rel}`;
      validateSafeAssetPath(assetPath);
      if (seen.has(assetPath)) {
        throw new Error(`Duplicate static asset path: ${assetPath}`);
      }
      seen.add(assetPath);
      const raw = readFileSync(full);
      if (raw.byteLength > MAX_ASSET_BYTES) {
        throw new Error(`Static asset exceeds ${MAX_ASSET_BYTES} bytes: ${assetPath}`);
      }
      totalBytes += raw.byteLength;
      if (totalBytes > MAX_ASSET_TOTAL_BYTES) {
        throw new Error(`Total static assets exceed ${MAX_ASSET_TOTAL_BYTES} bytes`);
      }
      if (entries.length >= MAX_ASSETS) {
        throw new Error(`Static assets exceed maximum count of ${MAX_ASSETS}`);
      }
      entries.push({
        path: assetPath,
        contentType: assetMimeType(assetPath),
        size: raw.byteLength,
        sha256: sha256Hex(raw),
        base64: raw.toString('base64'),
      });
    }
  };

  walk(distDir);
  entries.sort((a, b) => compareCodeUnits(a.path, b.path));
  if (!entries.some((e) => e.path === '/index.html')) {
    throw new Error('Built dist/ is missing required /index.html');
  }
  return entries;
}

const IMPORT_SPECIFIER_RE =
  /(?:^|[\s;])(?:import|export)\s+(?:[^;'"`]*?\s+from\s+)?(['"])(\.{1,2}\/[^'"\r\n]+)\1/g;

function extractRelativeSpecifiers(source: string): string[] {
  const specs: string[] = [];
  let re = new RegExp(IMPORT_SPECIFIER_RE.source, 'g');
  // Strip single-line and block comments safely without altering string contents.
  let uncommented = '';
  let i = 0;
  let quote: string | null = null;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (quote) {
      uncommented += ch;
      if (ch === '\\' && i + 1 < source.length) {
        uncommented += source[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      uncommented += ch;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i + 1 < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') uncommented += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }
    uncommented += ch;
    i += 1;
  }

  let match: RegExpExecArray | null;
  while ((match = re.exec(uncommented)) !== null) {
    const spec = match[2];
    if (!specs.includes(spec)) specs.push(spec);
  }
  return specs;
}

function collectWorkerModules(
  rootDir: string,
  srcDir: string,
  mainEntryAbs: string,
): { mainModule: string; workerModules: ArtifactEntry[] } {
  assertNotSymlinkDir(srcDir, 'src directory');
  assertNotSymlinkFile(mainEntryAbs, 'Worker main module');
  const mainRel = relative(srcDir, mainEntryAbs).split(sep).join('/');
  validateSafeModuleName(mainRel);
  const harborJsonAbs = join(rootDir, '.webseidon', 'harbor.json');

  const modules = new Map<string, { contentType: string; bytes: Buffer }>();
  const queue: { abs: string; modName: string }[] = [{ abs: mainEntryAbs, modName: mainRel }];
  const queued = new Set<string>([mainRel]);
  let harborIncluded = false;

  while (queue.length > 0) {
    const item = queue.shift()!;
    assertNotSymlinkFile(item.abs, `Worker module ${item.modName}`);
    if (item.modName === 'harbor.json' && harborIncluded) {
      throw new Error('Module name collision: src/harbor.json conflicts with .webseidon/harbor.json');
    }
    if (item.modName.endsWith('.test.mjs') || item.modName.endsWith('.test.js')) {
      throw new Error(`Refusing test file inside Worker module graph: ${item.modName}`);
    }
    const contentType = workerModuleMimeType(item.modName);
    const rawBuf = readFileSync(item.abs);
    if (contentType === 'application/json') {
      JSON.parse(rawBuf.toString('utf8'));
      modules.set(item.modName, { contentType, bytes: rawBuf });
      continue;
    }

    let text = rawBuf.toString('utf8');
    const specs = extractRelativeSpecifiers(text);
    for (const spec of specs) {
      const targetAbs = resolve(dirname(item.abs), spec);
      if (targetAbs === harborJsonAbs) {
        if (!existsSync(harborJsonAbs)) {
          throw new Error(`Worker module ${item.modName} imports missing .webseidon/harbor.json`);
        }
        assertNotSymlinkFile(harborJsonAbs, '.webseidon/harbor.json');
        const harborBuf = readFileSync(harborJsonAbs);
        JSON.parse(harborBuf.toString('utf8'));
        const targetModName = 'harbor.json';
        if (!harborIncluded && (modules.has(targetModName) || queued.has(targetModName))) {
          throw new Error('Module name collision: src/harbor.json conflicts with .webseidon/harbor.json');
        }
        modules.set(targetModName, { contentType: 'application/json', bytes: harborBuf });
        harborIncluded = true;
        const fromDir = posix.dirname(item.modName);
        let rewritten = posix.relative(fromDir === '.' ? '' : fromDir, targetModName);
        if (!rewritten.startsWith('.')) rewritten = `./${rewritten}`;
        text = text.replaceAll(`'${spec}'`, `'${rewritten}'`).replaceAll(`"${spec}"`, `"${rewritten}"`);
        continue;
      }

      const relToSrc = relative(srcDir, targetAbs);
      if (relToSrc.startsWith('..') || relToSrc === '' || resolve(srcDir, relToSrc) !== targetAbs) {
        throw new Error(`Worker module ${item.modName} imports path outside src/: ${spec}`);
      }
      if (!existsSync(targetAbs)) {
        throw new Error(`Worker module ${item.modName} imports missing file: ${spec}`);
      }
      const depModName = relToSrc.split(sep).join('/');
      validateSafeModuleName(depModName);
      if (depModName === 'harbor.json' && harborIncluded) {
        throw new Error('Module name collision: src/harbor.json conflicts with .webseidon/harbor.json');
      }
      if (!queued.has(depModName)) {
        queued.add(depModName);
        queue.push({ abs: targetAbs, modName: depModName });
      }
    }

    modules.set(item.modName, { contentType, bytes: Buffer.from(text, 'utf8') });
  }

  let totalBytes = 0;
  const entries: ArtifactEntry[] = [];
  for (const [modName, info] of [...modules.entries()].sort((a, b) => compareCodeUnits(a[0], b[0]))) {
    if (info.bytes.byteLength > MAX_WORKER_MODULE_BYTES) {
      throw new Error(`Worker module exceeds ${MAX_WORKER_MODULE_BYTES} bytes: ${modName}`);
    }
    totalBytes += info.bytes.byteLength;
    if (totalBytes > MAX_WORKER_TOTAL_BYTES) {
      throw new Error(`Total Worker modules exceed ${MAX_WORKER_TOTAL_BYTES} bytes`);
    }
    if (entries.length >= MAX_WORKER_MODULES) {
      throw new Error(`Worker modules exceed maximum count of ${MAX_WORKER_MODULES}`);
    }
    entries.push({
      path: modName,
      contentType: info.contentType,
      size: info.bytes.byteLength,
      sha256: sha256Hex(info.bytes),
      base64: info.bytes.toString('base64'),
    });
  }

  if (!entries.some((e) => e.path === mainRel)) {
    throw new Error(`Worker mainModule missing from collected modules: ${mainRel}`);
  }
  return { mainModule: mainRel, workerModules: entries };
}

export function packPublishArtifact(options: PackArtifactOptions): PublishArtifact {
  const owner = validateOwner(options.owner);
  const repo = validateRepo(options.repo);
  const branch = validateBranch(options.branch);
  const commitSha = validateCommitSha(options.commitSha);

  const rootDir = resolve(options.dir);
  if (!existsSync(rootDir)) {
    throw new Error(`Source directory does not exist: ${rootDir}`);
  }
  assertNotSymlinkDir(rootDir, 'source directory');

  const wranglerPath = join(rootDir, 'wrangler.jsonc');
  if (!existsSync(wranglerPath)) {
    throw new Error(`Missing wrangler.jsonc in ${rootDir}`);
  }
  assertNotSymlinkFile(wranglerPath, 'wrangler.jsonc');
  const rawWrangler = parseJsonc(readFileSync(wranglerPath, 'utf8'));
  if (!rawWrangler || typeof rawWrangler !== 'object' || Array.isArray(rawWrangler)) {
    throw new Error('wrangler.jsonc must contain a JSON object');
  }
  const wrangler = rawWrangler as Record<string, unknown>;

  for (const key of FORBIDDEN_PAID_BINDINGS) {
    if (Object.prototype.hasOwnProperty.call(wrangler, key) && wrangler[key] !== undefined && wrangler[key] !== null) {
      throw new Error(`Refusing unauthorized paid binding "${key}" in wrangler.jsonc`);
    }
  }
  if (Array.isArray(wrangler.bindings)) {
    for (const binding of wrangler.bindings) {
      if (binding && typeof binding === 'object' && !Array.isArray(binding)) {
        const bType = (binding as Record<string, unknown>).type;
        if (bType !== 'assets') {
          throw new Error(`Refusing unauthorized binding type "${String(bType)}" in wrangler.jsonc`);
        }
      }
    }
  }

  const assetsCfg = wrangler.assets;
  if (!assetsCfg || typeof assetsCfg !== 'object' || Array.isArray(assetsCfg)) {
    throw new Error('wrangler.jsonc must define an assets object');
  }
  const assetsRec = assetsCfg as Record<string, unknown>;
  const runWorkerFirst = assetsRec.run_worker_first;
  if (
    !Array.isArray(runWorkerFirst) ||
    runWorkerFirst.length !== REQUIRED_RUN_WORKER_FIRST.length ||
    runWorkerFirst[0] !== REQUIRED_RUN_WORKER_FIRST[0] ||
    runWorkerFirst[1] !== REQUIRED_RUN_WORKER_FIRST[1]
  ) {
    throw new Error('wrangler.jsonc assets.run_worker_first must equal ["/mcp", "/api/*"]');
  }

  const compatibilityDate = wrangler.compatibility_date;
  if (typeof compatibilityDate !== 'string' || !COMPAT_DATE_RE.test(compatibilityDate)) {
    throw new Error('wrangler.jsonc must include a valid YYYY-MM-DD compatibility_date');
  }

  let compatibilityFlags: string[] = [];
  if (wrangler.compatibility_flags !== undefined) {
    if (
      !Array.isArray(wrangler.compatibility_flags) ||
      !wrangler.compatibility_flags.every((f) => typeof f === 'string' && f.trim().length > 0)
    ) {
      throw new Error('wrangler.jsonc compatibility_flags must be an array of non-empty strings');
    }
    compatibilityFlags = wrangler.compatibility_flags.map((f) => f.trim());
  }

  const mainRelSpec = typeof wrangler.main === 'string' && wrangler.main.trim() ? wrangler.main.trim() : './src/worker.mjs';
  const assetsDirSpec =
    typeof assetsRec.directory === 'string' && assetsRec.directory.trim() ? assetsRec.directory.trim() : './dist';

  const srcDir = join(rootDir, 'src');
  const mainEntryAbs = resolve(rootDir, mainRelSpec);
  const relMainToSrc = relative(srcDir, mainEntryAbs);
  if (relMainToSrc.startsWith('..') || !existsSync(mainEntryAbs)) {
    throw new Error(`wrangler.jsonc main must resolve to an existing file under src/: ${mainRelSpec}`);
  }

  const distDir = resolve(rootDir, assetsDirSpec);
  const relDistToRoot = relative(rootDir, distDir);
  if (relDistToRoot.startsWith('..') || !existsSync(distDir)) {
    throw new Error(`wrangler.jsonc assets.directory must resolve inside project directory: ${assetsDirSpec}`);
  }

  let lockfileSha256: string | null = null;
  const lockfilePath = join(rootDir, 'package-lock.json');
  if (existsSync(lockfilePath)) {
    assertNotSymlinkFile(lockfilePath, 'package-lock.json');
    lockfileSha256 = sha256Hex(readFileSync(lockfilePath));
    if (!SHA256_LOWER_RE.test(lockfileSha256)) {
      throw new Error('Computed invalid lockfile SHA-256');
    }
  }

  const { mainModule, workerModules } = collectWorkerModules(rootDir, srcDir, mainEntryAbs);
  const assets = collectAssets(distDir);
  const headersAsset = assets.find((a) => a.path === '/_headers');
  const headersSha256 = headersAsset ? headersAsset.sha256 : null;

  const unsigned: Omit<PublishArtifact, 'artifactDigest'> = {
    schemaVersion: ARTIFACT_SCHEMA_VERSION,
    source: {
      owner,
      repo,
      branch,
      commitSha,
      lockfileSha256,
    },
    config: {
      compatibilityDate,
      compatibilityFlags,
      runWorkerFirst: [...REQUIRED_RUN_WORKER_FIRST],
      paidBindings: [],
    },
    mainModule,
    workerModules,
    assets,
    headersSha256,
  };

  return {
    ...unsigned,
    artifactDigest: computeArtifactDigest(unsigned),
  };
}
