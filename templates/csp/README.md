# Build-time CSP hashes

Replaces `'unsafe-inline'` in `script-src` with deterministic SHA-256 digests scanned from built HTML files. The scanner walks markup character by character without regular expressions over HTML tags.

```mermaid
flowchart LR
  B[Build site HTML] --> S[csp-hashes.mjs scans inline scripts]
  S --> J[csp-hashes.json committed]
  C[CI --check] --> H[Strict CSP headers with zero unsafe-inline]
```

| Command | Action | Use |
| --- | --- | --- |
| `node csp-hashes.mjs --dist dist --out src/data/csp-hashes.json` | Writes sorted unique SHA-256 digests | Run after your static build |
| `node csp-hashes.mjs --dist dist --out src/data/csp-hashes.json --check` | Exits 1 when digests drift from committed JSON | Run in CI to enforce parity |

| Rule | Why |
| --- | --- |
| Include `'strict-dynamic'` beside the digests when scripts load modules | Dynamic imports inherit trust without loosening inline script rules |
| Pair with `securitypolicyviolation` checks in Playwright | Catches blocked inline scripts on every built route before deploy |
