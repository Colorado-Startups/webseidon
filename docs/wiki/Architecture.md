# Architecture

## Stackable Colorado Startups Ecosystem

```mermaid
flowchart TD
  B["Colorado-Startups/brand (Tokens, #001970 Navy Floor)"] --> W["Colorado-Startups/website (/webseidon-app/, /agents/)"]
  B --> WEB["Colorado-Startups/webseidon (Apache-2.0 Engine, Starter, /mcp, Linux App)"]
  WEB --> APP["Planned Mac/MS companion: $99.99 one-time US base target; portal tiers unverified"]
  KIT["Colorado-Startups/character-kit (Shared native shell + build workflows)"] --> APP
```

Webseidon sits alongside **Legallas** (legal docs), **Guildalf** (community), and **Linken** (LinkedIn workflow) inside the Colorado Startups open-source and desktop store app suite.

| Repository | Visibility | Role |
|---|---|---|
| [`Colorado-Startups/webseidon`](https://github.com/Colorado-Startups/webseidon) | Public (`Apache-2.0`) | `12` skills, `23` evals, `packages/{core,mcp-worker,cli,map}`, `apps/desktop-linux`, Astro 7 starter, `/mcp` Worker, 3D Web Studio, Playwright fixtures, Bastion Process maps (`pack.json`, `maps/`), and telemetry |
| `Colorado-Startups/webseidon-app` | Private | Planned Tauri 2 Mac/Microsoft Store companion; `$99.99` one-time US base target, portal tiers unverified |
| [`Colorado-Startups/brand`](https://github.com/Colorado-Startups/brand) | Public | Canonical tokens, `#001970` navy floor, social card, and character registry |
| [`Colorado-Startups/website`](https://github.com/Colorado-Startups/website) | Public | Storefront `/webseidon-app/` (`noindex`) and Process consumer via `quality/config.json` |

## Single-Source Code & Sync Pipeline

```mermaid
flowchart LR
  CORE["packages/core/*.ts + packages/mcp-worker/*.ts"] -->|"npm run sync:core"| TARGETS["game/public/{harbor-model,mcp-handler}.mjs + starter/src/"]
  CLI["packages/cli/index.ts + tools/install.ts"] -->|"npm run build:bin"| BIN["bin/webseidon.js + bin/webseidon-install.js"]
  GAME["game/client/*.entry.ts"] -->|"npm run build:studio"| STUDIO["game/public/*.js + *.d.ts"]
```

Edit TypeScript sources first, then regenerate runtime targets.

## Connected AI Apps & Privacy

| Rule | Policy |
|---|---|
| Language Stack | Node 26 strict TypeScript (`tsc --noEmit`), Astro 7/CSS/HTML, and thin Linux Rust OS sandbox (`apps/desktop-linux/src-tauri` adopting `character-kit-core` + `tauri-plugin-character-kit` `4b79902d` with 10 native commands in `build.rs`: `auth_session_status`, `gh_check_permissions`, `cf_deploy_site`, `cf_rollback_site`, `gh_create_and_seed_repo`, `harbor_state_load`, `harbor_state_save`, `harbor_profile_load`, `harbor_profile_save`, `harbor_profiles_list`) |
| AI Connections | Configs generated from `packages/core/clients.ts` + `server.json` (`io.github.Colorado-Startups/webseidon`); supports AI apps like Hermes, OpenCode, and Devin |
| Privacy | Requests go only to your connected AI app and Worker; blocked domains use `isBlockedPrcDomain()` (`tests/repo-gates.test.ts`). |
| OSS vs Store Split | Free Linux (`.AppImage` / `.deb`) + CLI live here; planned Mac/Microsoft Store wrapper lives in `webseidon-app`, with `$99.99` one-time US base target and portal tiers unverified |
