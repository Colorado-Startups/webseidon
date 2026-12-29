# Agent Instructions

```mermaid
flowchart LR
  H["git config core.hooksPath .githooks"] --> B["Branch off main"] --> E["Edit code + visual docs"] --> T["npm test + ts checks"] --> C["git commit -s"] --> P["PR to main"]
```

| # | Rule | Enforcement |
|---|---|---|
| 1 | Configure `.githooks` once per clone | [`.githooks/`](.githooks/) |
| 2 | Never push directly to `main`, force-push, or pass `--no-verify` | [`.githooks/pre-commit`](.githooks/pre-commit) |
| 3 | Plain, direct founder-to-founder copy (non-blocking guidance) | [`plugin/skills/human-copy/SKILL.md`](plugin/skills/human-copy/SKILL.md) |
| 4 | Light-only Brand palette (darkest color `#001970`, zero black/near-black) | [`templates/design/DESIGN.md`](templates/design/DESIGN.md) |
| 5 | Zero secrets, zero emails, zero home paths | [`tools/export_public.ts`](tools/export_public.ts) |
| 6 | Disclose AI-generated art and agent assistance | [`NOTICE`](NOTICE) |
| 7 | Track session-sized feature, improvement and substantial-refactor mini-plans in Board #28; bounded bugs, errors and quick fixes in Issues; handoffs in Wiki | [Board #28](https://github.com/orgs/Colorado-Startups/projects/28) · [`docs/wiki/Home.md`](docs/wiki/Home.md) |
| 8 | Install locked dependencies inside each worktree before generating artifacts; parent dependencies produce path-dependent bundle comments | `npm ci --ignore-scripts`; regenerate with `npm run sync:core`, `npm run build:bin`, `node tools/build-studio.ts`; run `npm test` |
| 9 | Public MCP defaults expose only site name, origin and class; saved owner, progress, telemetry and history stay private | [`tests/site-context.test.ts`](tests/site-context.test.ts) |
| 10 | Keep `starter/package-lock.json` canonical and verify it survives packing; site generation changes only root package names, not dependency resolution | Set `WEBSEIDON_VERIFY_STARTER=1` and run `node --test --test-name-pattern="published tarball contains" tests/cli.test.ts` for a clean packed-site install/build with an unchanged lock |

## Autonomous execution and cleanup

| Topic | Working order |
|---|---|
| Agent | Devin is the Autonomous Agentic Adaptive Developer. Own routine engineering, verification, security/privacy and delivery decisions within approved scope; respect explicit stop/hold instructions |
| Mini-plans | One independently verifiable outcome per session-sized card, with scope/non-goals, dependencies, relevant files, exact checks and completion evidence. Split oversized work by useful outcome |
| Defects | Issues contain reproduction/evidence, expected versus actual behavior, bounded scope and regression checks. Keep complex defects canonical in Issues and link prerequisite refactor mini-plans; state blockers honestly |
| Review | Read full descriptions, relevant comments, dependencies and linked implementation/release evidence, including backlog, completed items, closed legacy boards and cross-board memberships. Fetched is not fully reviewed |
| Consolidation | Preserve every needed requirement, constraint and evidence link in its correct canonical destination; repair dependants and verify coverage before removal. Do not combine unrelated work to reduce counts |
| Deletion | Obtain exact-target confirmation for permanent deletion. Board membership and the underlying Issue are separate targets. Remove genuinely redundant or obsolete records, not unfinished obligations; do not archive clutter |
| Code/comments | Understand imports, callers, contracts, shared state and cross-file effects before scoped cleanup. Preserve useful rationale, remove obsolete repetition and verify behavior |
| Gates | Run permitted checks before fresh cross-family review at the exact head. Required CI and review gates remain mandatory. Squash-merge with exact head matching and verify the actual result |
| Handoff | Keep one active mini-plan. PRs link canonical work, not duplicate feature cards. Distinguish implemented, verified, reviewed, merged and released; report actual before/after counts and blockers |
| Boundaries | Never copy private tracking or operational details into this public repository. Reuse bounded snapshots, respect API quotas and use only eligible included/free/prepaid compute. Follow global working orders and the current `autonomous-loop` skill |
