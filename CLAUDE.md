# Webseidon Repository Instructions

`CLAUDE.md` is canonical for agent work in `Colorado-Startups/webseidon`. If `AGENTS.md` differs, update `AGENTS.md` in the same PR.

- **Character**: Webseidon (`web-SY-dun`), Colorado Startups' website-building AI harbor warden (`Colorado-Startups/webseidon`), with companion store app in private `Colorado-Startups/webseidon-pro`.
- **Verification**:
  - `node --test tests/*.test.mjs`
  - `python3 -I tools/check_dashes.py`
  - `python3 -I tools/check_plugin.py --self-test && python3 -I tools/check_plugin.py`
  - `python3 -I tools/export_public.py --self-test`
  - `python3 -I templates/hooks/guards.py --self-test`
- **Cloudflare Cost Guardrail**: Starter and Harbor `wrangler.jsonc` keep `"run_worker_first": ["/mcp", "/api/*"]` (never `true`) and omit R2/D1/billing bindings by default so `$0` No-Card Free Tier works cleanly.
