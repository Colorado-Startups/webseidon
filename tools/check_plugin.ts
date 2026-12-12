#!/usr/bin/env node
/**
 * check_plugin.ts: validates .claude-plugin/marketplace.json, plugin.json, and all SKILL.md front matter.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LIMIT = 1536;

interface MarketplaceEntry {
  name?: unknown;
  source?: unknown;
  version?: unknown;
  license?: unknown;
}

interface Marketplace {
  name?: unknown;
  owner?: { name?: unknown };
  plugins?: MarketplaceEntry[];
}

function loadJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, 'utf8')) as T;
}

export function extractFrontmatter(text: string): Record<string, unknown> | string | null {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return null;
  try {
    const parsed: unknown = parseYaml(match[1]);
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return 'it is not a mapping of keys';
  } catch (err) {
    return err instanceof Error ? err.message.split('\n')[0] : String(err);
  }
}

function checkSkill(root: string, skillPath: string): string[] {
  const rel = relative(root, skillPath).replace(/\\/g, '/');
  const meta = extractFrontmatter(readFileSync(skillPath, 'utf8'));
  if (meta === null) return [`${rel} has no front matter`];
  if (typeof meta === 'string') {
    return [`${rel}: front matter is not valid YAML (${meta}); quote a value that holds ': '`];
  }
  const folderName = dirname(skillPath).split(/[/\\]/).pop();
  if (meta.name !== folderName) {
    return [`${rel}: name ${JSON.stringify(meta.name)} is not its folder's`];
  }
  if (typeof meta.description !== 'string' || meta.description.length === 0 || meta.description.length > LIMIT) {
    return [`${rel}: description is empty or over ${LIMIT} characters`];
  }
  return [];
}

function checkEntry(root: string, entry: MarketplaceEntry): string[] {
  const name = typeof entry.name === 'string' ? entry.name : '';
  const source = typeof entry.source === 'string' ? entry.source : '';
  const bad: string[] = KEBAB.test(name) ? [] : [`plugin ${JSON.stringify(name)} is not kebab-case`];
  if (!source.startsWith('./') || source.includes('..')) {
    return [...bad, `plugin ${JSON.stringify(name)}: source ${JSON.stringify(source)} must start with ./ and hold no ..`];
  }

  const pluginRoot = join(root, source);
  const manifest = loadJson<Record<string, unknown>>(join(pluginRoot, '.claude-plugin', 'plugin.json'));
  if (manifest.name !== name) {
    bad.push(`plugin ${JSON.stringify(name)}: plugin.json names ${JSON.stringify(manifest.name)}`);
  }
  for (const key of ['version', 'license'] as const) {
    if (key in entry && key in manifest && entry[key] !== manifest[key]) {
      bad.push(`plugin ${JSON.stringify(name)}: ${key} differs from plugin.json`);
    }
  }

  const skillsDir = join(pluginRoot, 'skills');
  const skills = existsSync(skillsDir)
    ? readdirSync(skillsDir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => join(skillsDir, e.name, 'SKILL.md'))
        .filter((p) => existsSync(p))
        .sort()
    : [];
  if (skills.length === 0) {
    return [...bad, `plugin ${JSON.stringify(name)} has no skills/<name>/SKILL.md`];
  }
  for (const skillPath of skills) {
    bad.push(...checkSkill(root, skillPath));
  }
  return bad;
}

export function findings(root: string): string[] {
  const market = loadJson<Marketplace>(join(root, '.claude-plugin', 'marketplace.json'));
  const bad: string[] = [];
  if (!market.name) bad.push('marketplace.json has no name');
  if (!Array.isArray(market.plugins) || market.plugins.length === 0) {
    bad.push('marketplace.json has no plugins');
    return !market.owner?.name ? [...bad, 'marketplace.json has no owner.name'] : bad;
  }
  if (!market.owner?.name) bad.push('marketplace.json has no owner.name');
  for (const entry of market.plugins) {
    bad.push(...checkEntry(root, entry));
  }
  return bad;
}

function seedFixture(dir: string, skillName: string, pluginName: string, description: string): void {
  mkdirSync(join(dir, '.claude-plugin'), { recursive: true });
  writeFileSync(
    join(dir, '.claude-plugin', 'marketplace.json'),
    JSON.stringify({ name: 'm', owner: { name: 'o' }, plugins: [{ name: 'good-one', source: './p', version: '1' }] }),
  );
  mkdirSync(join(dir, 'p', '.claude-plugin'), { recursive: true });
  writeFileSync(join(dir, 'p', '.claude-plugin', 'plugin.json'), JSON.stringify({ name: pluginName, version: '1' }));
  mkdirSync(join(dir, 'p', 'skills', 's'), { recursive: true });
  writeFileSync(join(dir, 'p', 'skills', 's', 'SKILL.md'), `---\nname: ${skillName}\ndescription: ${description}\n---\n`);
}

export function selfTest(): number {
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-plugin-'));
  try {
    const good = join(tmp, 'good');
    const bad = join(tmp, 'bad');
    const plain = join(tmp, 'plain');
    const empty = join(tmp, 'empty');
    seedFixture(good, 's', 'good-one', '"Use it when: quoted"');
    seedFixture(bad, 'other', 'Bad One', 'd');
    seedFixture(plain, 's', 'good-one', 'Use it when: unquoted');
    mkdirSync(join(empty, '.claude-plugin'), { recursive: true });
    writeFileSync(join(empty, '.claude-plugin', 'marketplace.json'), JSON.stringify({ name: 'm', owner: { name: 'o' }, plugins: [] }));

    const wrong = findings(bad);
    const plainRes = findings(plain);
    const emptyRes = findings(empty);
    const ok =
      findings(good).length === 0 &&
      wrong.length === 2 &&
      wrong.some((f) => f.includes('plugin.json names')) &&
      plainRes.length > 0 &&
      plainRes.every((f) => f.includes('not valid YAML')) &&
      emptyRes.includes('marketplace.json has no plugins');
    console.log(`check_plugin self-test: ${ok ? 'PASS' : 'FAIL'}`);
    return ok ? 0 : 1;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--self-test') {
    process.exit(selfTest());
  }
  const root = args[0] ? resolve(args[0]) : ROOT;
  try {
    const bad = findings(root);
    for (const line of bad) console.error(`::error::${line}`);
    console.log(`check_plugin: ${bad.length} findings`);
    process.exit(bad.length > 0 ? 1 : 0);
  } catch (err) {
    console.error(`::error::could not check: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}
