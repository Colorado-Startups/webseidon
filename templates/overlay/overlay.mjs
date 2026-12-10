#!/usr/bin/env node
/**
 * overlay.mjs: public-fixture vs deploy-only private-data resolver for site builds.
 * Never falls back to fixtures on deploy; refuses symlinks and path escapes.
 */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MEDIA_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(webp|png|jpg)$/;
const OBJECT_REF = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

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

function assertInsideRoot(repoRoot, relPath) {
  const realRoot = realpathSync(repoRoot);
  const full = path.resolve(realRoot, relPath);
  if (full !== realRoot && !full.startsWith(`${realRoot}${path.sep}`)) {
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

function writeCleanMedia(mediaDest, mediaMap) {
  rmSync(mediaDest, { recursive: true, force: true });
  mkdirSync(mediaDest, { recursive: true });
  for (const [name, b64] of Object.entries(mediaMap ?? {})) {
    if (!MEDIA_NAME.test(name)) throw new Refused(`Invalid media filename: ${name}`);
    const raw = Buffer.from(String(b64), 'base64');
    if (!imageKind(raw)) throw new Refused(`Invalid image header for ${name}`);
    writeFileSync(path.join(mediaDest, name), raw);
  }
}

function defaultFetchR2(objectRef) {
  return execFileSync('npx', ['wrangler', 'r2', 'object', 'get', objectRef, '--remote', '--pipe'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function applyPayload(dataDest, mediaDest, payloadText) {
  let payload;
  try {
    payload = JSON.parse(payloadText);
  } catch (err) {
    throw new Refused(`Invalid JSON overlay payload: ${err.message}`);
  }
  if (!payload || typeof payload.data !== 'string' || !payload.data.trim()) {
    throw new Refused('Overlay payload missing non-empty "data" string');
  }
  mkdirSync(path.dirname(dataDest), { recursive: true });
  writeFileSync(dataDest, payload.data, 'utf8');
  writeCleanMedia(mediaDest, payload.media ?? {});
}

function copyFixtures(fixturesSrc, dataDest, mediaDest, dataFilename) {
  const srcData = path.join(fixturesSrc, dataFilename);
  if (!existsSync(srcData)) throw new Refused(`Missing fixture data file: ${srcData}`);
  mkdirSync(path.dirname(dataDest), { recursive: true });
  copyFileSync(srcData, dataDest);
  rmSync(mediaDest, { recursive: true, force: true });
  mkdirSync(mediaDest, { recursive: true });
  const srcMediaDir = path.join(fixturesSrc, 'media');
  if (existsSync(srcMediaDir)) {
    for (const name of readdirSync(srcMediaDir)) {
      if (!MEDIA_NAME.test(name)) continue;
      copyFileSync(path.join(srcMediaDir, name), path.join(mediaDest, name));
    }
  }
}

/** Resolve either private R2 data or synthetic fixtures into target build paths. */
export function resolveOverlay({ root = process.cwd(), env = process.env, fetchObject = defaultFetchR2 } = {}) {
  const dataRel = env.SITE_OVERLAY_DATA_PATH || 'data/private/records.yaml';
  const mediaRel = env.SITE_OVERLAY_MEDIA_DIR || 'site/src/assets/private';
  const fixturesRel = env.SITE_OVERLAY_FIXTURES_DIR || 'data/fixtures/private';
  const markerRel = env.SITE_OVERLAY_MARKER || '04_tools/.private-overlay-required';
  const sourceMarkerRel = env.SITE_OVERLAY_SOURCE_MARKER || 'data/private/.overlay-source';
  const objectRef = env.SITE_OVERLAY_R2 || 'site-private/overlay.json';
  const archiveRepo = env.SITE_OVERLAY_ARCHIVE_REPO || '';

  const markerFull = assertInsideRoot(root, markerRel);
  const dataDest = assertInsideRoot(root, dataRel);
  const mediaDest = assertInsideRoot(root, mediaRel);
  const fixturesSrc = assertInsideRoot(root, fixturesRel);
  const sourceMarkerDest = assertInsideRoot(root, sourceMarkerRel);

  const hasArchiveMarker = existsSync(markerFull);
  if (hasArchiveMarker && env.GITHUB_ACTIONS === 'true' && archiveRepo && env.GITHUB_REPOSITORY !== archiveRepo) {
    throw new Refused(`Archive marker rejected outside ${archiveRepo}`);
  }

  if (hasArchiveMarker && existsSync(dataDest) && !existsSync(sourceMarkerDest)) {
    return { source: 'committed', dataPath: dataRel };
  }

  if (isDeploy(env)) {
    if (!OBJECT_REF.test(objectRef)) throw new Refused(`Invalid R2 object ref: ${objectRef}`);
    mkdirSync(path.dirname(sourceMarkerDest), { recursive: true });
    writeFileSync(sourceMarkerDest, 'r2\n', 'utf8');
    const raw = fetchObject(objectRef);
    applyPayload(dataDest, mediaDest, raw);
    return { source: 'r2', dataPath: dataRel };
  }

  if (existsSync(dataDest) && !existsSync(sourceMarkerDest)) {
    return { source: 'committed', dataPath: dataRel };
  }

  const useFixtures = env.SITE_OVERLAY_FIXTURES === '1' || env.GITHUB_ACTIONS === 'true';
  if (useFixtures) {
    mkdirSync(path.dirname(sourceMarkerDest), { recursive: true });
    writeFileSync(sourceMarkerDest, 'fixtures\n', 'utf8');
    copyFixtures(fixturesSrc, dataDest, mediaDest, path.basename(dataRel));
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
