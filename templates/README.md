# Lighthouse templates

Copyable starter templates, page guides, guards, Quality configs, and Process map starters for any site repository.

```mermaid
flowchart LR
  UP["Public engine & starters<br/>Colorado-Startups/webseidon"] -->|scaffold or copy| SITE["Customer site repository"]
  SITE -->|pages & tokens| ROLES["docs/page-roles.md + DESIGN.md"]
  SITE -->|guards & tests| TESTS["tests/e2e + .claude/hooks + csp + overlay"]
  UP -->|packs: sha + 4 maps| QP["quality/config.json + quality/process/config.json"]
  ROLES & TESTS & QP --> LIVE["Staged previews and verified site"]
```

## Upstream engine vs customer site

Keep the public template and engine repository (`Colorado-Startups/webseidon`) separate from your own site repository.

| Layer | Repository | Holds |
|---|---|---|
| Public engine and starters | `Colorado-Startups/webseidon` | Portable skills, Playwright page tests, hook guards, Quality/Process starters, and the 4 Process maps |
| Customer site repository | `<owner>/<your-site>` | Your own `docs/page-roles.md`, `DESIGN.md`, `src/pages/`, `tests/e2e/site.ts`, `quality/`, and private content |

Run `node tools/install.mjs --scaffold <site>` to copy these starters without overwriting existing files.

## Template index

| Starter | Copies to | Purpose | Guide |
|---|---|---|---|
| Page roles | `docs/page-roles.md` | One-line role and one signature move per route | [page-roles.md](page-roles.md) |
| Design tokens | `DESIGN.md` | Palette contrast pairs, type scale, spacing, and motion caps | [design/README.md](design/README.md) |
| Page tests | `tests/e2e/` | Playwright specs for budget, origin, motion, and copy | [tests/README.md](tests/README.md) |
| Guard hooks | `.claude/hooks/` | Blocks hand edits to generated files, whole-tree adds, and unprompted deploys | [hooks/README.md](hooks/README.md) |
| Build CSP hashes | `tools/` | Deterministic SHA-256 hashes for inline scripts with zero `unsafe-inline` | [csp/README.md](csp/README.md) |
| Private-data overlay | `scripts/overlay/` | Synthetic fixtures for CI and fail-closed private store reads on deploy | [overlay/README.md](overlay/README.md) |
| Quality starter | `quality/` | Six-tab website scorecard pinning the `Colorado-Startups/webseidon` pack SHA | [quality/README.md](quality/README.md) |
| Process starter | `quality/process/` | Three Bastion maps plus `media`, `stage`, `reveal`, and `open` from [maps/README.md](../maps/README.md) | [process/README.md](process/README.md) |
| Art record | `docs/art-record.md` | Model, prompt, style block, seed, and licence table per asset | [art-record.md](art-record.md) |
| Pull request form | `.github/PULL_REQUEST_TEMPLATE.md` | Route role, signature move, staged links, JS budget, and art table | [pull-request.md](pull-request.md) |
