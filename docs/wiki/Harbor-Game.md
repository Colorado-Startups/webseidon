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

## Zero-Cost Snapshot Persistence

Progress exports cleanly to `.webseidon/harbor.json` (`schemaVersion: 2`) with zero external database costs or telemetry.
