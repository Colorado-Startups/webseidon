# Webseidon Wiki (`Colorado-Startups/webseidon`)

![Webseidon banner](https://raw.githubusercontent.com/Colorado-Startups/webseidon/main/docs/webseidon-banner.png)

Visual handbook for **Webseidon** (`web-SY-dun`), the Apache-2.0 website-building AI harbor warden: Astro 7 starter, Remote Streamable HTTP `/mcp` Worker, **5-Node Setup Voyage**, **8 Adventures**, **5 Boss Audits**, **3D Web Studio**, and **Free Linux Desktop App**.

## Autonomous Agent Handoff

```mermaid
flowchart LR
  READ["1. Read Wiki Home + Architecture"] --> BOARD["2. Pick Top Card on Project Board #28 (P1 to P3)"]
  BOARD --> BUGS["3. Check Open Bugs in Issues Tab"]
  BUGS --> EDIT["4. Branch off main -> Edit packages/core or starter -> Sync & Test"]
  EDIT --> PR["5. PR + Fresh Review + CI -> Squash Merge + Update Wiki/Board"]
```

## Architecture at a Glance

```mermaid
flowchart LR
  U["Founder or Builder"] --> LINUX["Free Linux App (.AppImage / .deb · v1.0.0)"]
  U --> PRO["Webseidon App (Mac & MS Store)"]
  U --> CLI["@colorado-startups/webseidon CLI + Astro 7 Starter"]
  LINUX --> CF["Cloudflare Workers + Static Assets ($0 Free Tier)"]
  PRO --> CF
  CLI --> CF
  CF --> MCP["Remote Streamable HTTP /mcp + /llms.txt"]
  MCP --> AI["13+ Desktop & Cloud AI Clients"]
  CF --> GAME["3D Web Studio · 5 Voyage · 8 Adventures · 5 Boss Audits"]
```

## Live Surfaces (`2026-12-15`)

| Surface | Status | Link |
|---|---|---|
| **3D Web Studio (`webseidon-game`)** | Live (`v2.0.0`, `HTTP 200`) | [`webseidon-game.coloradostartups.workers.dev`](https://webseidon-game.coloradostartups.workers.dev) |
| **Official MCP Registry** | Live (`io.github.Colorado-Startups/webseidon`, `active`) | [`registry.modelcontextprotocol.io`](https://registry.modelcontextprotocol.io/v0/servers?search=Colorado-Startups%2Fwebseidon) |
| **Free Linux Desktop (`v1.0.0`)** | `.AppImage`, `.deb`, `SHA256SUMS` (`ubuntu-22.04`) | [`Colorado-Startups/webseidon/releases`](https://github.com/Colorado-Startups/webseidon/releases) |
| **Companion Store App** | Reserved (`9P6PWGXGTVGG`) · `noindex` preview · Store Portals On Hold (`2026-12-14`) | [`coloradostartups.org/webseidon-app/`](https://coloradostartups.org/webseidon-app/) |
| **OpenAI Plugins ZIP (`#38`)** | Done (`webseidon-openai-plugin.zip`, [Board #28](https://github.com/orgs/Colorado-Startups/projects/28)) | [`Colorado-Startups/webseidon`](https://github.com/Colorado-Startups/webseidon) |
| **Claude Connectors Directory (`#40`)** | Pending (`#40` org hold / needs changes check) | [`claude.ai/directory/manage/webseidon`](https://claude.ai/directory/manage/webseidon) |
| **npm Scope (`@colorado-startups`)** | `@colorado-startups/webseidon` OIDC bootstrap Done ([Board #28](https://github.com/orgs/Colorado-Startups/projects/28)) | [`npmjs.com/org/colorado-startups`](https://www.npmjs.com/org/colorado-startups) |
| **Character Kit Wave H (`v1.1.8`)** | Merged (`#50`, `1f4ce0e`): imports `/worker` & `/pack`, `1` shared MCP version set | [`Colorado-Startups/webseidon`](https://github.com/Colorado-Startups/webseidon) |
| **Quality & Process Telemetry** | Live (`pages.yml`) | [`colorado-startups.github.io/webseidon/`](https://colorado-startups.github.io/webseidon/) |

## Wiki Map

| Page | Covers |
|---|---|
| [Architecture](Architecture) | Monorepo `packages/{core,mcp-worker,cli}`, `apps/desktop-linux`, 13-surface MCP, and single-source sync |
| [Harbor Game](Harbor-Game) | AI-first 5-Node Setup Voyage (20% endowed), 8 Adventures, 5 Boss Audits, 6 Tiers, `.webseidon/harbor.json` (`v2`) |
| [Cloudflare Edge](Cloudflare-Edge) | `$0` No-Card Free Workers + Static Assets, scoped `run_worker_first`, CSP headers |
| [Starter and Remote MCP](Starter-MCP) | Astro 7 starter (`llms.txt`, `robots.txt.ts`), 7 `/mcp` tools, `server.json`, OpenAI ZIP packager |
| [Brand and AI Provenance](Brand-and-AI) | `#001970` ink floor, `webseidon.glb` provenance, zero em dashes, zero PRC defaults |
| [Troubleshooting](Troubleshooting) | Verify commands, `approve-*` ACLs, CSP blocks, GLB grading, and generated file sync |

## Priority Pickup Sequence ([Board #28](https://github.com/orgs/Colorado-Startups/projects/28) · [Issues](https://github.com/Colorado-Startups/webseidon/issues))

| Order | Priority | Target | Focus for Next Session |
|---:|:---:|---|---|
| `1` | `P2` | Claude Connectors Directory (`#40`) | Confirm `Webseidon` review decision; clear `Claudius` org hold if triggered |
| `2` | `P3` | Post-Launch Studio UX | Expand multi-site portfolio switcher and live Lighthouse telemetry cards |
