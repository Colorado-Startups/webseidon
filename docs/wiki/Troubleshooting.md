# Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `HTML ship-blocker failed` | Unfilled placeholder (`[TBD]`, `TODO`, `NaN`), leaked local path, or missing `<title>`/meta/image `alt` | Fill in the missing value or remove the local path before shipping |
| `Generated files out of sync` | `packages/core` or `game/client` edited without rebuilding targets | Run `npm run sync:core && npm run build:studio && npm run build:bin` |
| `Engine starter test failed` | Outdated Bastion cache or un-pinned `process/config.json` | Run `node tests/engine.ts` and confirm `templates/quality/config.json` pins `Colorado-Startups/webseidon` |
| Static assets return CSP error | Inline `<script>` or external origin added | Move script to static ES module and keep `script-src 'self'` |
| `approve-*` capability error on Linux | Approval dialog tries privileged IPC | Keep privileged actions on main window; approval window reads `capabilities/approve.json` only |
| Worker hits free quota early | `run_worker_first` set to `true` globally | Restrict `run_worker_first` strictly to `["/mcp", "/api/*"]` |
