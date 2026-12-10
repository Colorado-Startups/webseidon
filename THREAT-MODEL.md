# Threat Model

Last verified: 2026-12-10. Covers [tools/](tools/), [templates/hooks/](templates/hooks/README.md), [plugin/](plugin/README.md), [starter/](starter/wrangler.jsonc), and [.github/workflows/](.github/workflows/ci.yml).

```mermaid
flowchart LR
  U["Contributor PR or prompt"] --> G["Hook guards, dash lint, privacy gate"]
  G --> C["SHA-pinned CI workflows"]
  C --> P["Public Pages JSON & Static Worker"]
```

## Covered assets and trust boundaries

| Asset | Boundary | Threat | Mitigation |
|---|---|---|---|
| `tools/check_plugin.py` & `tools/export_public.py` | Local and CI Python (`python3 -I`) | Malformed YAML, path traversal, or leaking matched private patterns | Isolated `-I` execution, strict allowlist globs, redacted findings (`tests/privacy.test.mjs`) |
| `templates/hooks/guards.py` | Agent shell & deploy hooks | Bypassing deploy or staging checks via chained commands | Rule table in `guards.json`, `--self-test` sample validation, force-push denies in `.claude/settings.json` |
| `plugin/skills/` & `plugin/evals/` | Cross-client AI prompt loading | Prompt injection or leaky site branding in reusable skills | Plain Markdown prompts, redacted public examples, tested by `tests/skills.test.mjs` |
| `starter/` & `game/` Workers | Cloudflare Edge (`workers.dev`) | Exceeding Free plan subrequests or inline-script XSS | `run_worker_first` scoped to `["/mcp", "/api/*"]`, strict `'self'` CSP, zero external origins |
| `.github/workflows/` | GitHub Actions runners | Mutable tag hijack, PR token write escalation, secret leaks in Pages | Full 40-hex SHA pins, read-only default token, `tests/privacy.mjs` pre-deploy gate |

## Assumptions and reversals

| Assumption | Verification | Reversal |
|---|---|---|
| Fork PRs or unconfigured repos lack `PRIVATE_TERMS` secret | `--allow-empty-terms` and `noSecretsByDesign()` still enforce built-in home-path, email, account-name, and local-metric checks while scanning `PRIVATE_TERMS` whenever set | Configure `PRIVATE_TERMS` org secret or require maintainer approval on forks |
| Actions dependencies stay pinned to 40-hex SHAs | Dependabot weekly checks with 14-day cooldown | Bump pins cleanly via `.claude/skills/bump-pins/SKILL.md` |
