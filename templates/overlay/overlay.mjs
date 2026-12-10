#!/usr/bin/env node
/**
 * overlay.mjs: public-fixture vs deploy-only private-data resolver for site builds.
 * Validates all destinations and payloads before modifying live build paths; refuses symlinks and path escapes.
 */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MEDIA_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(webp|png|jpg)$/;
const OBJECT_REF = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const MAX_R2_OVERLAY_BYTES = 16 * 1024 * 1024;

export class Refused extends Error {}

/** Return true when running inside a deploy pipeline that requires live private data. */
export function isDeploy(env = process.env) {
  const isOn = (val) => val !== undefined && val !== '' && !/^(0|false|no)$/i.test(String(val));
  return isOn(env.WORKERS_CI) || isOn(env.CF_PAGES) || isOn(env.SITE_OVERLAY_REQUIRE);
}

/** Identify WebP, PNG, or JPEG bytes from magic header, returning null otherwise. */
export function imageKind(bytes) {
  const buf = Buffer.from(bytes);
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  return null;
}

function isSameOrAncestor(parent, child) {
  return child === parent || child.startsWith(`${parent}${path.sep}`);
}

function assertInsideRoot(repoRoot, relPath) {
  const realRoot = realpathSync(repoRoot);
  const full = path.resolve(realRoot, relPath);
  if (!isSameOrAncestor(realRoot, full)) {
    throw new Refused(`Path escapes repository root: ${relPath}`);
  }
  const parts = path.relative(realRoot, full).split(path.sep).filter(Boolean);
  let cursor = realRoot;
  for (const part of parts) {
    cursor = path.join(cursor, part);
    if (!existsSync(cursor)) break;
    const st = lstatSync(cursor);
    if (st.isSymbolicLink()) throw new Refused(`Refusing symlink at ${relPath}`);
  }
  return full;
}

function assertDedicatedMediaDir(realRoot, mediaDest, protectedPaths) {
  if (mediaDest === realRoot) {
    throw new Refused('Media directory cannot be the repository root');
  }
  for (const [label, target] of protectedPaths) {
    if (isSameOrAncestor(mediaDest, target) || isSameOrAncestor(target, mediaDest)) {
      throw new Refused(`Media directory must be dedicated and cannot overlap ${label}`);
    }
  }
}

export function defaultFetchR2(objectRef, { maxBytes = MAX_R2_OVERLAY_BYTES, runWrangler } = {}) {
  const workDir = mkdtempSync(path.join(tmpdir(), 'overlay-r2-'));
  const outFile = path.join(workDir, 'overlay.json');
  try {
    if (runWrangler) {
      runWrangler(objectRef, outFile);
    } else {
      execFileSync('npx', ['wrangler', 'r2', 'object', 'get', objectRef, '--remote', '--file', outFile], {
        stdio: ['ignore', 'ignore', 'pipe'],
      });
    }
    if (!existsSync(outFile)) throw new Refused(`R2 download produced no file for ${objectRef}`);
    const size = statSync(outFile).size;
    if (size > maxBytes) {
      throw new Refused(`Overlay payload exceeds ${maxBytes} byte limit (${size} bytes)`);
    }
    return readFileSync(outFile, 'utf8');
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function validateMediaEntries(entries) {
  const staged = [];
  for (const [name, rawBytes] of entries) {
    if (!MEDIA_NAME.test(name)) throw new Refused(`Invalid media filename: ${name}`);
    const raw = Buffer.isBuffer(rawBytes) ? rawBytes : Buffer.from(String(rawBytes), 'base64');
    if (!imageKind(raw)) throw new Refused(`Invalid image header for ${name}`);
    staged.push([name, raw]);
  }
  return staged;
}

function commitValidatedOverlay({ dataText, mediaEntries, dataDest, mediaDest, sourceMarkerDest, sourceName }) {
  const mediaParent = path.dirname(mediaDest);
  mkdirSync(mediaParent, { recursive: true });
  const stageDir = mkdtempSync(path.join(mediaParent, '.overlay-stage-'));
  const backupDir = `${mediaDest}.overlay-backup-${process.pid}`;
  const hadData = existsSync(dataDest);
  const prevData = hadData ? readFileSync(dataDest) : null;
  const hadMarker = existsSync(sourceMarkerDest);
  const prevMarker = hadMarker ? readFileSync(sourceMarkerDest) : null;
  let swappedMedia = false;
  let wroteData = false;
  let wroteMarker = false;
  try {
    for (const [name, raw] of mediaEntries) {
      writeFileSync(path.join(stageDir, name), raw);
    }
    rmSync(backupDir, { recursive: true, force: true });
    if (existsSync(mediaDest)) {
      renameSync(mediaDest, backupDir);
    }
    renameSync(stageDir, mediaDest);
    swappedMedia = true;

    mkdirSync(path.dirname(dataDest), { recursive: true });
    writeFileSync(dataDest, dataText, 'utf8');
    wroteData = true;
    mkdirSync(path.dirname(sourceMarkerDest), { recursive: true });
    writeFileSync(sourceMarkerDest, `${sourceName}\n`, 'utf8');
    wroteMarker = true;
    rmSync(backupDir, { recursive: true, force: true });
  } catch (err) {
    if (wroteMarker) {
      if (hadMarker) writeFileSync(sourceMarkerDest, prevMarker);
      else rmSync(sourceMarkerDest, { force: true });
    }
    if (wroteData) {
      if (hadData) writeFileSync(dataDest, prevData);
      else rmSync(dataDest, { force: true });
    }
    if (swappedMedia) {
      rmSync(mediaDest, { recursive: true, force: true });
      if (existsSync(backupDir)) renameSync(backupDir, mediaDest);
    }
    throw err;
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}

function parsePayload(payloadText) {
  let payload;
  try {
    payload = JSON.parse(payloadText);
  } catch (err) {
    throw new Refused(`Invalid JSON overlay payload: ${err.message}`);
  }
  if (!payload || typeof payload.data !== 'string' || !payload.data.trim()) {
    throw new Refused('Overlay payload missing non-empty "data" string');
  }
  const mediaEntries = validateMediaEntries(Object.entries(payload.media ?? {}));
  return { dataText: payload.data, mediaEntries };
}

function readValidatedFixtures(fixturesSrc, dataFilename) {
  const srcData = path.join(fixturesSrc, dataFilename);
  if (!existsSync(srcData)) throw new Refused(`Missing fixture data file: ${srcData}`);
  const dataText = readFileSync(srcData, 'utf8');
  const rawEntries = [];
  const srcMediaDir = path.join(fixturesSrc, 'media');
  if (existsSync(srcMediaDir)) {
    for (const name of readdirSync(srcMediaDir)) {
      if (!MEDIA_NAME.test(name)) continue;
      rawEntries.push([name, readFileSync(path.join(srcMediaDir, name))]);
    }
  }
  return { dataText, mediaEntries: validateMediaEntries(rawEntries) };
}

/** Resolve either private R2 data or synthetic fixtures into target build paths. */
export function resolveOverlay({ root = process.cwd(), env = process.env, fetchObject = defaultFetchR2 } = {}) {
  const realRoot = realpathSync(root);
  const dataRel = env.SITE_OVERLAY_DATA_PATH || 'data/private/records.yaml';
  const mediaRel = env.SITE_OVERLAY_MEDIA_DIR || 'site/src/assets/private';
  const fixturesRel = env.SITE_OVERLAY_FIXTURES_DIR || 'data/fixtures/private';
  const markerRel = env.SITE_OVERLAY_MARKER || '04_tools/.private-overlay-required';
  const sourceMarkerRel = env.SITE_OVERLAY_SOURCE_MARKER || 'data/private/.overlay-source';
  const objectRef = env.SITE_OVERLAY_R2 || 'site-private/overlay.json';
  const archiveRepo = env.SITE_OVERLAY_ARCHIVE_REPO || '';

  const markerFull = assertInsideRoot(realRoot, markerRel);
  const dataDest = assertInsideRoot(realRoot, dataRel);
  const mediaDest = assertInsideRoot(realRoot, mediaRel);
  const fixturesSrc = assertInsideRoot(realRoot, fixturesRel);
  const sourceMarkerDest = assertInsideRoot(realRoot, sourceMarkerRel);

  assertDedicatedMediaDir(realRoot, mediaDest, [
    ['records file', dataDest],
    ['source marker', sourceMarkerDest],
    ['archive marker', markerFull],
    ['fixtures dir', fixturesSrc],
  ]);

  const hasArchiveMarker = existsSync(markerFull);
  if (hasArchiveMarker && env.GITHUB_ACTIONS === 'true' && archiveRepo && env.GITHUB_REPOSITORY !== archiveRepo) {
    throw new Refused(`Archive marker rejected outside ${archiveRepo}`);
  }

  if (hasArchiveMarker && existsSync(dataDest) && !existsSync(sourceMarkerDest)) {
    return { source: 'committed', dataPath: dataRel };
  }

  if (isDeploy(env)) {
    if (!OBJECT_REF.test(objectRef)) throw new Refused(`Invalid R2 object ref: ${objectRef}`);
    const raw = fetchObject(objectRef);
    const { dataText, mediaEntries } = parsePayload(raw);
    commitValidatedOverlay({ dataText, mediaEntries, dataDest, mediaDest, sourceMarkerDest, sourceName: 'r2' });
    return { source: 'r2', dataPath: dataRel };
  }

  if (existsSync(dataDest) && !existsSync(sourceMarkerDest)) {
    return { source: 'committed', dataPath: dataRel };
  }

  const useFixtures = env.SITE_OVERLAY_FIXTURES === '1' || env.GITHUB_ACTIONS === 'true';
  if (useFixtures) {
    const { dataText, mediaEntries } = readValidatedFixtures(fixturesSrc, path.basename(dataRel));
    commitValidatedOverlay({ dataText, mediaEntries, dataDest, mediaDest, sourceMarkerDest, sourceName: 'fixtures' });
    return { source: 'fixtures', dataPath: dataRel };
  }

  throw new Refused('No private overlay configured; set SITE_OVERLAY_FIXTURES=1 for dev');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const out = resolveOverlay();
    console.log(`overlay: ${out.source} (${out.dataPath})`);
  } catch (err) {
    console.error(`overlay error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
