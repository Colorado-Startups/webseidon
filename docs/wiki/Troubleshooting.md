# Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Dash check failed` | Em dash (`\u2014`) or spaced en dash (` \u2013 `) added to docs or code | Replace with commas, colons, or parens and re-run `python3 -I tools/check_dashes.py` |
| Static assets return CSP error | Inline `<script>` or external origin added | Move script to `/app.js` or static ES module and keep `script-src 'self'` |
| `webseidon.glb` blocked by dark-texel check | Re-exported texture below `#001970` | Grade `baseColorTexture` via `Brand/tools/navy_point.py` before packing GLB |
| Worker hits free quota early | `run_worker_first` set to `true` globally | Restrict `run_worker_first` strictly to `["/mcp", "/api/*"]` |
