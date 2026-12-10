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
| Plugin manifest and skills | `python3 -I tools/check_plugin.py` |
| Voice and dash rules | `bash tools/voice_lint.sh` |
| Engine starters and maps | `bash tests/engine.sh` |
| Hook guard rules | `python3 -I templates/hooks/guards.py --self-test` |

<details>
<summary>What to include in a bug report</summary>

1. The exact command output and test runner version (Node.js, Python, or Playwright).
2. Whether the issue happens inside `tests/fixture/good` or your own site repository.
3. Never paste API keys, `.env` values, or private local file paths.

</details>
