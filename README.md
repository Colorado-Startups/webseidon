# Webseidon (`web-SY-dun`)

[![Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-005DE0.svg)](LICENSE)
[![Live Harbor Game](https://img.shields.io/badge/Live%20Game-webseidon--game.workers.dev-005DE0.svg)](https://webseidon-game.coloradostartups.workers.dev)
[![Cloudflare Free Edge](https://img.shields.io/badge/Cloudflare-%240%20Workers%20%2B%20Assets-001970.svg)](docs/wiki/Cloudflare-Edge.md)
[![Brand Navy Gate](https://img.shields.io/badge/Brand%20Floor-%23001970%20Light%20Only-C3002F.svg)](templates/design/DESIGN.md)

![Webseidon Banner](docs/webseidon-banner.png)

![Webseidon Autonomous Crafting Loop](docs/webseidon-workflow.svg)

Open-source AI-powered **Hero Agent** (website-building harbor warden) for **Colorado Startups**: connect the AI apps you already use (like Hermes, OpenCode, and Devin) to build and ship static sites on Cloudflare Free Edge. Planned companion store app: [Webseidon App](https://coloradostartups.org/webseidon-app/).

> Webseidon is an open-source Hero Agent from Colorado Startups. It runs in your own AI tool and can make mistakes, so inspect its previews and review Cloudflare or DNS changes before shipping ([`Colorado-Startups/brand@v6.1.0`](https://github.com/Colorado-Startups/brand/releases/tag/v6.1.0), Decisions 147 and 151 to 154; [`61797e5`](https://github.com/Colorado-Startups/brand/commit/61797e565d68f7ef5d9a32f456411a9963139d07), Decisions 155 and 156; docs head [`f52e518`](https://github.com/Colorado-Startups/brand/commit/f52e51812b95cf82a4bac42d84e92ac3d1a900e5)).

## End-to-End Architecture

```mermaid
flowchart LR
  AI["1. Connect Your AI (Optional)"] --> GH["2. GitHub Repo (Device Flow)"]
  GH --> CF["3. Cloudflare Free Edge ($0 PKCE)"]
  CF --> MCP["4. Live /mcp & 8 Adventures"]
  MCP --> BOSS["5. Defeat 5 Boss Audits (Shields 1..5)"]
  BOSS --> CIT["Citadel of the Tides (2200 XP)"]
```

## Colorado Startups Character Stack

| Component | Domain | Public Repo / Package (Apache-2.0) | Status |
|---|---|---|---|
| **Character Kit** | Shared AI registry, `/mcp` Worker, packaging | [`@colorado-startups/character-kit`](https://github.com/Colorado-Startups/character-kit) | `^1.1.3` Live |
| **Linken** | LinkedIn growth engine | [`Colorado-Startups/linken`](https://github.com/Colorado-Startups/linken) | Live |
| **Legallas** | Legal startup helper | [`Colorado-Startups/legallas`](https://github.com/Colorado-Startups/legallas) | In build |
| **Webseidon** | Website + Edge + `/mcp` | [`Colorado-Startups/webseidon`](https://github.com/Colorado-Startups/webseidon) | **v2.0.0 Live** |

## Live Surfaces & Directory Status

| Surface | Status | Link |
|---|---|---|
| **3D Web Studio (`webseidon-game`)** | Live (`v2.0.0`, `HTTP 200`) | [`webseidon-game.coloradostartups.workers.dev`](https://webseidon-game.coloradostartups.workers.dev) |
| **Official MCP Registry** | Live (`v2.0.0`, `active`) | [`io.github.Colorado-Startups/webseidon`](https://registry.modelcontextprotocol.io/v0/servers?search=Colorado-Startups%2Fwebseidon) |
| **Free Linux Desktop (`v1.0.0`)** | `.AppImage`, `.deb`, `SHA256SUMS` | [`Colorado-Startups/webseidon/releases`](https://github.com/Colorado-Startups/webseidon/releases) |
| **Claude Connectors Directory** | `Webseidon` (`In review`) | [`claude.ai/directory/manage/webseidon`](https://claude.ai/directory/manage/webseidon) |
| **npm Scope** | `@colorado-startups/character-kit` (`^1.1.3`) live | [`npmjs.com/org/colorado-startups`](https://www.npmjs.com/org/colorado-startups) |
| **OpenAI Directory** | Declined by owner policy (identity/Persona verification refused); direct `/mcp` remains required | `node tools/package-directories.ts --openai-zip` |

## Harbor Progression & Boss Audits

| Guard | Hull Shield | XP | Verification Rule |
|---|---|---|---|
| **Siren of Secrets** | `Shield 1: Clean Hull` | `+180` | Zero leaks, zero inline `<script>`, strict CSP (`script-src 'self'`) |
| **Hydra of Bloat** | `Shield 2: Lean Rig` | `+260` | Startup JS `<= 15 KB` and optimized WebP/AVIF media |
| **Kraken of Drift** | `Shield 3: Zero-Card Edge` | `+320` | `run_worker_first` scoped to `["/mcp", "/api/*"]` on `$0` Free Workers |
| **Leviathan of Lag** | `Shield 4: Navy Beacon` | `+560` | `CLS <= 0.1`, Lighthouse `>= 95`, `#001970` light-first palette |
| **Phantom of the Fog** | `Shield 5: Open Chart` | `+880` | Sitemap live, custom domain verified, zero stale links |

> Boss shield verification (`webseidon#69`, PR #91): `audit_pq_edge` checks `X25519MLKEM768` TLS, HSTS preload, strict CSP (`script-src`, plus `script-src-elem`/`script-src-attr` when present), and `ML-DSA-65` token signing. Caller-supplied telemetry and manual claims are advisory-only and never award verified shields.

![Webseidon Quality, Speed, and Consumption Budgets](docs/webseidon-architecture.svg)

## Quickstart & Verification

```bash
# Install Claude / Antigravity skills
/plugin marketplace add Colorado-Startups/webseidon
/plugin install webseidon@webseidon

# Or install skills via install.ts; pair /mcp across Antigravity, Claude Desktop, VS Code, Cursor, OpenCode, Zed, Goose
node tools/install.ts --dry-run

# Sync generated bundles and run unit, Harbor, starter MCP, and security gates
npm run sync:core && npm run build:studio && npm run build:bin
npm test
node tools/check_plugin.ts --self-test && node tools/check_plugin.ts
npm run test:engine
```

## Starters, Quality, and Governance

| Resource | Covers | Link |
|---|---|---|
| Architecture & Spec | Twelve skills, `starter/`, `/mcp` Worker, Harbor game, CI & fixture gates | [docs/SPEC.md](docs/SPEC.md) |
| Threat Model | Node 26 strict TS checks, hook guards, scoped Workers, SHA-pinned workflows | [THREAT-MODEL.md](THREAT-MODEL.md) |
| 3D Harbor Game | Interactive 5-Node Voyage, Boss Audits, `webseidon.glb` viewer | [game/README.md](game/README.md) · [webseidon-game.coloradostartups.workers.dev](https://webseidon-game.coloradostartups.workers.dev) |
| Starters Index | Design tokens, page roles, PR form, CSP, hooks, Playwright & Quality starters | [templates/README.md](templates/README.md) |
| Token & Style Starter | Light-only Brand Navy floor (`#001970`), typography scale, motion cap | [templates/design/README.md](templates/design/README.md) |
| Playwright Specs | Budget, same-origin, pausable motion, and words lint suites | [templates/tests/README.md](templates/tests/README.md) |
| Claude Guard Hooks | Generated-file protection, safe git staging, deploy prompts | [templates/hooks/README.md](templates/hooks/README.md) |
| Build CSP & Overlay | Deterministic SHA-256 script hashes & synthetic fixture overlays | [templates/csp/README.md](templates/csp/README.md) · [templates/overlay/README.md](templates/overlay/README.md) |
| Quality & Process Packs | Six-tab scorecard, 4 Bastion Process maps (`media`, `stage`, `reveal`, `open`) | [templates/quality/README.md](templates/quality/README.md) · [templates/process/README.md](templates/process/README.md) · [maps/README.md](maps/README.md) |
| Board & Visual Wiki Starters | Copyable Project v2 board & Mermaid Wiki Home templates (`templates/`) | [templates/board-template/README.md](templates/board-template/README.md) · [templates/wiki-starter/README.md](templates/wiki-starter/README.md) |
| `@colorado-startups/webseidon` CLI | `webseidon create my-site --url https://your-site.example.org` generates a static-only Astro/Worker site; add `--with-auth` (`main`, PR #88 + WS-2 PR #91) for opt-in D1 join, `/login/`, and 6-tab `/account/` portal with `webcrypto_modern_algorithms`, HSTS preload, Passkeys (`COSE -49/-48/-50` + `EdDSA`/`ES256`), ML-KEM-768 TOTP with local SVG QR and 10 recovery codes, and `audit_pq_edge`; `init` remains state-only. Run `npm install`, `npm run build`, then `npm run preview` inside it. Pair 13+ AI clients and build ZIPs | [`packages/cli/index.ts`](packages/cli/index.ts) |
| Free Linux Desktop App | Apache-2.0 Tauri 2 `.AppImage` & `.deb` (`ubuntu-22.04`) | [`apps/desktop-linux/README.md`](apps/desktop-linux/README.md) · [Releases](https://github.com/Colorado-Startups/webseidon/releases) |
| Live Telemetry | Public Quality, Speed, Consumption, and Process pages | [`colorado-startups.github.io/webseidon/`](https://colorado-startups.github.io/webseidon/) |

- **Roadmap & Issues**: [Webseidon Project Board #28](https://github.com/orgs/Colorado-Startups/projects/28) and [Issues](https://github.com/Colorado-Startups/webseidon/issues)
- **Visual Wiki**: [Webseidon Wiki](https://github.com/Colorado-Startups/webseidon/wiki) (`docs/wiki/`)
- **Governance & Marks**: [GOVERNANCE.md](GOVERNANCE.md), [SUPPORT.md](SUPPORT.md), [NOTICE](NOTICE), and [TRADEMARKS.md](TRADEMARKS.md)
