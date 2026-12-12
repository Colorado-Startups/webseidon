#!/usr/bin/env node
/**
 * guards.mts: the three Claude Code PreToolUse guards (Webseidon templates/hooks).
 * Uses .mts so target repos without "type": "module" run natively on Node 26 without warnings.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GIT = String.raw`\bgit(?:\s+-[Cc]\s+\S+|\s+--[\w-]+(?:=\S+)?)*\s+`;
const WHOLE = String.raw`(?:-[a-zA-Z]*[Au][a-zA-Z]*|--all|--update|["']?(?:\.|\./|\*|:/)["']?)`;
const PATHSPECS = new Set(['.', './', '*', ':/']);

const STAGING: readonly [string, RegExp, string][] = [
  [
    'add-all',
    new RegExp(`${GIT}(?:add|stage)\\b[^|;&\\n]*\\s${WHOLE}(?=\\s|$|[;&|])`),
    'git add or git stage with -A, --all, -u, ., ./, * or :/ stages the whole tree. Name the paths: git add <paths>',
  ],
  [
    'commit-all',
    new RegExp(`${GIT}commit\\b[^|;&\\n]*\\s(?:--all|-[a-zA-Z]*a[a-zA-Z]*)(?=\\s|$|[;&|])`),
    'git commit -a commits every change in the tree. Stage explicit paths, then commit those',
  ],
  [
    'amend',
    new RegExp(`${GIT}commit\\b[^|;&\\n]*--amend(?![^|;&\\n]*\\s--\\s)`),
    'git commit --amend with no pathspec rewrites the whole last commit. Pass -- <paths>, or make a new commit',
  ],
];

const STAGING_SAMPLES: readonly [string, 'block' | 'pass'][] = [
  ['git add -A', 'block'],
  ['git -C site add .', 'block'],
  ['git stage -u', 'block'],
  ['git -c core.autocrlf=false add .', 'block'],
  ['git add ./', 'block'],
  ['git add *', 'block'],
  ['git add -vA', 'block'],
  ['git add "."', 'block'],
  ["git commit -am 'fix'", 'block'],
  ['git commit -va', 'block'],
  ['git commit --amend', 'block'],
  ['git add src/pages/index.astro', 'pass'],
  ['git add ./src/a.ts', 'pass'],
  ['git add -p src/a.ts', 'pass'],
  ['git commit -m "git add . and -A in the docs"', 'pass'],
  ['git commit --amend --no-edit -- src/a.ts', 'pass'],
];

const WRANGLER = String.raw`\bwrangler(?:@\S*)?\s(?:.*\s)?`;

interface GuardRule {
  glob?: string;
  why: string;
  pattern?: string;
  unless?: string[];
  only_with?: string[];
  unless_input?: Record<string, string>;
}

interface GuardSample {
  guard: 'generated' | 'staging' | 'deploy';
  expect: 'block' | 'pass' | 'ask';
  path?: string;
  tool?: string;
  input?: Record<string, unknown>;
  command?: string;
}

interface GuardsData {
  generated: Required<Pick<GuardRule, 'glob' | 'why'>>[];
  deploy: GuardRule[];
  tools: GuardRule[];
  samples: GuardSample[];
}

interface ToolEvent {
  tool_name?: string;
  tool_input?: Record<string, unknown>;
}

type Verdict = readonly ['block' | 'pass' | 'ask', string, string | null];

export function globRe(glob: string): RegExp {
  const escaped = glob.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pat = escaped.replace(/\\\*\\\*/g, '\0').replace(/\\\*/g, '[^/]*').replace(/\\\?/g, '[^/]');
  return new RegExp(`^${pat.replace(/\0/g, '.*')}$`);
}

export function repoPath(filePath: string, root: string): string {
  const relRaw = filePath.startsWith('/') || /^[A-Za-z]:[\\/]/.test(filePath) ? relative(root, filePath) : filePath;
  return relRaw
    .replace(/\\/g, '/')
    .replace(/^(?:\.\.\/)+/, '')
    .replace(/^(?:[^/]+\/)*?\.claude\/worktrees\/[^/]+\//, '');
}

export function generated(event: ToolEvent, data: GuardsData, root: string): Verdict {
  const rawPath = typeof event.tool_input?.file_path === 'string' ? event.tool_input.file_path : '';
  const rel = repoPath(rawPath, root);
  for (let i = 0; i < data.generated.length; i += 1) {
    const g = data.generated[i];
    if (globRe(g.glob).test(rel)) {
      return ['block', `${rel} is generated: ${g.why}`, `generated:${i}`];
    }
  }
  return ['pass', '', null];
}

export function staging(event: ToolEvent): Verdict {
  const rawCmd = typeof event.tool_input?.command === 'string' ? event.tool_input.command : '';
  const bare = rawCmd.replace(/"([^"]*)"|'([^']*)'/g, (whole, g1?: string, g2?: string) => {
    const inner = g1 ?? g2 ?? '';
    return PATHSPECS.has(inner) ? whole : '""';
  });
  for (let i = 0; i < STAGING.length; i += 1) {
    const [, pattern, why] = STAGING[i];
    if (pattern.test(bare)) {
      return ['block', why, `staging:${i}`];
    }
  }
  return ['pass', '', null];
}

function compileRuleRegex(raw: string): RegExp {
  return new RegExp(raw);
}

function bashDeployHit(command: string, rules: readonly GuardRule[]): readonly [number, string] | null {
  for (const segment of command.split(/&&|\|\||[;|\n]/)) {
    const words = segment.trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < rules.length; i += 1) {
      const r = rules[i];
      if (!r.pattern) continue;
      const rx = compileRuleRegex(r.pattern.replaceAll('{wrangler}', WRANGLER));
      const unlessOk = !(r.unless ?? []).some((f) => words.includes(f));
      const onlyWithOk = (r.only_with ?? []).every((f) => words.includes(f));
      if (rx.test(segment) && unlessOk && onlyWithOk) {
        return [i, r.why];
      }
    }
  }
  return null;
}

function toolDeployHit(tool: string, given: Record<string, unknown>, rules: readonly GuardRule[]): readonly [number, string] | null {
  const name = tool.includes('__') ? tool.slice(tool.lastIndexOf('__') + 2) : tool;
  for (let i = 0; i < rules.length; i += 1) {
    const r = rules[i];
    if (!r.pattern) continue;
    if (compileRuleRegex(r.pattern).test(name)) {
      const safe = r.unless_input ?? {};
      const entries = Object.entries(safe);
      const allSafe = entries.length > 0 && entries.every(([k, rx]) => compileRuleRegex(rx).test(String(given[k] ?? '')));
      if (!allSafe) {
        return [i, r.why];
      }
    }
  }
  return null;
}

export function deploy(event: ToolEvent, data: GuardsData): Verdict {
  const tool = event.tool_name ?? '';
  const given = event.tool_input ?? {};
  const hit =
    tool === 'Bash'
      ? bashDeployHit(typeof given.command === 'string' ? given.command : '', data.deploy)
      : toolDeployHit(tool, given, data.tools);
  const kind = tool === 'Bash' ? 'deploy' : 'tools';
  return hit ? ['ask', hit[1], `${kind}:${hit[0]}`] : ['pass', '', null];
}

export function judge(mode: string, event: ToolEvent, data: GuardsData, root: string): Verdict {
  if (mode === 'generated') return generated(event, data, root);
  if (mode === 'staging') return staging(event);
  return deploy(event, data);
}

function sampleEvent(s: GuardSample): ToolEvent {
  if (s.path !== undefined) return { tool_name: 'Edit', tool_input: { file_path: `/repo/${s.path}` } };
  if (s.tool !== undefined) return { tool_name: s.tool, tool_input: s.input ?? {} };
  return { tool_name: 'Bash', tool_input: { command: s.command ?? '' } };
}

export function selfTest(): number {
  const data = JSON.parse(readFileSync(join(HERE, 'guards.json'), 'utf8')) as GuardsData;
  const cases: ['generated' | 'staging' | 'deploy', ToolEvent, string][] = [
    ...STAGING_SAMPLES.map(([cmd, want]): ['staging', ToolEvent, string] => [
      'staging',
      { tool_name: 'Bash', tool_input: { command: cmd } },
      want,
    ]),
    ...data.samples.map((s): ['generated' | 'staging' | 'deploy', ToolEvent, string] => [s.guard, sampleEvent(s), s.expect]),
  ];

  const wrong: string[] = [];
  const hit = new Set<string>();
  for (const [mode, event, want] of cases) {
    const [got, , ruleKey] = judge(mode, event, data, '/repo');
    if (ruleKey) hit.add(ruleKey);
    if (got !== want) {
      wrong.push(`${mode}: ${JSON.stringify(event.tool_input)} was ${got}, not ${want}`);
    }
  }

  for (const kind of ['generated', 'deploy', 'tools'] as const) {
    for (let i = 0; i < data[kind].length; i += 1) {
      const k = `${kind}:${i}`;
      if (!hit.has(k)) wrong.push(`${kind} rule ${i} has no sample that hits it`);
    }
  }
  for (let i = 0; i < STAGING.length; i += 1) {
    if (!hit.has(`staging:${i}`)) wrong.push(`staging rule ${STAGING[i][0]} has no sample that hits it`);
  }
  const scopedRx = compileRuleRegex('^(?i:foo)BAR$');
  if (!scopedRx.test('FOOBAR') || scopedRx.test('foobar')) {
    wrong.push('scoped (?i:...) modifier leaked case-insensitivity outside group');
  }

  for (const line of wrong) console.error(`::error::${line}`);
  console.log(`guards self-test: ${cases.length} samples, ${wrong.length === 0 ? 'PASS' : 'FAIL'}`);
  return wrong.length === 0 ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] ?? '';
  if (mode === '--self-test') {
    process.exit(selfTest());
  }
  if (!['generated', 'staging', 'deploy'].includes(mode)) {
    console.error('Usage: node guards.mts <generated|staging|deploy|--self-test>');
    process.exit(1);
  }
  try {
    const rawStdin = readFileSync(0, 'utf8') || '{}';
    const event = JSON.parse(rawStdin) as ToolEvent;
    const data = mode === 'staging' ? ({} as GuardsData) : (JSON.parse(readFileSync(join(HERE, 'guards.json'), 'utf8')) as GuardsData);
    const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
    const [verdict, why] = judge(mode, event, data, root);
    if (verdict === 'block') {
      console.error(`blocked by .claude/hooks/guards.mts ${mode}: ${why}`);
      process.exit(2);
    }
    if (verdict === 'ask') {
      console.log(
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: 'PreToolUse',
            permissionDecision: 'ask',
            permissionDecisionReason: `${why}: the owner says yes to each one`,
          },
        }),
      );
    }
    process.exit(0);
  } catch (err) {
    console.error(`guards.mts could not check: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
