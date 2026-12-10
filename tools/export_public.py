#!/usr/bin/env python3
"""export_public.py: copy a private site repo's allow-listed files into a fresh public repo, or copy nothing.

The open map's Check step: the pre-publish check before code goes public. Only files git tracks are read, so an
untracked local settings file never leaves. Of those, only paths that match a glob in the allow list are copied. A
tracked symlink or gitlink, or a path whose real location leaves the repo, refuses the export. Every text file to copy,
and every path, is scanned against tools/export_rules.json: an email address (example domains aside), a path inside a
home folder, or a key-shaped string refuses the whole export. A binary file is copied unscanned only when its extension
is in binary_ok. A finding prints the file, the line and the rule's id, never the text it matched; a path is printed
with its match masked.

    export_public.py --from SITE --to NEW [--allow FILE] [--dry-run]
        FILE (default SITE/export.json) is {"paths": ["src/**", "public/**", "package.json"]}. NEW must not exist or
        be empty; it is created, filled and given git init, with nothing committed. --dry-run lists, writes nothing
    export_public.py --self-test
        a seeded repo with a key, an email, a home path, a symlink, an email in a file's name and an unknown binary is
        refused whole; the same repo clean copies only its allow-listed, tracked files, a binary_ok picture unscanned;
        a NEW that is not empty is a usage error

Exit 0 copied (or listed), 1 refused with nothing written, 2 a usage error or a repo or file that cannot be read.
"""
import argparse
import json
import os
import re
import stat
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent


def glob_re(glob):
    """Compile a repo-relative glob pattern to a regex."""
    out = re.escape(glob).replace(r"\*\*", "\0").replace(r"\*", "[^/]*").replace(r"\?", "[^/]")
    return re.compile(out.replace("\0", ".*"))


def tracked(repo):
    """Each tracked path with its git mode: 120000 is a symlink, 160000 a gitlink (a submodule)."""
    out = subprocess.run(["git", "-C", str(repo), "ls-files", "-s", "-z"], capture_output=True, check=True).stdout
    return [(e.split(" ", 1)[0], e.split("\t", 1)[1]) for e in out.decode("utf-8").split("\0") if e]


def path_findings(path, rules):
    """The rules a file's own path breaks, each printed with its match masked."""
    found = []
    for r in rules["refuse"]:
        hits = [m for m in re.finditer(r["pattern"], path)
                if not (r["id"] == "email" and m.group(1).lower() in rules["allow_email_domains"])]
        if hits:
            masked = re.sub(r["pattern"], "<" + r["id"] + ">", path)
            found.append(f"{masked}: {r['id']} in its path ({r['why']})")
    return found


def kind(src, mode, path):
    """Why a tracked entry is never copied, or None for a regular file inside the repo. lstat: a link is not followed."""
    if mode == "160000":
        return "a gitlink (submodule)"
    full = src / path
    if mode == "120000" or stat.S_ISLNK(os.lstat(full).st_mode):
        return "a symlink"
    if not stat.S_ISREG(os.lstat(full).st_mode) or not full.resolve().is_relative_to(src.resolve()):
        return "not a regular file inside the repo"
    return None


def has_exif(suffix, data):
    """Return True when WebP, JPEG, or PNG bytes contain an unstripped EXIF chunk."""
    if suffix == ".webp" and len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        pos = 12
        while pos + 8 <= len(data):
            fourcc = data[pos:pos + 4]
            size = struct.unpack_from("<I", data, pos + 4)[0]
            if fourcc == b"EXIF":
                return True
            pos += 8 + size + (size & 1)
    elif suffix in (".jpg", ".jpeg") and data.startswith(b"\xff\xd8"):
        pos = 2
        while pos + 4 <= len(data) and data[pos] == 0xFF:
            marker = data[pos + 1]
            if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
                pos += 2
                continue
            seg_len = struct.unpack_from(">H", data, pos + 2)[0]
            if marker == 0xE1 and data[pos + 4:pos + 10] == b"Exif\x00\x00":
                return True
            if seg_len < 2 or marker == 0xDA:
                break
            pos += 2 + seg_len
    elif suffix == ".png" and data.startswith(b"\x89PNG\r\n\x1a\n"):
        pos = 8
        while pos + 12 <= len(data):
            size = struct.unpack_from(">I", data, pos)[0]
            ctype = data[pos + 4:pos + 8]
            if ctype == b"eXIf":
                return True
            pos += 12 + size
    return False


def findings(path, data, rules):
    """The rule ids a file breaks, by line; binary images must be EXIF-free and in binary_ok."""
    suffix = Path(path).suffix.lower()
    if has_exif(suffix, data):
        return [f"{path}: image-exif (unstripped EXIF metadata)"]
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        if suffix not in rules["binary_ok"]:
            return [f"{path}: binary, not scanned"]
        return []
    found = []
    for n, line in enumerate(text.splitlines(), 1):
        for r in rules["refuse"]:
            for m in re.finditer(r["pattern"], line):
                if r["id"] == "email" and m.group(1).lower() in rules["allow_email_domains"]:
                    continue
                found.append(f"{path}:{n}: {r['id']} ({r['why']})")
                break
    return found


def _redact_path(path, rules):
    """Mask sensitive path substrings and return (masked_path, findings_list)."""
    masked = path
    found = []
    for r in rules["refuse"]:
        hits = [m for m in re.finditer(r["pattern"], path)
                if not (r["id"] == "email" and m.group(1).lower() in rules["allow_email_domains"])]
        if hits:
            masked = re.sub(r["pattern"], "<" + r["id"] + ">", masked)
            found.append(f"{masked}: {r['id']} in its path ({r['why']})")
    return masked, found


def _scan_entries(src, entries, rules):
    """Collect allowed file blobs and return (blobs, findings) without leaking sensitive filenames."""
    blobs, bad = {}, []
    for mode, p in entries:
        masked, p_bad = _redact_path(p, rules)
        bad += p_bad
        why = kind(src, mode, p)
        if why:
            bad.append(f"{masked}: {why}, never copied")
            continue
        blobs[p] = (src / p).read_bytes()
        bad += findings(masked, blobs[p], rules)
    return blobs, bad


def _write_repo(dst, chosen, blobs):
    """Write copied blobs into dst and initialize an empty git repo."""
    for p in chosen:
        (dst / p).parent.mkdir(parents=True, exist_ok=True)
        (dst / p).write_bytes(blobs[p])
    subprocess.run(["git", "init", "-q", str(dst)], check=True)


def export(src, dst, allow, rules, dry_run=False):
    """(exit code, lines to print). Writes NEW only when nothing is refused."""
    if dst.exists() and any(dst.iterdir()):
        return 2, [f"{dst} is not empty: export into a new folder"]
    globs = [glob_re(g) for g in allow["paths"]]
    entries = [(m, p) for m, p in tracked(src) if any(g.fullmatch(p) for g in globs)]
    chosen = [p for _, p in entries]
    blobs, bad = _scan_entries(src, entries, rules)
    if bad:
        return 1, bad + [f"export_public: refused, {len(bad)} findings in {len(chosen)} files; nothing was written"]
    if dry_run:
        return 0, chosen + [f"export_public: {len(chosen)} files would be copied"]
    _write_repo(dst, chosen, blobs)
    return 0, [f"export_public: {len(chosen)} files copied to {dst}, with git init and nothing committed"]


def _seed_test_repo(tmp, mail, key):
    """Create a temporary source repo holding bad and binary fixtures for self_test."""
    site = Path(tmp, "site")
    Path(tmp, "outside.txt").write_text("private, outside the repo\n", encoding="utf-8")
    texts = {
        "src/index.html": "<p>Write to hello@example.com</p>\n",
        "src/config.js": f'export const key = "{key}";\n',
        "src/contact.md": f"Mail {mail}\n",
        "src/notes.md": "Built in " + "/Us" + "ers/someone/site\n",
        f"src/team/{mail}.md": "A clean page whose name holds an address\n",
        "docs/private.md": f"Not on the allow list {mail}\n",
    }
    logo = b"\x89PNG\r\n\x1a\n\xff" + mail.encode()   # binary_ok without EXIF: copied unscanned
    exif_chunk = b"EXIF" + struct.pack("<I", 6) + b"Exif\x00\x00"
    vp8_chunk = b"VP8 " + struct.pack("<I", 4) + b"\xff\x00\x00\x00"
    bad_webp = b"RIFF" + struct.pack("<I", 4 + len(vp8_chunk) + len(exif_chunk)) + b"WEBP" + vp8_chunk + exif_chunk
    blobs = {"public/logo.png": logo, "public/brochure.pdf": b"%PDF-1.7\n\xff\xfe", "public/exif.webp": bad_webp, f"src/team/{mail}.pdf": b"%PDF-1.7\n\xff\xfe"}
    for p, text in texts.items():
        (site / p).parent.mkdir(parents=True, exist_ok=True)
        (site / p).write_text(text, encoding="utf-8")
    for p, data in blobs.items():
        (site / p).parent.mkdir(parents=True, exist_ok=True)
        (site / p).write_bytes(data)
    (site / "src/link.md").symlink_to(Path("..", "..", "outside.txt"))
    git = ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false"]
    subprocess.run(["git", "init", "-q", str(site)], check=True)
    subprocess.run(git + ["-C", str(site), "add", *texts, *blobs, "src/link.md"], check=True)
    subprocess.run(git + ["-C", str(site), "commit", "-q", "-m", "seed"], check=True)
    (site / "local.env").write_text("TOKEN=untracked\n", encoding="utf-8")
    return site, logo, git


def _check_clean_copy(site, out, allow, rules, logo, mail, git):
    """Remove refusing files and verify clean export + non-empty target refusal."""
    for p in ("src/config.js", "src/contact.md", "src/notes.md", "src/link.md", f"src/team/{mail}.md", f"src/team/{mail}.pdf", "public/brochure.pdf", "public/exif.webp"):
        subprocess.run(git + ["-C", str(site), "rm", "-q", p], check=True)
    subprocess.run(git + ["-C", str(site), "commit", "-q", "-m", "clean"], check=True)
    code2, _ = export(site, out, allow, rules)
    copied = sorted(str(p.relative_to(out)) for p in out.rglob("*") if p.is_file() and ".git" not in p.parts)
    clean = (code2 == 0 and copied == ["public/logo.png", "src/index.html"] and (out / ".git").is_dir()
             and (out / "public/logo.png").read_bytes() == logo)
    again, _ = export(site, out, allow, rules)
    return clean, again == 2


def _check_refusals(site, out, allow, rules, key, mail):
    """Verify export refuses secret/PII inputs without leaking matched values or writing out."""
    code, lines = export(site, out, allow, rules)
    want = ["src/config.js:1: aws-key", "src/contact.md:1: email", "src/notes.md:1: home-path",
            "src/link.md: a symlink", "src/team/<email>: email in its path", "public/brochure.pdf: binary",
            "public/exif.webp: image-exif"]
    matches = all(any(line.startswith(prefix) for line in lines) for prefix in want)
    redacted = all(key not in line and mail not in line for line in lines)
    return code == 1 and not out.exists() and matches and redacted


def self_test():
    """Run export_public verification over refusing, clean, and non-empty repos."""
    rules = json.loads((HERE / "export_rules.json").read_text(encoding="utf-8"))
    key = "AK" + "IA" + "Q" * 16            # built here, so this file never holds a key-shaped string
    mail = "me" + "@" + "realsite.io"
    with tempfile.TemporaryDirectory() as tmp:
        site, logo, git = _seed_test_repo(tmp, mail, key)
        out, allow = Path(tmp, "out"), {"paths": ["src/**", "public/**"]}
        refused = _check_refusals(site, out, allow, rules, key, mail)
        clean, again_refused = _check_clean_copy(site, out, allow, rules, logo, mail, git)
    ok = refused and clean and again_refused
    print(f"export_public self-test: refused {refused}, clean copy {clean}, not-empty refused {again_refused}: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


def main(argv):
    """CLI entrypoint for exporting allow-listed public files cleanly."""
    if argv[1:] == ["--self-test"]:
        return self_test()
    ap = argparse.ArgumentParser(description="Copy allow-listed files into a fresh public repo, or nothing.")
    ap.add_argument("--from", dest="src", required=True, type=Path)
    ap.add_argument("--to", dest="dst", required=True, type=Path)
    ap.add_argument("--allow", type=Path)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args(argv[1:])
    try:
        rules = json.loads((HERE / "export_rules.json").read_text(encoding="utf-8"))
        allow = json.loads((args.allow or args.src / "export.json").read_text(encoding="utf-8"))
        code, lines = export(args.src.resolve(), args.dst.resolve(), allow, rules, args.dry_run)
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as e:
        print(f"::error::export_public could not run: {e}", file=sys.stderr)
        return 2
    for line in lines:
        print(f"::error::{line}" if code and not line.startswith("export_public:") else line)
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv))
