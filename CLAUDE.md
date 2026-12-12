# Webseidon Repository Instructions

`CLAUDE.md` is canonical for agent work in `Colorado-Startups/webseidon`. If `AGENTS.md` differs, update `AGENTS.md` in the same PR.

- **Character**: Webseidon (`web-SY-dun`), Colorado Startups' website-building AI harbor warden (`Colorado-Startups/webseidon`), with companion store app in private `Colorado-Startups/webseidon-pro`.
- **Verification**:
  - `npm test`
  - `node tools/check_dashes.ts`
  - `node tools/check_plugin.ts --self-test && node tools/check_plugin.ts`
  - `node tools/export_public.ts --self-test`
  - `node templates/hooks/guards.mts --self-test`
  - `node tests/engine.ts`
- **Generators & Packaging**:
  - `npm run sync:core` (syncs shared models into `game/`, `starter/`)
  - `npm run build:studio` (builds `game/client/*.entry.ts` into `game/public/`)
  - `npm run build:bin` (builds `bin/webseidon.js` and `bin/webseidon-install.js`)
  - `node tools/package-directories.ts --openai-zip` (builds 13-client configs + `webseidon-openai-plugin.zip`)
- **Cloudflare Cost Guardrail**: Starter and Harbor `wrangler.jsonc` keep `"run_worker_first": ["/mcp", "/api/*"]` (never `true`) and omit R2/D1/billing bindings by default so `$0` No-Card Free Tier works cleanly.
- **Agent Handoff**: See [Project Board #28](https://github.com/orgs/Colorado-Startups/projects/28), [Issues](https://github.com/Colorado-Startups/webseidon/issues), and [Wiki](https://github.com/Colorado-Startups/webseidon/wiki) (`docs/wiki/`).
