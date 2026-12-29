# Webseidon spec

Webseidon (`Colorado-Startups/webseidon`) ships an Apache-2.0 Astro starter, Remote Streamable HTTP `/mcp` Worker, 5-Node Harbor setup game, 12 portable agent skills, copyable starters, Playwright gates, and 4 Bastion Process maps.

| Row | Spec |
|---|---|
| Purpose | Package website engineering rules, Astro + `/mcp` starter, Harbor game, and Quality/Process packs (`README.md`) |
| Inputs | Built site pages, `starter/`, `templates/*/config.json`, `templates/hooks/guards.json`, `maps/*.json`, `tools/export_rules.json` |
| Outputs | Installable plugin `webseidon@webseidon`, CLI `tools/install.ts`, Astro + `/mcp` Worker starter, `pack.json` + 4 Process maps |
| Interfaces | Twelve skills (`plugin/skills/`), 23 eval specs (`plugin/evals/`), 4 Playwright specs, `guards.mts`, and `tools/*.ts` |
| Verification | Run `npm test`, `node tools/check_plugin.ts`, `node templates/hooks/guards.mts --self-test`, `node tools/export_public.ts --self-test`, and `node tests/engine.ts` |
| Fixture CI | Standard CI verifies `templates/tests/*.spec.ts` pass against `tests/fixture/good` and fail against `tests/fixture/bad` via `check-bad.mjs` |
| Companion Desktop App | Private `Colorado-Startups/webseidon-app` packages the Tauri 2 Mac App Store & Microsoft Store launcher (one-time US base target `$99.99`; portal tiers require verification) (`coloradostartups.org/webseidon-app/`) |

```mermaid
flowchart LR
  PL["plugin/skills (12)"] --> CL["Agent in site repo"]
  TP["templates/ + starter/"] -->|install or copy| SR["site repo"]
  CL --> SR
  MP["maps/ + pack.json"] --> QP["Quality & Process"]
  SR --> CI["CI: budget, origin, motion, words"]
  CI --> ST["staged previews"] -->|owner ships| LV["live site"]
  SR -->|tools/export_public.ts| PUB["clean public export"]
```

## Authoritative files

| File | Defines |
|---|---|
| `AGENTS.md` | Build commands, DCO shipping rules, Brand Navy light-first rules, and writing constraints |
| `plugin/skills/` | Twelve portable agent skills (`webseidon`, `craft-site`, `human-copy`, `cloudflare-edge`, `map-builder`, `mcp-setup`, `prompt-fibo`, `prompt-ltx`, `prompt-meshy`, `prompt-voice`, `site-preview`, `stage`) |
| `starter/` | Astro 7 + Cloudflare Free Static Assets (`compatibility_flags: ["webcrypto_modern_algorithms"]`, HSTS preload `max-age=63072000; includeSubDomains; preload`) + scoped `run_worker_first` `/mcp` Worker with `audit_pq_edge` (advisory-only caller telemetry, `webseidon#69`); opt-in `starter/auth/` overlay and `packages/starter-auth/` (`--with-auth`, PR #88 + WS-2 PR #91) add D1 `0001_core_auth.sql` + `0002_webauthn_totp.sql`, join, `/login/`, and 6-tab `/account/` (`#security`) with Passkeys (`COSE -49/-48/-50` + `EdDSA`/`ES256`), ML-KEM-768 TOTP + local SVG QR, recovery codes, and `PQ_KEM_PRIVATE_SEED` / `PQ_SIGNING_PRIVATE_SEED`, keeping default starters static-only |
| `templates/tests/*.spec.ts` | Start-up budget, same-origin requests, pausable motion, and word lint checks |
| `templates/hooks/guards.mts` | Hook rule evaluator and self-test harness |
| `tools/` | Cross-platform setup CLI (`tools/install.ts`), manifest/frontmatter check, and public exporter |
| `apps/desktop-linux/` | Apache-2.0 Tauri 2 Linux shell adopting `character-kit-core` + `tauri-plugin-character-kit` (`4b79902d`) with 4 native auth/deploy commands (`auth_session_status`, `gh_check_permissions`, `cf_deploy_site`, `gh_create_and_seed_repo`, `A1-02` PR #97) and 5 atomic per-site Harbor profile commands (`harbor_state_load`, `harbor_state_save`, `harbor_profile_load`, `harbor_profile_save`, `harbor_profiles_list`, PR #99) |
| `game/` | Interactive in-repo 3D Harbor game, `/mcp` Worker (`verify_bootstrap_handshake` + stateless `Mcp-Session-Id` via `packages/mcp-worker/pairing.ts`), and lazy `game/public/onboarding.js` backed by `packages/core/onboarding.ts` for consent-safe GitHub/Cloudflare onboarding, honest client disclosures, and bootstrap pairing verification (`game/README.md`) |
| `.github/workflows/` | Short checks, standard fixture Playwright tests, GitHub Pages Q/S/C telemetry, and keyless Wrangler dry-run |

## Out of scope

| Item | Rule |
|---|---|
| Organization branding | Keep `templates/` and `plugin/skills/` generic; site adopters supply `DESIGN.md` and art tokens ([NOTICE](../NOTICE)) |
| Site art direction | Prompt skills keep `<style block>` placeholders for each adopter site |
