---
name: cloudflare-edge
description: Configure zero-dollar Cloudflare Workers with Static Assets and scoped run_worker_first for Webseidon sites.
---

# Cloudflare Edge ($0 No-Card Free Tier)

1. Use `account-settings.read workers-scripts.admin` OAuth scopes in Phase 1 (R2 and billing APIs require a verified card).
2. Always scope `assets.run_worker_first` strictly to `["/mcp", "/api/*"]`. Never set `run_worker_first: true` globally or static HTML/GLB requests burn Free 100k/day Worker quota.
3. Put security headers on static assets in `public/_headers` (`X-Content-Type-Options: nosniff`, `script-src 'self'`, `frame-ancestors 'none'`) and enforce identical headers inside Worker responses for `/mcp` and `/api/*`.
4. Cap all outbound Worker fetch calls with `AbortController` under 10s so Free 10ms CPU limits stay clear.
