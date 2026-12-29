# Threat Model

Last verified: 2026-12-29. Covers [tools/](tools/), [templates/hooks/](templates/hooks/README.md), [plugin/](plugin/README.md), [starter/](starter/wrangler.jsonc), [apps/desktop-linux/](apps/desktop-linux/), and [.github/workflows/](.github/workflows/ci.yml).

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
| `starter/` & `game/` Workers | Cloudflare Edge (`workers.dev`) | Exceeding Free plan subrequests, inline-script XSS, MFA pending cookie truncation or bypass, spoofed boss shields, or impersonated client pairing handshakes | `run_worker_first` scoped to `["/mcp", "/api/*"]`, strict `'self'` CSP (`audit_pq_edge` also checks `script-src-elem` and `script-src-attr` when present), HSTS preload (`Strict-Transport-Security`) on `starter/` and Worker responses (not yet in `game/public/_headers`), `webcrypto_modern_algorithms` (`ML-DSA-65` / `ML-KEM-768`) in `starter/wrangler.jsonc`, nonce-bound `cs_mfa_pending` HttpOnly cookie paired with `X-MFA-Token` (`ML-DSA-65` `v2.` when `PQ_SIGNING_PRIVATE_SEED` is set, `HMAC-SHA256` `v1` fallback), `starter/auth/public/_headers` allowlisting `https://challenges.cloudflare.com` (zero third-party requests when `PUBLIC_TURNSTILE_SITE_KEY` is unset; zero external origins on static-only sites), fail-closed advisory-only boss telemetry (`audit_pq_edge`, `webseidon#69`), and stateless `Mcp-Session-Id` + `verify_bootstrap_handshake` pairing (`packages/mcp-worker/pairing.ts`, `identityAssurance: "self-reported-unattested"`, `cryptographicClientIdentity: false`; rejects `curl`/probe user agents, non-proof actions, cancelled/expired/replayed/wrong-session receipts, and forged cryptographic-identity claims) |
| `apps/desktop-linux/src-tauri/` | Native Rust Tauri 2 OS sandbox (`tauri-plugin-character-kit` `4b79902d`) | Token leakage to WebView/logs, classic OAuth scope downgrade, unapproved or placeholder deploys, dropped security headers, cross-site state corruption, or stale-source overwrite | Native keychain isolation (`AllowlistStore` blocking `__character_kit_*` keys), zero `device_code` in WebView, fine-grained `Iv...` GitHub App enforcement with zero `.github/workflows/` generation, read-only `gh_check_permissions`, PKCE S256 + RFC 7009 revoke, pre-HTTP `account_id`/`script_name` validation, asset-upload JWT 401 mapped to `DeployError::Refused`, SHA-256 Wax Seal `verifyApprovalEnvelope` (`A1-02`, PR #97), pure-std `write_atomic` per-site `ProfileStore` with symlink/traversal refusal and legacy false-100% quarantine (`#70`, PR #99), native `PublishArtifact` SHA-256 verification with pre/post-approval GitHub branch HEAD and overwrite TOCTOU checks, `/_headers` emitted verbatim in `metadata.assets.config._headers`, and per-account atomic 5-record `cf_rollback_site` history (`#67`, PR #101) |
| `.github/workflows/` | GitHub Actions runners | Mutable tag hijack, PR token write escalation, secret leaks in Pages | Full 40-hex SHA pins, read-only default token, `tests/privacy.mjs` pre-deploy gate |

## Assumptions and reversals

| Assumption | Verification | Reversal |
|---|---|---|
| Fork PRs or unconfigured repos lack `PRIVATE_TERMS` secret | `--allow-empty-terms` and `noSecretsByDesign()` still enforce built-in home-path, email, account-name, and local-metric checks while scanning `PRIVATE_TERMS` whenever set | Configure `PRIVATE_TERMS` org secret or require maintainer approval on forks |
| Actions dependencies stay pinned to 40-hex SHAs | Dependabot weekly checks with 14-day cooldown | Bump pins cleanly via `.claude/skills/bump-pins/SKILL.md` |
| Stateless `$0` bootstrap pairing has no server-side KV, DO, or signing key | `Mcp-Session-Id` (`wsmcp.v1.*`) and SHA-256 `receiptDigest` provide structured session correlation and tamper detection without claiming cryptographic issuer or client identity (`identityAssurance: "self-reported-unattested"`, `cryptographicClientIdentity: false`). Manual browser pastes in `#bootstrapPairing` do not mutate Harbor Voyage state; authoritative observation comes from direct live client/harness execution against the HTTPS `/mcp` endpoint | Add server-issued signing keys or Durable Object session storage if cryptographic attestation is later required |
