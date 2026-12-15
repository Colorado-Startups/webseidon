# Architecture

## Stackable Colorado Startups Ecosystem

Webseidon sits alongside **Legallas** (legal docs), **Guildalf** (community), and **Linken** (LinkedIn workflow) inside the Colorado Startups open-source and desktop store app suite.

```mermaid
flowchart TD
  B["Colorado-Startups/brand (Tokens, #001970 Navy Floor)"] --> W["Colorado-Startups/website (/webseidon-app/, /agents/)"]
  B --> WEB["Colorado-Startups/webseidon (Apache-2.0 Engine, Starter, /mcp, Linux App)"]
  WEB --> PRO["Colorado-Startups/webseidon-app (Private Tauri 2 $99 Mac & MS Store App)"]
  LP["Colorado-Startups/linken-pro (Shared store-build.yml CI)"] --> PRO
  WPRV["Colorado-Startups/website-private (DNS & OAuth Ops Records)"] --> W
```

| Repository | Visibility | Role |
|---|---|---|
| [`Colorado-Startups/webseidon`](https://github.com/Colorado-Startups/webseidon) | Public (`Apache-2.0`) | `12` skills, `23` evals, `packages/{core,mcp-worker,cli,map,copy}`, `apps/desktop-linux`, Astro 7 starter, `/mcp` Worker, 3D Web Studio, Playwright fixtures, Bastion Process maps (`pack.json`, `maps/`), and telemetry |
| `Colorado-Startups/webseidon-app` | Private | Tauri 2 store app (`org.coloradostartups.webseidonapp`) for `$99` Mac App Store & Microsoft Store |
| [`Colorado-Startups/brand`](https://github.com/Colorado-Startups/brand) | Public | Canonical tokens, `#001970` navy floor, social card, and character registry |
| [`Colorado-Startups/website`](https://github.com/Colorado-Startups/website) | Public | Storefront `/webseidon-app/` (`noindex`) and Process consumer via `quality/config.json` |

## Single-Source Code & Sync Pipeline

Edit TypeScript sources first, then regenerate runtime targets:

```mermaid
flowchart LR
  CORE["packages/core/*.ts + packages/mcp-worker/*.ts"] -->|"npm run sync:core"| TARGETS["game/public/{harbor-model,mcp-handler}.mjs + starter/src/"]
  CLI["packages/cli/index.ts + tools/install.ts"] -->|"npm run build:bin"| BIN["bin/webseidon.js + bin/webseidon-install.js"]
  GAME["game/client/*.entry.ts"] -->|"npm run build:studio"| STUDIO["game/public/*.js + *.d.ts"]
```

## 13-Surface AI Distribution & Policies

| Rule | Policy |
|---|---|
| Language Stack | Node 26 strict TypeScript (`tsc --noEmit`), Astro 7/CSS/HTML, and thin Linux Rust OS sandbox (`apps/desktop-linux`) |
| AI Desktop Coverage | `13+` surfaces generated from `packages/core/clients.ts` + `server.json` (`io.github.Colorado-Startups/webseidon`) |
| AI Sovereignty | ChatGPT/Codex and Grok Build supported; PRC-hosted models remain excluded (`tests/repo-gates.test.ts`) |
| OSS vs Store Split | Free Linux (`.AppImage` / `.deb`) + CLI live here; `$99` Mac/Microsoft Store delivery lives strictly in `webseidon-app` |
