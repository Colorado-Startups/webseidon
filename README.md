# Webseidon (`web-SY-dun`)

[![Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-005DE0.svg)](LICENSE)
[![Cloudflare Free Edge](https://img.shields.io/badge/Cloudflare-%240%20Workers%20%2B%20Assets-001970.svg)](docs/wiki/Cloudflare-Edge.md)
[![Brand Navy Gate](https://img.shields.io/badge/Brand%20Floor-%23001970%20Light%20Only-C3002F.svg)](templates/design/DESIGN.md)

![Webseidon Banner](docs/webseidon-banner.png)

Open-source website-building AI harbor warden for **Colorado Startups**: Astro 7 static starter, Remote Streamable HTTP `/mcp` Worker, **5-Node Setup Voyage**, and **Citadel of the Tides** 3D Harbor game. Companion desktop store app (`$99` Mac App Store & Microsoft Store) ships from private `Colorado-Startups/webseidon-pro` ([listing preview](https://coloradostartups.org/webseidon-app/)).

## End-to-End Architecture

```mermaid
flowchart LR
  C["1. Anchor Class (20% Endowed)"] --> CF["2. Cloudflare PKCE ($0 Free Edge)"]
  CF --> GH["3. GitHub Device Flow"]
  GH --> MCP["4. Pair Desktop AI via /mcp"]
  MCP --> BOSS["5. Defeat 5 Boss Audits (Shields 1..5)"]
  BOSS --> CIT["Citadel of the Tides (2200 XP)"]
```

## Colorado Startups Character Stack

| Character | Domain | Public Repo (Apache-2.0) | Store App (Private) | Status |
|---|---|---|---|---|
| **Claudius** | Core engineering helper | `Colorado-Startups/claudius` | - | Live |
| **Linken** | LinkedIn growth engine | [`Colorado-Startups/linken`](https://github.com/Colorado-Startups/linken) | `linken-pro` | Live |
| **Legallas** | Legal startup helper | `Colorado-Startups/legallas` | `legallas-pro` | In build |
| **Webseidon** | Website + Edge + `/mcp` | [`Colorado-Startups/webseidon`](https://github.com/Colorado-Startups/webseidon) | `webseidon-pro` (`Webseidon App`) | **v1 Shipping** |

## Harbor Progression & Boss Audits

| Guard | Hull Shield | XP | Verification Rule |
|---|---|---|---|
| **Siren of Secrets** | `Shield 1: Clean Hull` | `+180` | Zero leaks, zero inline `<script>`, strict CSP (`script-src 'self'`) |
| **Hydra of Bloat** | `Shield 2: Lean Rig` | `+260` | Startup JS `<= 15 KB` and optimized WebP/AVIF media |
| **Kraken of Drift** | `Shield 3: Zero-Card Edge` | `+320` | `run_worker_first` scoped to `["/mcp", "/api/*"]` on `$0` Free Workers |
| **Leviathan of Lag** | `Shield 4: Navy Beacon` | `+560` | `CLS <= 0.1`, Lighthouse `>= 95`, `#001970` light-first palette |
| **Phantom of the Fog** | `Shield 5: Open Chart` | `+880` | Sitemap live, custom domain verified, zero stale links |

## Quickstart & Verification

```bash
# Install Claude / Antigravity skills
/plugin marketplace add Colorado-Startups/webseidon
/plugin install webseidon@webseidon

# Run pure Harbor engine, /mcp Worker, GLB, and repo gate tests
node --test tests/*.test.mjs templates/overlay/overlay.test.mjs
python3 -I tools/check_dashes.py
python3 -I tools/check_plugin.py --self-test && python3 -I tools/check_plugin.py
```

- **Roadmap & Issues**: [Webseidon Project Board #28](https://github.com/orgs/Colorado-Startups/projects/28) and [Issues](https://github.com/Colorado-Startups/webseidon/issues)
- **Visual Wiki**: [Webseidon Wiki](https://github.com/Colorado-Startups/webseidon/wiki) (`docs/wiki/`)
- **Provenance & Marks**: [NOTICE](NOTICE) and [TRADEMARKS.md](TRADEMARKS.md)
