#!/usr/bin/env node
/**
 * export_public.ts: copy a private site repo's allow-listed files into a fresh public repo, or copy nothing.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

interface ExportRule {
  id: string;
  pattern: string;
  why: string;
}

interface ExportRules {
  allow_email_domains: string[];
  binary_ok: string[];
  refuse: ExportRule[];
}

interface AllowConfig {
  paths: string[];
}

export function globRe(glob: string): RegExp {
  const escaped = glob.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pat = escaped.replace(/\\\*\\\*/g, '\0').replace(/\\\*/g, '[^/]*').replace(/\\\?/g, '[^/]');
  return new RegExp(`^${pat.replace(/\0/g, '.*')}$`);
}

function tracked(repo: string): readonly [string, string][] {
  const out = execFileSync('git', ['-C', repo, 'ls-files', '-s', '-z'], { encoding: 'utf8' });
  const result: [string, string][] = [];
  for (const entry of out.split('\0')) {
    if (!entry) continue;
    const sp = entry.indexOf(' ');
    const tab = entry.indexOf('\t');
    if (sp !== -1 && tab !== -1) {
      result.push([entry.slice(0, sp), entry.slice(tab + 1)]);
    }
  }
  return result;
}

export function isInsideRoot(rootReal: string, targetReal: string, pathApi: Pick<typeof import('node:path'), 'relative' | 'isAbsolute' | 'sep'> = { relative, isAbsolute, sep }): boolean {
  const rel = pathApi.relative(rootReal, targetReal);
  return rel !== '..' && !rel.startsWith(`..${pathApi.sep}`) && !pathApi.isAbsolute(rel);
}

function entryKind(src: string, mode: string, relPath: string): string | null {
  if (mode === '160000') return 'a gitlink (submodule)';
  const full = join(src, relPath);
  const st = lstatSync(full);
  if (mode === '120000' || st.isSymbolicLink()) return 'a symlink';
  const realSrc = realpathSync(src);
  const realFull = realpathSync(full);
  if (!st.isFile() || !isInsideRoot(realSrc, realFull)) {
    return 'not a regular file inside the repo';
  }
  return null;
}

export function hasExif(suffix: string, data: Buffer): boolean {
  if (suffix === '.webp' && data.length >= 12 && data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP') {
    let pos = 12;
    while (pos + 8 <= data.length) {
      const fourcc = data.subarray(pos, pos + 4).toString('ascii');
      const size = data.readUInt32LE(pos + 4);
      if (fourcc === 'EXIF') return true;
      pos += 8 + size + (size & 1);
    }
  } else if ((suffix === '.jpg' || suffix === '.jpeg') && data.length >= 2 && data[0] === 0xff && data[1] === 0xd8) {
    let pos = 2;
    while (pos + 4 <= data.length && data[pos] === 0xff) {
      const marker = data[pos + 1];
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        pos += 2;
        continue;
      }
      const segLen = data.readUInt16BE(pos + 2);
      if (marker === 0xe1 && data.subarray(pos + 4, pos + 10).toString('latin1') === 'Exif\x00\x00') {
        return true;
      }
      if (segLen < 2 || marker === 0xda) break;
      pos += 2 + segLen;
    }
  } else if (suffix === '.png' && data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    let pos = 8;
    while (pos + 12 <= data.length) {
      const size = data.readUInt32BE(pos);
      const ctype = data.subarray(pos + 4, pos + 8).toString('ascii');
      if (ctype === 'eXIf') return true;
      pos += 12 + size;
    }
  }
  return false;
}

function isValidUtf8(buf: Buffer): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buf);
    return true;
  } catch {
    return false;
  }
}

export function scanFileFindings(relPath: string, data: Buffer, rules: ExportRules): string[] {
  const suffix = extname(relPath).toLowerCase();
  if (hasExif(suffix, data)) {
    return [`${relPath}: image-exif (unstripped EXIF metadata)`];
  }
  if (!isValidUtf8(data)) {
    return rules.binary_ok.includes(suffix) ? [] : [`${relPath}: binary, not scanned`];
  }
  const text = data.toString('utf8');
  const lines = text.split(/\r?\n/);
  const allowDomains = new Set(rules.allow_email_domains.map((d) => d.toLowerCase()));
  const found: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const r of rules.refuse) {
      const rx = new RegExp(r.pattern, 'g');
      for (const m of line.matchAll(rx)) {
        if (r.id === 'email' && m[1] && allowDomains.has(m[1].toLowerCase())) {
          continue;
        }
        found.push(`${relPath}:${i + 1}: ${r.id} (${r.why})`);
        break;
      }
    }
  }
  return found;
}

function redactPath(relPath: string, rules: ExportRules): readonly [string, string[]] {
  let masked = relPath;
  const found: string[] = [];
  const allowDomains = new Set(rules.allow_email_domains.map((d) => d.toLowerCase()));
  for (const r of rules.refuse) {
    const rx = new RegExp(r.pattern, 'g');
    const hits = [...relPath.matchAll(rx)].filter((m) => !(r.id === 'email' && m[1] && allowDomains.has(m[1].toLowerCase())));
    if (hits.length > 0) {
      masked = masked.replace(new RegExp(r.pattern, 'g'), `<${r.id}>`);
      found.push(`${masked}: ${r.id} in its path (${r.why})`);
    }
  }
  return [masked, found];
}

export function exportPublicRepo(
  src: string,
  dst: string,
  allow: AllowConfig,
  rules: ExportRules,
  dryRun = false,
): readonly [number, string[]] {
  if (existsSync(dst) && readdirSync(dst).length > 0) {
    return [2, [`${dst} is not empty: export into a new folder`]];
  }
  const globs = allow.paths.map((g) => globRe(g));
  const entries = tracked(src).filter(([, p]) => globs.some((g) => g.test(p)));
  const chosen = entries.map(([, p]) => p);
  const blobs = new Map<string, Buffer>();
  const bad: string[] = [];

  for (const [mode, p] of entries) {
    const [masked, pBad] = redactPath(p, rules);
    bad.push(...pBad);
    const why = entryKind(src, mode, p);
    if (why) {
      bad.push(`${masked}: ${why}, never copied`);
      continue;
    }
    const buf = readFileSync(join(src, p));
    blobs.set(p, buf);
    bad.push(...scanFileFindings(masked, buf, rules));
  }

  if (bad.length > 0) {
    return [1, [...bad, `export_public: refused, ${bad.length} findings in ${chosen.length} files; nothing was written`]];
  }
  if (dryRun) {
    return [0, [...chosen, `export_public: ${chosen.length} files would be copied`]];
  }
  for (const p of chosen) {
    const target = join(dst, p);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, blobs.get(p)!);
  }
  execFileSync('git', ['init', '-q', dst]);
  return [0, [`export_public: ${chosen.length} files copied to ${dst}, with git init and nothing committed`]];
}

function listFiles(dir: string, root = dir, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) listFiles(full, root, out);
    else if (entry.isFile()) out.push(relative(root, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

export function selfTest(): number {
  const rules = JSON.parse(readFileSync(join(HERE, 'export_rules.json'), 'utf8')) as ExportRules;
  const key = 'AK' + 'IA' + 'Q'.repeat(16);
  const mail = `me${'@'}realsite.io`;
  const tmp = mkdtempSync(join(tmpdir(), 'webseidon-export-'));
  try {
    const site = join(tmp, 'site');
    const out = join(tmp, 'out');
    writeFileSync(join(tmp, 'outside.txt'), 'private, outside the repo\n', 'utf8');
    const texts: Record<string, string> = {
      'src/index.html': '<p>Write to hello@example.com</p>\n',
      'src/config.js': `export const key = "${key}";\n`,
      'src/contact.md': `Mail ${mail}\n`,
      'src/notes.md': 'Built in ' + '/Us' + 'ers/someone/site\n',
      [`src/team/${mail}.md`]: 'A clean page whose name holds an address\n',
      'docs/private.md': `Not on the allow list ${mail}\n`,
    };
    const logo = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n\xff', 'latin1'), Buffer.from(mail, 'utf8')]);
    const exifHeader = Buffer.from('Exif\x00\x00', 'latin1');
    const exifChunk = Buffer.concat([Buffer.from('EXIF', 'ascii'), Buffer.from([6, 0, 0, 0]), exifHeader]);
    const vp8Chunk = Buffer.concat([Buffer.from('VP8 ', 'ascii'), Buffer.from([4, 0, 0, 0]), Buffer.from([0xff, 0, 0, 0])]);
    const riffSize = Buffer.alloc(4);
    riffSize.writeUInt32LE(4 + vp8Chunk.length + exifChunk.length, 0);
    const badWebp = Buffer.concat([Buffer.from('RIFF', 'ascii'), riffSize, Buffer.from('WEBP', 'ascii'), vp8Chunk, exifChunk]);
    const blobs: Record<string, Buffer> = {
      'public/logo.png': logo,
      'public/brochure.pdf': Buffer.from('%PDF-1.7\n\xff\xfe', 'latin1'),
      'public/exif.webp': badWebp,
      [`src/team/${mail}.pdf`]: Buffer.from('%PDF-1.7\n\xff\xfe', 'latin1'),
    };
    for (const [p, text] of Object.entries(texts)) {
      mkdirSync(dirname(join(site, p)), { recursive: true });
      writeFileSync(join(site, p), text, 'utf8');
    }
    for (const [p, buf] of Object.entries(blobs)) {
      mkdirSync(dirname(join(site, p)), { recursive: true });
      writeFileSync(join(site, p), buf);
    }
    symlinkSync(join('..', '..', 'outside.txt'), join(site, 'src/link.md'));
    const gitCfg = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false'];
    execFileSync('git', ['init', '-q', site]);
    execFileSync('git', [...gitCfg, '-C', site, 'add', ...Object.keys(texts), ...Object.keys(blobs), 'src/link.md']);
    execFileSync('git', [...gitCfg, '-C', site, 'commit', '-q', '-m', 'seed']);
    writeFileSync(join(site, 'local.env'), 'TOKEN=untracked\n', 'utf8');

    const allow: AllowConfig = { paths: ['src/**', 'public/**'] };
    const [code1, lines1] = exportPublicRepo(site, out, allow, rules);
    const want = [
      'src/config.js:1: aws-key',
      'src/contact.md:1: email',
      'src/notes.md:1: home-path',
      'src/link.md: a symlink',
      'src/team/<email>: email in its path',
      'public/brochure.pdf: binary',
      'public/exif.webp: image-exif',
    ];
    const refused =
      code1 === 1 &&
      !existsSync(out) &&
      want.every((prefix) => lines1.some((l) => l.startsWith(prefix))) &&
      lines1.every((l) => !l.includes(key) && !l.includes(mail));

    for (const p of ['src/config.js', 'src/contact.md', 'src/notes.md', 'src/link.md', `src/team/${mail}.md`, `src/team/${mail}.pdf`, 'public/brochure.pdf', 'public/exif.webp']) {
      execFileSync('git', [...gitCfg, '-C', site, 'rm', '-q', p]);
    }
    execFileSync('git', [...gitCfg, '-C', site, 'commit', '-q', '-m', 'clean']);

    const [code2] = exportPublicRepo(site, out, allow, rules);
    const copied = listFiles(out);
    const clean =
      code2 === 0 &&
      copied.length === 2 &&
      copied[0] === 'public/logo.png' &&
      copied[1] === 'src/index.html' &&
      existsSync(join(out, '.git')) &&
      readFileSync(join(out, 'public/logo.png')).equals(logo);
    const [againCode] = exportPublicRepo(site, out, allow, rules);
    const winOk =
      isInsideRoot('C:\\repo', 'C:\\repo\\src\\index.html', win32) &&
      !isInsideRoot('C:\\repo', 'C:\\outside\\secret.txt', win32) &&
      !isInsideRoot('C:\\repo', 'D:\\repo\\src\\index.html', win32);
    const ok = refused && clean && againCode === 2 && winOk;
    console.log(`export_public self-test: refused ${refused}, clean copy ${clean}, not-empty refused ${againCode === 2}, win paths ${winOk}: ${ok ? 'PASS' : 'FAIL'}`);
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
  let src = '';
  let dst = '';
  let allowPath = '';
  let dryRun = false;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--from') src = args[++i] ?? '';
    else if (args[i] === '--to') dst = args[++i] ?? '';
    else if (args[i] === '--allow') allowPath = args[++i] ?? '';
    else if (args[i] === '--dry-run') dryRun = true;
    else {
      console.error(`Unknown argument: ${args[i]}`);
      process.exit(2);
    }
  }
  if (!src || !dst) {
    console.error('Usage: node export_public.ts --from SITE --to NEW [--allow FILE] [--dry-run] | --self-test');
    process.exit(2);
  }
  try {
    const rules = JSON.parse(readFileSync(join(HERE, 'export_rules.json'), 'utf8')) as ExportRules;
    const allow = JSON.parse(readFileSync(allowPath ? resolve(allowPath) : join(resolve(src), 'export.json'), 'utf8')) as AllowConfig;
    const [code, lines] = exportPublicRepo(resolve(src), resolve(dst), allow, rules, dryRun);
    for (const line of lines) {
      if (code !== 0 && !line.startsWith('export_public:')) console.error(`::error::${line}`);
      else console.log(line);
    }
    process.exit(code);
  } catch (err) {
    console.error(`::error::export_public could not run: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}
