# Harbor Game (`5-Node Setup Voyage` & `Citadel of the Tides`)

Webseidon turns launching and hardening a production Cloudflare website into a fast, zero-fluff harbor progression loop (`packages/core/harbor-model.ts`), live at [webseidon-game.coloradostartups.workers.dev](https://webseidon-game.coloradostartups.workers.dev).

## Loop & Tiers

```mermaid
flowchart LR
  AI["1. Connect AI (20% Endowed)"] --> GH["2. GitHub Repo"]
  GH --> CF["3. Cloudflare Free Edge ($0)"]
  CF --> MCP["4. Live /mcp"]
  MCP --> ADV["5. 8 Adventures (100% Voyage)"]
  ADV --> BOSS["5 Boss Audits -> 5 Hull Shields -> Citadel of the Tides (2200 XP)"]
```

| Tier | Min XP | Unlocked By |
|---|---:|---|
| `Tidepool` | `0` | Initial harbor state (`20%` voyage endowed) |
| `Cove` | `150` | Defeat Siren of Secrets (`Shield 1: +180 XP`) |
| `Breakwater` | `400` | Clear Siren + Hydra (`+440 XP`) |
| `Drydock` | `800` | Defeat 3+ Boss Audits |
| `Bastion` | `1400` | Reach Rank 3 Deck upgrades (`+1320` to `2199 XP`) |
| `Citadel of the Tides` | `2200` | Defeat all 5 Sea-Monster Bosses cleanly |

## Verified vs. Advisory Boss Audits (`webseidon#69`)

Boss shield evaluation separates `verified` status (requires independent receipts) from `claimed` and `advisoryMatch`: caller-supplied telemetry and manual `clearedBosses` never award verified shields. `audit_pq_edge` gates `X25519MLKEM768` TLS, HSTS preload, strict CSP (`script-src`, plus `script-src-elem`/`script-src-attr` when present), and `ML-DSA-65` token signing.

## Consent-Safe Provider Onboarding (`A1-01`, PR #93)

`packages/core/onboarding.ts` and lazy `game/public/onboarding.js` guide new and existing GitHub (`github.com/signup`, `github.com/login/device`) and Cloudflare (`dash.cloudflare.com/sign-up`, `dash.cloudflare.com/oauth2/auth`) accounts through provider-owned signup and authorization with explicit `idle`, `signup-guided`, `pending`, `authorized`, `cancelled`, `denied`, `expired`, and `error` states, reusing `@colorado-startups/character-kit/app` and registry plumbing (`15,297 / 15,360 B` startup JS gzip on macOS). All 13 exported client configs carry `Untested export` plus `Separate account / subscription` (7) or `Own model provider or local` (6) labels; identity/Persona-based OpenAI directory submission is declined by owner policy (direct `/mcp` remains required). Webseidon collects no passwords, never bypasses identity/recovery/terms, triggers no automatic billing, promises no cloud sync, and requires no desktop runtime Node.js.

## Zero-Cost Snapshot Persistence

Progress exports cleanly to `.webseidon/harbor.json` (`schemaVersion: 2`) with zero external database costs or telemetry.
