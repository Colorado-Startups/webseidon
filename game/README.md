# Webseidon Game (`game/`)

Playable 3D Citadel of the Tides Harbor game powered by **Webseidon** (`web-SY-dun`), turning website creation into interactive quests across desktop apps, GitHub, and Cloudflare ([Issue #35](https://github.com/Colorado-Startups/webseidon/issues/35)). Sibling tools **Git Crafter**, **Compute Crafter**, and **Cloudflare Crafter** remain separate dedicated setup games in their own repos.

```mermaid
flowchart LR
  DA["Desktop App: Antigravity, OpenCode, Claude, Goose, Ollama"] --> UI["game/public: Webseidon 3D Quest UI"]
  UI --> W["game/src/worker.js: /api/quests & strict CSP"]
  W --> GH["GitHub Repo: starters, Playwright tests, scoreboards"]
  W --> CF["Cloudflare Workers & R2 GLB storage"]
```

| File | Role | Target |
|---|---|---|
| `wrangler.jsonc` | Cloudflare Workers static assets + observability config | Runs `npx wrangler dev` or `wrangler deploy` |
| `src/worker.js` | Stateless quest/blueprint API with strict `'self'` CSP headers | `< 10 ms` edge handler |
| `public/quests.js` | Shared quest definitions, Q/S/C trident scoring, and setup blueprints | Imported by Worker, browser UI, and `tests/game.test.mjs` |
| `public/index.html` + `app.js` + `glb-viewer.js` | Lazy WebGL glTF 3D stage (`/assets/webseidon.glb`), `Pause motion` toggle, and local `.glb` inspector | `< 15 KB` start-up JS, zero external origins |

## Local Preview and Cloudflare Deploy

| Step | Command | Purpose |
|---|---|---|
| 1 Verify | `node --test tests/game.test.mjs` | Verifies quest math, Worker routes, CSP headers, `webseidon.glb` budget, and offline HTML gates |
| 2 Preview | `npx wrangler dev --config game/wrangler.jsonc` | Runs the Worker and static assets on a local preview port |
| 3 3D asset | Serves optimized `game/public/assets/webseidon.glb` (`~1.05 MB`, `15,918` tris) or inspects any dropped `.glb` locally | Stays under the `25,000`-triangle WebGL budget cleanly without bloating starters |
| 4 Deploy | `npx wrangler deploy --config game/wrangler.jsonc` | Ships the live Worker after picking the target Cloudflare account |

`plugin/` and `templates/` stay generic and brand-neutral ([NOTICE](../NOTICE)).
