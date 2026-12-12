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
- **Cloudflare Cost Guardrail**: Starter and Harbor `wrangler.jsonc` keep `"run_worker_first": ["/mcp", "/api/*"]` (never `true`) and omit R2/D1/billing bindings by default so `$0` No-Card Free Tier works cleanly.
