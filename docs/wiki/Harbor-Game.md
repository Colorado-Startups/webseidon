# Harbor Game (`5-Node Setup Voyage` & `Citadel of the Tides`)

Webseidon turns launching and hardening a production Cloudflare website into a fast, zero-fluff harbor progression loop (`packages/core/harbor-model.ts`), live at [webseidon-game.coloradostartups.workers.dev](https://webseidon-game.coloradostartups.workers.dev).

## Loop & Tiers

```mermaid
flowchart LR
  AI["1. Connect AI (0% Start)"] --> GH["2. GitHub Repo"]
  GH --> CF["3. Cloudflare Free Edge ($0)"]
  CF --> MCP["4. Live /mcp"]
  MCP --> ADV["5. 8 Adventures (100% Voyage)"]
  ADV --> BOSS["5 Boss Audits -> 5 Hull Shields -> Citadel of the Tides (2200 XP)"]
```

| Tier | Min XP | Unlocked By |
|---|---:|---|
| `Tidepool` | `0` | Initial harbor state (`0%` verified start; zero endowed `node-ai`) |
| `Cove` | `150` | Defeat Siren of Secrets (`Shield 1: +180 XP`) |
| `Breakwater` | `400` | Clear Siren + Hydra (`+440 XP`) |
| `Drydock` | `800` | Defeat 3+ Boss Audits |
| `Bastion` | `1400` | Reach Rank 3 Deck upgrades (`+1320` to `2199 XP`) |
| `Citadel of the Tides` | `2200` | Defeat all 5 Sea-Monster Bosses cleanly |

## Verified vs. Advisory Boss Audits (`webseidon#69`)

Boss shield evaluation separates `verified` status (requires independent receipts) from `claimed` and `advisoryMatch`: caller-supplied telemetry and manual `clearedBosses` never award verified shields. `audit_pq_edge` gates `X25519MLKEM768` TLS, HSTS preload, strict CSP (`script-src`, plus `script-src-elem`/`script-src-attr` when present), and `ML-DSA-65` token signing.

## Consent-Safe Provider Onboarding (`A1-01`, PR #93)

`packages/core/onboarding.ts` and lazy `game/public/onboarding.js` guide new and existing GitHub (`github.com/signup`, `github.com/login/device`) and Cloudflare (`dash.cloudflare.com/sign-up`, `dash.cloudflare.com/oauth2/auth`) accounts through provider-owned signup and authorization with explicit `idle`, `signup-guided`, `pending`, `authorized`, `cancelled`, `denied`, `expired`, and `error` states, reusing `@colorado-startups/character-kit@^1.8.1` (`@colorado-startups/ai-application-connectors@0.1.2`, `/app` and `/registry`, with `slimRegistryPlugin` projecting runtime fields to keep startup JS gzip at `14,891 / 15,360 B` after PR `#107`, `69ff48d`, building on PR `#105`, `c85f5a9`). All 19 exported client disclosures are derived from the 23-app registry metadata (no hardcoded `CLIENT_SUBSCRIPTION_METADATA` map) and carry `Untested export` plus `Separate account / subscription` or `Own model provider or local` labels; identity/Persona-based OpenAI directory submission is declined by owner policy (direct `/mcp` remains required). Webseidon collects no passwords, never bypasses identity/recovery/terms, triggers no automatic billing, promises no cloud sync, and requires no desktop runtime Node.js.

## Native Credential Lifecycle & Permissions (`A1-02`, PR #97)

`apps/desktop-linux/src-tauri/` adopts canonical `character-kit-core` + `tauri-plugin-character-kit` (`4b79902d7dde11dcbb64e9a21b983fc3b67ef62a`) and retires legacy `src/oauth.rs`. WebView IPC defaults to `plugin:character-kit|`, adds `revoked` state with `Disconnect` keychain clearing and RFC 7009 Cloudflare revoke (`/oauth2/revoke`), keeps `device_code` strictly out of WebView, verifies SHA-256 approval envelopes (`verifyApprovalEnvelope`) before enabling Approve, checks `account_id`/`script_name` before HTTP calls (Issue #85 part 1), removes `.github/workflows/deploy.yml` seeding (Issue #86), and tightens HTTP 401 matching (`15,114 / 15,360 B` startup JS gzip after PR #96). Non-interactive probes confirmed GitHub App `Iv23li8FD2h9CKzkqx6l` (fine-grained permissions, Device Flow start/poll `authorization_pending`, zero `scope=`), Cloudflare PKCE S256 `68fcbc974940aa95d6a4dec4dc1e1034` (`HTTP/2 302` to `dash.cloudflare.com/login`), and `/oauth2/revoke` (`HTTP 200`). Interactive human browser consent/denial verification against live providers (separate from the maintainer `gh` session) keeps `A1-02` `In Progress`; Linux package release remains tracked under `E5-03`.

## Honest Voyage Evidence (`#68`, PR #96)

Fresh state starts at `0%` (`completedNodes: []`, `nodeEvidence: {}`) with no endowed or auto-re-added `node-ai`. `nodeEvidence` maps each verified source strictly 1-to-1 to its own Voyage node (`mcp-handshake` -> `node-ai`, `github-oauth` -> `node-github`, `cloudflare-oauth` -> `node-cloudflare`, `live-publish` -> `node-live`, `adventures-verified` -> `node-adventures`) with full timezone-offset ISO-8601 rollover validation. Attaching an existing Worker URL clears stale `node-live` evidence when the target changes and awards zero nodes; legacy false-100% snapshots quarantine unverified claims into `legacyClaimedNodes`.

## Isolated Atomic Per-Site Persistence (`#70`, PR #99)

`apps/desktop-linux/src-tauri/src/state.rs` replaces direct global `harbor-state.json` writes with pure-std `write_atomic` (`0o700`/`0o600` Unix modes, same-directory temp file, `sync_all`, atomic `rename`, symlink and traversal refusal) and `ProfileStore` (`profiles/<site_id>.json` capped at 128 KB plus atomic `profiles-index.json`, schema v3). Legacy global state migrates idempotently with unverified nodes quarantined into `legacyClaimedNodes`, and `desktop-bridge.entry.ts` isolates site switches with `switchGen` and FIFO `persistChain` guards.

## Zero-Cost Snapshot Persistence

Public exports write `.webseidon/harbor.json` (`schemaVersion: 2`) with zero external database costs, telemetry, or private `nodeEvidence` receipts.
