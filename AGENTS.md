# Agent Instructions

```mermaid
flowchart LR
  H["git config core.hooksPath .githooks"] --> B["Branch off main"] --> E["Edit code + visual docs"] --> T["node --test + Python checks"] --> C["git commit -s"] --> P["PR to main"]
```

| # | Rule | Enforcement |
|---|---|---|
| 1 | Configure `.githooks` once per clone | [`.githooks/`](.githooks/) |
| 2 | Never push directly to `main`, force-push, or pass `--no-verify` | [`.githooks/pre-commit`](.githooks/pre-commit) |
| 3 | Zero em dashes and zero spaced en dashes | [`tools/check_dashes.ts`](tools/check_dashes.ts) |
| 4 | Light-only Brand palette (darkest color `#001970`, zero black/near-black) | [`templates/design/DESIGN.md`](templates/design/DESIGN.md) |
| 5 | Zero secrets, zero emails, zero home paths | [`tools/export_public.ts`](tools/export_public.ts) |
| 6 | Disclose AI-generated art and agent assistance | [`NOTICE`](NOTICE) |
