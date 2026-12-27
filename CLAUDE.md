# Webseidon Repository Instructions

| Contract | Working order |
|---|---|
| Authority | `CLAUDE.md` is canonical for agent work in `Colorado-Startups/webseidon`. If `AGENTS.md` differs, update both in the same PR |
| Execution and tracking | Follow [Autonomous execution and cleanup](AGENTS.md#autonomous-execution-and-cleanup): session-sized feature/improvement/refactor cards, bounded defect Issues, full-context consolidation, requirement transfer and exact-target deletion confirmation |
| Evidence | Required green CI precedes fresh independent exact-head review, protected squash merge and actual release verification. Respect explicit stop/hold instructions; rewritten tracking is not shipped capability |
| Worktree dependencies | Run `npm ci --ignore-scripts` inside each worktree before generation; parent dependencies can produce path-dependent bundles |
| Starter lock | Keep `starter/package-lock.json` canonical and packed; change only generated root names, not dependency resolution. Use the packed-consumer proof command in `AGENTS.md` |

- **Character**: Webseidon (`web-SY-dun`), Colorado Startups' open-source AI-powered Hero Agent (website-building harbor warden; Brand Decision 147, [`Colorado-Startups/brand@v5.10.0`](https://github.com/Colorado-Startups/brand/releases/tag/v5.10.0), `Colorado-Startups/webseidon`), with companion store app in private `Colorado-Startups/webseidon-app`.
- **Verification**:
  - `npm test`
  - `node tools/check_plugin.ts --self-test && node tools/check_plugin.ts`
  - `node tools/export_public.ts --self-test`
  - `node templates/hooks/guards.mts --self-test`
  - `node tests/engine.ts`
- **Generators & Packaging**:
  - `npm run sync:core` (syncs shared models into `game/`, `starter/`)
  - `npm run build:studio` (builds `game/client/*.entry.ts` into `game/public/`)
  - `npm run build:bin` (builds `bin/webseidon.js` and `bin/webseidon-install.js`)
  - `node tools/package-directories.ts --openai-zip` (builds client configs + `webseidon-openai-plugin.zip`)
- **Cloudflare Cost Guardrail**: Starter and Harbor `wrangler.jsonc` keep `"run_worker_first": ["/mcp", "/api/*"]` (never `true`) and omit R2/D1/billing bindings by default so `$0` No-Card Free Tier works cleanly.
- **Agent Handoff**: See [Project Board #28](https://github.com/orgs/Colorado-Startups/projects/28), [Issues](https://github.com/Colorado-Startups/webseidon/issues), and [Wiki](https://github.com/Colorado-Startups/webseidon/wiki) (`docs/wiki/`).
