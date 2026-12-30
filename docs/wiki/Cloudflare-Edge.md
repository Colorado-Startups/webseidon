# Cloudflare Edge (`$0` No-Card Free Tier)

Webseidon deploys on Cloudflare Workers + Static Assets without requiring R2 or a credit card in Phase 1.

| Setting | Value | Why |
|---|---|---|
| `assets.run_worker_first` | `["/mcp", "/api/*"]` | Static HTML, CSS, images, and `webseidon.glb` serve free with zero Worker invocations |
| OAuth scope (App) | `account-settings.read workers-scripts.admin` | Lists accounts and deploys Workers + asset sessions without triggering R2 billing checks |
| CI deploy (`deploy-game.yml`) | Scoped Account API Token (`Workers Scripts: Edit`, `Account Settings: Read`, 90d) | Publishes [`webseidon-game.coloradostartups.workers.dev`](https://webseidon-game.coloradostartups.workers.dev) with `$0.00` billable spend |
| Fetch timeouts | `AbortController` `<= 10s` | Protects Free Worker CPU ceiling (`10 ms` per invocation) |
| `compatibility_flags` (`starter/wrangler.jsonc`) | `["webcrypto_modern_algorithms"]` | Enables native Workers WebCrypto `ML-DSA-65` and `ML-KEM-768` in `starter/` (not set in `game/wrangler.jsonc`) with zero WASM or custom lattice fallback |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Enforced identically in `starter/public/_headers`, `starter/auth/public/_headers`, and Worker responses (`/mcp`, `/api/*`) |
| Response headers | `metadata.assets.config._headers` (Direct Upload) + Worker wrapper | Excludes `/_headers` from the static asset manifest and emits UTF-8 rules verbatim via Cloudflare's Direct Upload config so strict CSP (`script-src 'self'`) and HSTS apply cleanly on both static and `/mcp` paths (`#67`, PR #101) |
| Source-bound publishing & rollback | `webseidon pack-artifact` + `cf_deploy_site` + `cf_rollback_site` | Replaces placeholder HTML/Worker uploads with canonical SHA-256 `PublishArtifact` verification, pre/post-approval GitHub branch HEAD and overwrite TOCTOU checks, and per-account atomic 5-record rollback history (`deployments/<account>/<script>.json`); live authorized acceptance remains open on `#67` |
