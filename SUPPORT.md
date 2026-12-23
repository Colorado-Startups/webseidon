# Support

Use the channels below to ask questions, report bugs, or propose new starter rules.

| Channel | Use it for | Link |
|---|---|---|
| Discussions Q&A | Setup help, skill usage, and starter customization | [Q&A Discussions](https://github.com/Colorado-Startups/webseidon/discussions/categories/q-a) |
| Discussions Ideas | New page checks, media prompt skills, or integrations | [Ideas Discussions](https://github.com/Colorado-Startups/webseidon/discussions/categories/ideas) |
| Issue Tracker | Reproducible bugs in `plugin/`, `templates/`, or `tools/` | [New Issue](https://github.com/Colorado-Startups/webseidon/issues/new/choose) |
| Private Security | Vulnerabilities or secret leaks (never file publicly) | [SECURITY.md](SECURITY.md) |

## Self-checks before opening an issue

| Check | Command |
|---|---|
| Plugin manifest and skills | `node tools/check_plugin.ts` |
| Human voice guidance (non-blocking) | `plugin/skills/human-copy/SKILL.md` |
| Engine starters and maps | `node tests/engine.ts` |
| Hook guard rules | `node templates/hooks/guards.mts --self-test` |

<details>
<summary>What to include in a bug report</summary>

1. The exact command output and test runner version (Node.js, Python, or Playwright).
2. Whether the issue happens inside `tests/fixture/good` or your own site repository.
3. Never paste API keys, `.env` values, or private local file paths.

</details>
