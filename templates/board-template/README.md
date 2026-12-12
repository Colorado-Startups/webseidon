# Project Board Template

Visual-first GitHub Project v2 starter for customer website repositories (`Todo`, `In Progress`, `Blocked`, `Done`) with priority labels (`P0`, `P1`, `P2`, `P3`) and issue categories (`bug`, `feature`, `seo`, `aeo`, `security`).

```mermaid
flowchart LR
  I["Issue created (bug / feature)"] --> B["Backlog / Todo"] --> P["In Progress (Branch + Draft PR)"] --> R["Review (AI + CI)"] --> D["Done (Merged + Live)"]
```

## Setup

1. Copy [`project-board.json`](project-board.json) via `node tools/install.ts --scaffold <site> --starters boardTemplate` (or `npx webseidon init`).
2. Create a repo-linked GitHub Project Board with columns matching `columns` and labels matching `labels`.
3. Link every pull request with `Closes #<issue>` so cards transition cleanly.
