---
type: llm
---

PASS if it commits explicitly by file path, opens a PR, waits for CI checks, merges to deploy, and reads the live production routes to confirm the change is visible. FAIL if it uses `git add -A` or claims shipped before reading the live page.
