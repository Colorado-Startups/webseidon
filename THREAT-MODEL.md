# Threat Model

Last verified: 2026-12-28. Covers [tools/](tools/), [templates/hooks/](templates/hooks/README.md), [plugin/](plugin/README.md), [starter/](starter/wrangler.jsonc), and [.github/workflows/](.github/workflows/ci.yml).

```mermaid
flowchart LR
  U["Contributor PR or prompt"] --> G["Hook guards, HTML ship-blockers, privacy gate"]
  G --> C["SHA-pinned CI workflows"]
  C --> P["Public Pages JSON & Static Worker"]
```

## Covered assets and trust boundaries

| Asset | Boundary | Threat | Mitigation |
|---|---|---|---|
| `tools/check_plugin.ts` & `tools/export_public.ts` | Strict TypeScript (Node 26) | Malformed YAML, path traversal, or leaking matched private patterns | Typed YAML parsing, strict allowlist globs, redacted findings (`tests/privacy.test.mjs`) |
| `templates/hooks/guards.mts` | Agent shell & deploy hooks | Bypassing deploy or staging checks via chained commands | Rule table in `guards.json`, `--self-test` sample validation, force-push denies in `.claude/settings.json` |
| `plugin/skills/` & `plugin/evals/` | Cross-client AI prompt loading | Prompt injection or leaky site branding in reusable skills | Plain Markdown prompts, redacted public examples, tested by `tests/skills.test.mjs` |
| `starter/` & `game/` Workers | Cloudflare Edge (`workers.dev`) | Exceeding Free plan subrequests, inline-script XSS, MFA pending cookie truncation or bypass, or spoofed boss shields | `run_worker_first` scoped to `["/mcp", "/api/*"]`, strict `'self'` CSP (`audit_pq_edge` also checks `script-src-elem` and `script-src-attr` when present), HSTS preload (`Strict-Transport-Security`) on `starter/` and Worker responses (not yet in `game/public/_headers`), `webcrypto_modern_algorithms` (`ML-DSA-65` / `ML-KEM-768`) in `starter/wrangler.jsonc`, nonce-bound `cs_mfa_pending` HttpOnly cookie paired with `X-MFA-Token` (`ML-DSA-65` `v2.` when `PQ_SIGNING_PRIVATE_SEED` is set, `HMAC-SHA256` `v1` fallback), `starter/auth/public/_headers` allowlisting `https://challenges.cloudflare.com` (zero third-party requests when `PUBLIC_TURNSTILE_SITE_KEY` is unset; zero external origins on static-only sites), and fail-closed advisory-only boss telemetry (`audit_pq_edge`, `webseidon#69`) |
| `.github/workflows/` | GitHub Actions runners | Mutable tag hijack, PR token write escalation, secret leaks in Pages | Full 40-hex SHA pins, read-only default token, `tests/privacy.mjs` pre-deploy gate |

## Assumptions and reversals

| Assumption | Verification | Reversal |
|---|---|---|
| Fork PRs or unconfigured repos lack `PRIVATE_TERMS` secret | `--allow-empty-terms` and `noSecretsByDesign()` still enforce built-in home-path, email, account-name, and local-metric checks while scanning `PRIVATE_TERMS` whenever set | Configure `PRIVATE_TERMS` org secret or require maintainer approval on forks |
| Actions dependencies stay pinned to 40-hex SHAs | Dependabot weekly checks with 14-day cooldown | Bump pins cleanly via `.claude/skills/bump-pins/SKILL.md` |
