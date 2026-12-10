// The privacy gate: Webseidon's public pages hold no reading from a
// maintainer's machine, no home path, no email, and no private term.
//
//   node tests/privacy.mjs <run.json> [targets folder ...] [--dist <folder> ...]
//
// Exit 0 clean, 1 findings, 2 usage error.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const BINARY_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.ico', '.mp4', '.webm', '.glb', '.woff', '.woff2']);

/** Return true when a dist file should be scanned as UTF-8 text rather than skipped as binary media. */
export function isTextAsset(filePath) {
  return !BINARY_EXT.has(extname(filePath).toLowerCase());
}

const HOME_PATHS = [/\/Users\/[A-Za-z0-9._-]+/g, /\/home\/(?!runner\b)[A-Za-z0-9._-]+/g, /[A-Za-z]:(?:\\)+Users(?:\\)+[A-Za-z0-9._-]+/g, /-Users-(?!<user>)[A-Za-z0-9_]+/g];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const EMAIL_OK = (e) => /^git@/.test(e) || /^noreply@/i.test(e) || /@users\.noreply\.github\.com$/i.test(e);

// Collects every metric id marked needs: "local-files" across target JSON folders.
export function localOnlyIds(dirs) {
  const ids = new Set();
  for (const dir of dirs) {
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      for (const def of JSON.parse(readFileSync(join(dir, file), 'utf8'))) if (def.needs === 'local-files') ids.add(def.id);
    }
  }
  return ids;
}

// Lists every file under a directory depth-first.
export function filesUnder(dir) {
  return readdirSync(dir).sort().flatMap((f) => (statSync(join(dir, f)).isDirectory() ? filesUnder(join(dir, f)) : [join(dir, f)]));
}

// Compiles PRIVACY_TERMS into a case-insensitive RegExp, or null when empty.
export function termsPattern(value) {
  const text = String(value ?? '').trim();
  return text ? new RegExp(text.replace(/^\(\?i\)/, ''), 'i') : null;
}

// Checks whether GitHub withholds secrets from this event (fork or Dependabot PR).
export function noSecretsByDesign(env = process.env) {
  if (env.GITHUB_EVENT_NAME !== 'pull_request') return false;
  if (env.GITHUB_ACTOR === 'dependabot[bot]') return true;
  try {
    const head = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).pull_request.head.repo.full_name;
    return head !== env.GITHUB_REPOSITORY;
  } catch {
    return false;
  }
}

// Returns redacted category findings for home paths, emails, account names, or private terms.
export function textProblems(text, names = [], terms = null) {
  const found = [];
  const homeCount = HOME_PATHS.reduce((n, re) => n + new Set(text.match(re) ?? []).size, 0);
  if (homeCount) found.push(`home path (${homeCount} match)`);
  const emailCount = new Set((text.match(EMAIL) ?? []).filter((e) => !EMAIL_OK(e))).size;
  if (emailCount) found.push(`email (${emailCount} match)`);
  const nameCount = names.map((n) => n.trim()).filter(Boolean).filter((name) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)).length;
  if (nameCount) found.push(`account name (${nameCount} match)`);
  if (terms?.test(text)) found.push('private term');
  return found;
}

// Returns key paths for private-term hits across top-level keys and metrics.
function privateTermLocations(run, terms) {
  const inMetrics = Object.entries(run?.metrics ?? {})
    .filter(([, m]) => terms.test(JSON.stringify(m)))
    .map(([id, m]) => `metric ${terms.test(id) ? '(id)' : id} (${termPaths(m, terms).slice(0, 4).join(', ')})`);
  const inRoot = Object.entries(run ?? {})
    .filter(([k, v]) => k !== 'metrics' && terms.test(JSON.stringify(v)))
    .map(([k]) => `key ${terms.test(k) ? '(key)' : k}`);
  return [...inMetrics, ...inRoot];
}

// Evaluates a collected metrics JSON object for CI mode and privacy hygiene.
export function privacyProblems(run, { localIds = new Set(), names = [], terms = null } = {}) {
  const found = [];
  if (run?.mode !== 'ci') found.push(`run mode is ${JSON.stringify(run?.mode)}, not "ci"`);
  for (const [id, m] of Object.entries(run?.metrics ?? {})) {
    if (localIds.has(id) && (m?.value != null || m?.detail?.length)) found.push(`${id} needs local files but carries a value`);
  }
  const text = textProblems(JSON.stringify(run), names, terms);
  if (text.includes('private term')) {
    const where = privateTermLocations(run, terms);
    if (where.length) found.push(`private term in ${where.slice(0, 8).join(', ')}`);
  }
  return [...found, ...text];
}

// Returns key paths inside JSON matching the private term pattern without printing matches.
export function termPaths(value, terms, path = '') {
  if (typeof value === 'string') return terms.test(value) ? [`${path || '(value)'} at ${value.search(terms)} of ${value.length}`] : [];
  if (value === null || typeof value !== 'object') return [];
  const entries = Array.isArray(value) ? value.map((v, i) => [i, v]) : Object.entries(value);
  return entries.flatMap(([k, v]) => {
    const seg = Array.isArray(value) ? `${path}[${k}]` : `${path ? path + '.' : ''}${terms.test(k) ? '(key)' : k}`;
    return termPaths(v, terms, seg);
  });
}

// Finds the nearest preceding element id in HTML where a private term occurred.
export function termWhere(html, terms) {
  const at = terms ? html.search(terms) : -1;
  if (at < 0) return null;
  const ids = [...html.slice(0, at).matchAll(/\sid="([^"]+)"/g)];
  return ids.length ? `near #${ids[ids.length - 1][1]}` : 'before any element id';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const allowIdx = args.indexOf('--allow-empty-terms');
  const allowEmptyTerms = allowIdx !== -1;
  if (allowEmptyTerms) args.splice(allowIdx, 1);
  const dists = [];
  for (let i = args.indexOf('--dist'); i !== -1; i = args.indexOf('--dist')) dists.push(args.splice(i, 2)[1]);
  const [file, ...dirs] = args;
  if (!file || dists.includes(undefined)) {
    console.error('usage: node tests/privacy.mjs <run.json> [targets folder ...] [--dist <folder> ...] [--allow-empty-terms]');
    process.exit(2);
  }
  const names = (process.env.PRIVACY_NAMES ?? '').split(',');
  let run, localIds, pages, terms;
  try {
    terms = termsPattern(process.env.PRIVACY_TERMS);
  } catch {
    console.error('privacy: PRIVACY_TERMS is not a valid regex');
    process.exit(2);
  }
  try {
    run = JSON.parse(readFileSync(file, 'utf8'));
    localIds = localOnlyIds(dirs);
    pages = dists.flatMap(filesUnder);
  } catch (err) {
    console.error(`privacy: ${err.message}`);
    process.exit(2);
  }
  if (!terms) {
    if (!noSecretsByDesign() && !allowEmptyTerms) {
      console.error('::error::privacy: PRIVACY_TERMS is empty; set the org secret PRIVATE_TERMS for this repo');
      process.exit(2);
    }
    const msg = noSecretsByDesign()
      ? 'privacy: PRIVACY_TERMS is not available to this pull request; the push to main runs the check'
      : 'privacy: PRIVACY_TERMS not configured; enforcing built-in home-path, email, account-name, and local-metric checks';
    console.log(`::notice::${msg}`);
  }
  const found = privacyProblems(run, { localIds, names, terms });
  for (const page of pages) {
    if (!isTextAsset(page)) continue;
    const html = readFileSync(page, 'utf8');
    for (const f of textProblems(html, names, terms)) found.push(`${page}: ${f}${f === 'private term' ? ` (${termWhere(html, terms)})` : ''}`);
  }
  for (const f of found) console.error(`::error::privacy: ${f}`);
  console.log(`privacy: ${Object.keys(run.metrics ?? {}).length} metrics, ${localIds.size} local-only ids, ${pages.length} dist files, ${found.length} findings`);
  process.exit(found.length ? 1 : 0);
}
