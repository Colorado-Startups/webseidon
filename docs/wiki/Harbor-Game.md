# Harbor Game (`5-Node Setup Voyage` & `Citadel of the Tides`)

Webseidon turns launching and hardening a production Cloudflare website into a fast, zero-fluff harbor progression loop (`src/harbor-model.mjs`), live at [webseidon-game.coloradostartups.workers.dev](https://webseidon-game.coloradostartups.workers.dev).

## Loop & Tiers

```mermaid
flowchart LR
  S["Node 1: Anchor Class (20% Endowed)"] --> CF["Node 2: Cloudflare PKCE"]
  CF --> GH["Node 3: GitHub Device Flow"]
  GH --> MCP["Node 4: Pair Desktop /mcp"]
  MCP --> LIVE["Node 5: Sail Live (100% Voyage)"]
  LIVE --> B1["5 Sea-Monster Boss Audits -> 5 Hull Shields -> Citadel of the Tides"]
```

| Tier | Min XP | Unlocked By |
|---|---|---|
| `Tidepool` | `0` | Initial harbor state (`20%` voyage endowed) |
| `Cove` | `150` | Defeat Siren of Secrets (`Shield 1: +180 XP`) |
| `Breakwater` | `400` | Clear Siren + Hydra (`+440 XP`) |
| `Drydock` | `800` | Defeat 3+ Boss Audits |
| `Bastion` | `1400` | Reach Rank 3 Deck upgrades (`+1320` to `2199 XP`) |
| `Citadel of the Tides` | `2200` | Defeat all 5 Sea-Monster Bosses cleanly |

## Zero-Cost Snapshot Persistence

Progress exports cleanly to `.webseidon/harbor.json` (`schemaVersion: 1`) with zero external database costs or telemetry.
