# Architecture

## Stackable Colorado Startups Ecosystem

Webseidon sits alongside **Legallas** (legal docs) and **Linken** (LinkedIn workflow) inside the Colorado Startups open-source + desktop store app suite.

```mermaid
flowchart TD
  B["Colorado-Startups/brand (Tokens, Navy Floor, Social Card)"] --> W["Colorado-Startups/website (/webseidon-app/, /agents/)"]
  B --> WEB["Colorado-Startups/webseidon (Apache-2.0 Engine, Starter, /mcp, Harbor)"]
  WEB --> PRO["Colorado-Startups/webseidon-pro (Private Tauri 2 $99 Mac & MS Store App)"]
  LP["Colorado-Startups/linken-pro (Shared store-build.yml CI)"] --> PRO
  WPRV["Colorado-Startups/website-private (DNS & OAuth Ops Records)"] --> W
```

| Repository | Visibility | Role |
|---|---|---|
| [`Colorado-Startups/webseidon`](https://github.com/Colorado-Startups/webseidon) | Public (`Apache-2.0`) | 9 skills, 23 evals, CLI installer (`tools/install.mjs`), Astro starter, `/mcp` Worker, 3D Harbor game, Playwright fixture suite, Bastion Process maps pack (`pack.json`, `maps/`), and live telemetry (`colorado-startups.github.io/webseidon/`) |
| `Colorado-Startups/webseidon-pro` | Private | Tauri 2 desktop store app (`org.coloradostartups.webseidonapp`) for Mac App Store & Microsoft Store |
| [`Colorado-Startups/brand`](https://github.com/Colorado-Startups/brand) | Public | Canonical tokens, `#001970` navy floor, social card, and character registry |
| [`Colorado-Startups/website`](https://github.com/Colorado-Startups/website) | Public | Lists `/agents/` and `/webseidon-app/` storefront; consumes `maps/` via `quality/config.json` ([#8](https://github.com/Colorado-Startups/webseidon/pull/8), closes [#9](https://github.com/Colorado-Startups/webseidon/issues/9)) |

## Bastion Process Maps Pack (`pack.json`, `maps/`) & Quality Pages

`Colorado-Startups/webseidon` hosts the canonical website-domain Process pack (`pack.json`, `maps/media.json`, `maps/open.json`, `maps/reveal.json`, `maps/stage.json`), validated by `tests/pack-maps.test.mjs` and `tests/engine/pack.test.mjs`, pinned by `Colorado-Startups/website/quality/config.json`, and published with live Quality/Process telemetry on [GitHub Pages](https://colorado-startups.github.io/webseidon/).
