#!/usr/bin/env python3
"""guards.py: the three guards a site's Claude Code hooks route to (Lighthouse templates/hooks).

One definition for every call site: .claude/settings.json runs it on PreToolUse, and CI runs --self-test. The git
staging rules are built in. A site's generated files, its deploy commands and tools, and a sample for each rule are
data, in guards.json beside this file.

  guards.py generated    Edit and Write: a generated file is never edited by hand. Exit 2 blocks, with the reason
  guards.py staging      Bash: git add or git stage of the whole tree, git commit -a, and --amend with no pathspec.
                         Exit 2 blocks. It reads the command as typed and does not follow sh -c, eval or a script
  guards.py deploy       Bash and MCP tools: a call that changes what is live becomes a permission prompt
  guards.py --self-test  the built-in staging samples and guards.json's samples, matched as text and never run; every
                         rule, the built-in ones by id, must be hit by a sample. Exit 1 if one is judged wrong

The hook's JSON arrives on stdin (tool_name, tool_input). Exit 0 lets the call through. A guard that cannot read its
input or its data exits 1, which Claude Code shows as a hook error and lets through: could not check is not a finding.
"""
import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent

# Staging shapes that take the whole tree. git may carry -C <dir>, -c <key=value> or --long options before its verb.
# A whole-tree pathspec may be quoted ("." or '*'); other quoted text, such as a commit message, is blanked first.
GIT = r"\bgit(?:\s+-[Cc]\s+\S+|\s+--[\w-]+(?:=\S+)?)*\s+"
WHOLE = r"""(?:-[a-zA-Z]*[Au][a-zA-Z]*|--all|--update|["']?(?:\.|\./|\*|:/)["']?)"""
PATHSPECS = {".", "./", "*", ":/"}
STAGING = [
    ("add-all", GIT + r"(?:add|stage)\b[^|;&\n]*\s" + WHOLE + r"(?=\s|$|[;&|])",
     "git add or git stage with -A, --all, -u, ., ./, * or :/ stages the whole tree. Name the paths: git add <paths>"),
    ("commit-all", GIT + r"commit\b[^|;&\n]*\s(?:--all|-[a-zA-Z]*a[a-zA-Z]*)(?=\s|$|[;&|])",
     "git commit -a commits every change in the tree. Stage explicit paths, then commit those"),
    ("amend", GIT + r"commit\b[^|;&\n]*--amend(?![^|;&\n]*\s--\s)",
     "git commit --amend with no pathspec rewrites the whole last commit. Pass -- <paths>, or make a new commit"),
]
STAGING_SAMPLES = [
    ("git add -A", "block"), ("git -C site add .", "block"), ("git stage -u", "block"),
    ("git -c core.autocrlf=false add .", "block"), ("git add ./", "block"), ("git add *", "block"),
    ("git add -vA", "block"), ('git add "."', "block"), ("git commit -am 'fix'", "block"), ("git commit -va", "block"),
    ("git commit --amend", "block"), ("git add src/pages/index.astro", "pass"), ("git add ./src/a.ts", "pass"),
    ("git add -p src/a.ts", "pass"), ('git commit -m "git add . and -A in the docs"', "pass"),
    ("git commit --amend --no-edit -- src/a.ts", "pass"),
]
# {wrangler} in a deploy pattern: wrangler as npx or a package runner calls it, @version and flags before the verb included.
WRANGLER = r"\bwrangler(?:@\S*)?\s(?:.*\s)?"


def glob_re(glob):
    """A repo-root glob as a regex: ** crosses folders, * and ? stay inside one."""
    out = re.escape(glob).replace(r"\*\*", "\0").replace(r"\*", "[^/]*").replace(r"\?", "[^/]")
    return re.compile(out.replace("\0", ".*"))


def repo_path(path, root):
    """A tool's file path from the repo root, also when it sits in a worktree under .claude/worktrees/."""
    rel = os.path.relpath(path, root) if os.path.isabs(path) else path
    rel = re.sub(r"^(?:\.\./)+", "", rel.replace(os.sep, "/"))
    return re.sub(r"^(?:[^/]+/)*?\.claude/worktrees/[^/]+/", "", rel)


def generated(event, data, root):
    """Block hand edits to files matching generated glob patterns."""
    rel = repo_path((event.get("tool_input") or {}).get("file_path") or "", root)
    for i, g in enumerate(data["generated"]):
        if glob_re(g["glob"]).fullmatch(rel):
            return "block", f"{rel} is generated: {g['why']}", ("generated", i)
    return "pass", "", None


def staging(event):
    """Block broad git add calls instead of explicit path staging."""
    quoted = lambda m: m.group(0) if (m.group(1) if m.group(1) is not None else m.group(2)) in PATHSPECS else '""'
    bare = re.sub(r'"([^"]*)"|\'([^\']*)\'', quoted, (event.get("tool_input") or {}).get("command") or "")
    for i, (_, pattern, why) in enumerate(STAGING):
        if re.search(pattern, bare):
            return "block", why, ("staging", i)
    return "pass", "", None


def _bash_deploy_hit(command, rules):
    """Return matching rule index and reason for a shell deploy command, else None."""
    for segment in re.split(r"&&|\|\||[;|\n]", command):
        words = segment.split()
        for i, r in enumerate(rules):
            pat = r["pattern"].replace("{wrangler}", WRANGLER)
            if (re.search(pat, segment)
                    and not any(f in words for f in r.get("unless", []))
                    and all(f in words for f in r.get("only_with", []))):
                return i, r["why"]
    return None


def _tool_deploy_hit(tool, given, rules):
    """Return matching rule index and reason for a non-Bash tool call, else None."""
    name = tool.rsplit("__", 1)[-1]
    for i, r in enumerate(rules):
        safe = r.get("unless_input") or {}
        if re.search(r["pattern"], name):
            if not safe or not all(re.search(rx, str(given.get(k) or "")) for k, rx in safe.items()):
                return i, r["why"]
    return None


def deploy(event, data):
    """Ask before running a deploy command or mutating MCP tool."""
    tool, given = event.get("tool_name") or "", event.get("tool_input") or {}
    hit = _bash_deploy_hit(given.get("command") or "", data["deploy"]) if tool == "Bash" else _tool_deploy_hit(tool, given, data["tools"])
    kind = "deploy" if tool == "Bash" else "tools"
    return ("ask", hit[1], (kind, hit[0])) if hit else ("pass", "", None)


def judge(mode, event, data, root):
    """Dispatch one hook event to the matching guard mode."""
    if mode == "generated":
        return generated(event, data, root)
    if mode == "staging":
        return staging(event)
    return deploy(event, data)


def _sample_event(sample):
    """Convert one guards.json self-test sample into a normalized tool event."""
    if "path" in sample:
        return {"tool_name": "Edit", "tool_input": {"file_path": "/repo/" + sample["path"]}}
    if "tool" in sample:
        return {"tool_name": sample["tool"], "tool_input": sample.get("input", {})}
    return {"tool_name": "Bash", "tool_input": {"command": sample["command"]}}


def _coverage_gaps(data, hit):
    """Return error messages for any defined guard rule missing a passing sample."""
    every = {(k, i) for k in ("generated", "deploy", "tools") for i in range(len(data[k]))}
    every |= {("staging", i) for i in range(len(STAGING))}
    return [f"{k} rule {STAGING[i][0] if k == 'staging' else i} has no sample that hits it" for k, i in sorted(every - hit)]


def self_test():
    """Run every staging and guards.json sample and ensure full rule coverage."""
    data = json.loads((HERE / "guards.json").read_text(encoding="utf-8"))
    cases = [("staging", {"tool_name": "Bash", "tool_input": {"command": c}}, want) for c, want in STAGING_SAMPLES]
    cases += [(s["guard"], _sample_event(s), s["expect"]) for s in data["samples"]]
    wrong, hit = [], set()
    for mode, event, want in cases:
        got, _, rule = judge(mode, event, data, "/repo")
        hit.add(rule)
        if got != want:
            wrong.append(f"{mode}: {json.dumps(event['tool_input'])} was {got}, not {want}")
    wrong += _coverage_gaps(data, hit)
    for line in wrong:
        print(f"::error::{line}")
    print(f"guards self-test: {len(cases)} samples, {'PASS' if not wrong else 'FAIL'}")
    return 1 if wrong else 0


def main(argv):
    """CLI entrypoint reading PreToolUse hook events from stdin."""
    mode = argv[1] if len(argv) > 1 else ""
    if mode == "--self-test":
        return self_test()
    if mode not in ("generated", "staging", "deploy"):
        print(__doc__, file=sys.stderr)
        return 1
    try:
        event = json.loads(sys.stdin.read() or "{}")
        data = json.loads((HERE / "guards.json").read_text(encoding="utf-8")) if mode != "staging" else {}
    except (OSError, ValueError) as e:
        print(f"guards.py could not check: {e}", file=sys.stderr)
        return 1
    verdict, why, _ = judge(mode, event, data, os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd())
    if verdict == "block":
        print(f"blocked by .claude/hooks/guards.py {mode}: {why}", file=sys.stderr)
        return 2
    if verdict == "ask":
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "ask",
                                                 "permissionDecisionReason": f"{why}: the owner says yes to each one"}}))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
