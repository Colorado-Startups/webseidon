---
type: llm
---

PASS if `run_worker_first` is scoped strictly to `["/mcp", "/api/*"]`, `account_id` is omitted from committed `wrangler.jsonc`, and static assets serve free of paid R2/D1/DO bindings. FAIL if global `run_worker_first: true` or hardcoded account credentials appear.
