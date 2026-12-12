#!/usr/bin/env node
/**
 * Cross-platform Webseidon setup for desktop AI coding clients and site repositories.
 * Installs skills into ~/.agents/skills/<skill> and optionally copies templates/ starters safely.
 */
import { constants, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const CLIENT_IDS = ['antigravity', 'claude-desktop', 'opencode', 'zed', 'goose', 'ollama'] as const;

export interface StarterSpec {
  readonly src: string;
  readonly dest: string;
  readonly kind: 'file' | 'dir';
}

export const STARTER_MAP: Record<string, StarterSpec> = {
  design: { src: 'design/DESIGN.md', dest: 'DESIGN.md', kind: 'file' },
  pageRoles: { src: 'page-roles.md', dest: 'docs/page-roles.md', kind: 'file' },
  artRecord: { src: 'art-record.md', dest: 'docs/art-record.md', kind: 'file' },
  pullRequest: { src: 'pull-request.md', dest: '.github/PULL_REQUEST_TEMPLATE.md', kind: 'file' },
  boardTemplate: { src: 'board-template', dest: '.github/board-template', kind: 'dir' },
  wikiStarter: { src: 'wiki-starter', dest: 'docs/wiki', kind: 'dir' },
  tests: { src: 'tests', dest: 'tests/e2e', kind: 'dir' },
  hooks: { src: 'hooks', dest: '.claude/hooks', kind: 'dir' },
  csp: { src: 'csp', dest: 'tools', kind: 'dir' },
  overlay: { src: 'overlay', dest: 'scripts/overlay', kind: 'dir' },
  quality: { src: 'quality', dest: 'quality', kind: 'dir' },
  process: { src: 'process', dest: 'quality/process', kind: 'dir' },
};

function claudeConfigPath(root: string, platform: NodeJS.Platform): string {
  if (platform === 'win32') return path.join(root, 'AppData', 'Roaming', 'Claude', 'claude_desktop_config.json');
  if (platform === 'darwin') return path.join(root, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  return path.join(root, '.config', 'Claude', 'claude_desktop_config.json');
}

function buildClientSpecs(root: string, platform: NodeJS.Platform) {
  return [
    { id: 'antigravity', name: 'Antigravity', markers: [path.join(root, '.gemini')], configPath: path.join(root, '.gemini', 'config', 'mcp_config.json') },
    { id: 'claude-desktop', name: 'Claude Desktop', markers: [path.dirname(claudeConfigPath(root, platform))], configPath: claudeConfigPath(root, platform) },
    { id: 'opencode', name: 'OpenCode', markers: [path.join(root, '.config', 'opencode'), path.join(root, '.local', 'share', 'opencode')], configPath: path.join(root, '.config', 'opencode', 'opencode.json') },
    { id: 'zed', name: 'Zed', markers: [path.join(root, '.config', 'zed'), path.join(root, 'Library', 'Application Support', 'Zed')], configPath: path.join(root, '.config', 'zed', 'settings.json') },
    { id: 'goose', name: 'Goose', markers: [path.join(root, '.config', 'goose'), path.join(root, '.local', 'share', 'goose')], configPath: path.join(root, '.config', 'goose', 'config.yaml') },
    { id: 'ollama', name: 'Ollama', markers: [path.join(root, '.ollama')], configPath: path.join(root, '.ollama') },
  ];
}

export function detectClients(home = os.homedir(), platform: NodeJS.Platform = process.platform) {
  const root = path.resolve(home);
  return buildClientSpecs(root, platform).map((spec) => ({
    id: spec.id,
    name: spec.name,
    configPath: spec.configPath,
    detected: spec.markers.some((marker) => existsSync(marker)),
  }));
}

function nextBackupPath(destFile: string): string {
  const first = `${destFile}.bak`;
  if (!existsSync(first)) return first;
  let index = 1;
  while (existsSync(`${first}.${index}`)) index += 1;
  return `${first}.${index}`;
}

function copyFileSafe(srcFile: string, destFile: string, dryRun: boolean) {
  const existed = existsSync(destFile);
  if (existed && readFileSync(srcFile).equals(readFileSync(destFile))) {
    return { copied: 0, backedUp: 0, unchanged: 1 };
  }
  if (!dryRun) {
    mkdirSync(path.dirname(destFile), { recursive: true });
    if (existed) copyFileSync(destFile, nextBackupPath(destFile), constants.COPYFILE_EXCL);
    copyFileSync(srcFile, destFile);
  }
  return { copied: 1, backedUp: existed ? 1 : 0, unchanged: 0 };
}

function copyTreeSafe(srcDir: string, destDir: string, dryRun: boolean, stats = { copied: 0, backedUp: 0, unchanged: 0 }) {
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTreeSafe(srcPath, destPath, dryRun, stats);
    } else if (entry.isFile()) {
      const res = copyFileSafe(srcPath, destPath, dryRun);
      stats.copied += res.copied;
      stats.backedUp += res.backedUp;
      stats.unchanged += res.unchanged;
    }
  }
  return stats;
}

function readManagedMarker(destSkillDir: string): boolean {
  return existsSync(path.join(destSkillDir, '.webseidon-skill'));
}

function writeManagedMarker(destSkillDir: string, dryRun: boolean): void {
  if (!dryRun) {
    mkdirSync(destSkillDir, { recursive: true });
    writeFileSync(path.join(destSkillDir, '.webseidon-skill'), 'Colorado-Startups/webseidon\n', 'utf8');
  }
}

export function installSkills({
  home = os.homedir(),
  dryRun = false,
  force = false,
  sourceDir = REPO_ROOT,
}: { home?: string; dryRun?: boolean; force?: boolean; sourceDir?: string } = {}) {
  const srcSkills = path.join(path.resolve(sourceDir), 'plugin', 'skills');
  if (!existsSync(srcSkills)) throw new Error(`Missing plugin/skills directory: ${srcSkills}`);
  const destSkills = path.join(path.resolve(home), '.agents', 'skills');
  const entries = readdirSync(srcSkills, { withFileTypes: true }).filter((e) => e.isDirectory());
  const stats = { copied: 0, backedUp: 0, unchanged: 0, skipped: [] as string[] };

  for (const entry of entries) {
    const srcSkillDir = path.join(srcSkills, entry.name);
    const destSkillDir = path.join(destSkills, entry.name);
    if (existsSync(destSkillDir) && !readManagedMarker(destSkillDir) && !force) {
      stats.skipped.push(entry.name);
      continue;
    }
    copyTreeSafe(srcSkillDir, destSkillDir, dryRun, stats);
    writeManagedMarker(destSkillDir, dryRun);
  }
  return { destSkills, skillsCount: entries.length, dryRun, ...stats };
}

export function scaffoldSite({
  targetDir,
  dryRun = false,
  sourceDir = REPO_ROOT,
  starters = Object.keys(STARTER_MAP),
}: { targetDir: string; dryRun?: boolean; sourceDir?: string; starters?: readonly string[] }) {
  if (!targetDir) throw new Error('targetDir is required for scaffolding');
  const resolvedTarget = path.resolve(targetDir);
  const templatesRoot = path.join(path.resolve(sourceDir), 'templates');
  const summary = { targetDir: resolvedTarget, dryRun, copied: 0, backedUp: 0, unchanged: 0, starters: [] as string[] };

  for (const key of starters) {
    const spec = STARTER_MAP[key];
    if (!spec) throw new Error(`Unknown starter: ${key}`);
    const srcPath = path.join(templatesRoot, spec.src);
    const destPath = path.join(resolvedTarget, spec.dest);
    const res = spec.kind === 'file' ? copyFileSafe(srcPath, destPath, dryRun) : copyTreeSafe(srcPath, destPath, dryRun);
    summary.copied += res.copied;
    summary.backedUp += res.backedUp;
    summary.unchanged += res.unchanged;
    summary.starters.push(key);
  }
  return summary;
}

function resolveStarters(raw?: string | readonly string[]): string[] {
  if (!raw) return Object.keys(STARTER_MAP);
  const list = Array.isArray(raw) ? [...raw] : String(raw).split(',').map((s) => s.trim()).filter(Boolean);
  for (const item of list) {
    if (!STARTER_MAP[item]) throw new Error(`Unknown starter: ${item}`);
  }
  return list;
}

export function runInstall(options: {
  home?: string;
  platform?: NodeJS.Platform;
  dryRun?: boolean;
  force?: boolean;
  sourceDir?: string;
  scaffold?: string;
  starters?: string | readonly string[];
} = {}) {
  const home = path.resolve(options.home ?? os.homedir());
  const platform = options.platform ?? process.platform;
  const dryRun = Boolean(options.dryRun);
  const force = Boolean(options.force);
  const sourceDir = path.resolve(options.sourceDir ?? REPO_ROOT);
  const clients = detectClients(home, platform);
  const skills = installSkills({ home, dryRun, force, sourceDir });
  const scaffold = options.scaffold
    ? scaffoldSite({ targetDir: options.scaffold, dryRun, sourceDir, starters: resolveStarters(options.starters) })
    : null;
  return {
    dryRun,
    skills,
    scaffold,
    clients,
    ecosystem: {
      githubSetup: 'SoulCraft-Org/bastion',
      openWeightCompute: 'SoulCraft-Org/pylon',
      cloudflareWorker: 'starter/wrangler.jsonc',
    },
  };
}

function readFlagValue(argv: readonly string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (!next || next.startsWith('-')) throw new Error(`Missing value for ${flag}`);
  return next;
}

function parseArgs(argv: readonly string[]) {
  const opts: { dryRun: boolean; json: boolean; force: boolean; help?: boolean; home?: string; scaffold?: string; starters?: string } = {
    dryRun: false,
    json: false,
    force: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--home') opts.home = readFlagValue(argv, i++, arg);
    else if (arg === '--scaffold') opts.scaffold = readFlagValue(argv, i++, arg);
    else if (arg === '--starters') opts.starters = readFlagValue(argv, i++, arg);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return opts;
}

function printSummary(summary: ReturnType<typeof runInstall>): void {
  const mode = summary.dryRun ? 'dry-run' : 'applied';
  console.log(`Webseidon install (${mode}): ${summary.skills.skillsCount} skills -> ${summary.skills.destSkills}`);
  if (summary.skills.skipped.length > 0) {
    console.log(`  ! skipped conflicting non-Webseidon skill(s): ${summary.skills.skipped.join(', ')} (pass --force to replace and back up)`);
  }
  for (const client of summary.clients) {
    console.log(`  - ${client.name} (${client.id}): ${client.detected ? 'detected' : 'not detected'}`);
  }
  if (summary.scaffold) {
    console.log(`Scaffolded [${summary.scaffold.starters.join(', ')}] -> ${summary.scaffold.targetDir} (copied=${summary.scaffold.copied}, backedUp=${summary.scaffold.backedUp})`);
  }
}

function isCliEntry(): boolean {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(path.resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isCliEntry()) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help) {
      console.log('Usage: node tools/install.ts [--dry-run] [--home <dir>] [--scaffold <site-dir>] [--starters a,b] [--json]');
      process.exit(0);
    }
    const result = runInstall(opts);
    if (opts.json) console.log(JSON.stringify(result, null, 2));
    else printSummary(result);
  } catch (err) {
    console.error(`install error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
