# Agent Instructions

```mermaid
flowchart LR
  H["git config core.hooksPath .githooks"] --> B["Branch off main"] --> E["Edit code + visual docs"] --> T["npm test + ts checks"] --> C["git commit -s"] --> P["PR to main"]
```

| # | Rule | Enforcement |
|---|---|---|
| 1 | Configure `.githooks` once per clone | [`.githooks/`](.githooks/) |
| 2 | Never push directly to `main`, force-push, or pass `--no-verify` | [`.githooks/pre-commit`](.githooks/pre-commit) |
| 3 | Zero em dashes and zero spaced en dashes | [`tools/check_dashes.ts`](tools/check_dashes.ts) |
| 4 | Light-only Brand palette (darkest color `#001970`, zero black/near-black) | [`templates/design/DESIGN.md`](templates/design/DESIGN.md) |
| 5 | Zero secrets, zero emails, zero home paths | [`tools/export_public.ts`](tools/export_public.ts) |
| 6 | Disclose AI-generated art and agent assistance | [`NOTICE`](NOTICE) |
| 7 | Track features in Board #28, bugs in Issues, and handoffs in Wiki | [Board #28](https://github.com/orgs/Colorado-Startups/projects/28) · [`docs/wiki/Home.md`](docs/wiki/Home.md) |
| 8 | Install locked dependencies inside each worktree before generating artifacts; parent dependencies produce path-dependent bundle comments | `npm ci --ignore-scripts`; regenerate with `npm run sync:core`, `npm run build:bin`, `node tools/build-studio.ts`; run `npm test` |
| 9 | Public MCP defaults expose only site name, origin and class; saved owner, progress, telemetry and history stay private | [`tests/site-context.test.ts`](tests/site-context.test.ts) |
| 10 | Keep `starter/package-lock.json` canonical and verify it survives packing; site generation changes only root package names, not dependency resolution | Set `WEBSEIDON_VERIFY_STARTER=1` and run `node --test --test-name-pattern="published tarball contains" tests/cli.test.ts` for a clean packed-site install/build with an unchanged lock |
