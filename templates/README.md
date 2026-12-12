# Webseidon templates

Copyable starter templates, page guides, guards, Quality configs, and Process config starters for any site repository.

```mermaid
flowchart LR
  UP["Public engine & starters<br/>Colorado-Startups/webseidon"] -->|copy starter/ + templates/| SITE["Customer site repository"]
  SITE -->|pages & tokens| ROLES["docs/page-roles.md + DESIGN.md"]
  SITE -->|guards & tests| TESTS["tests/e2e + .claude/hooks + csp + overlay"]
  UP -->|Quality + Process configs| QP["quality/config.json + quality/process/config.json"]
  ROLES & TESTS & QP --> LIVE["Staged previews and verified site"]
```

## Upstream engine vs customer site

Keep the public template and engine repository (`Colorado-Startups/webseidon`) separate from your own site repository.

| Layer | Repository | Holds |
|---|---|---|
| Public engine and starters | `Colorado-Startups/webseidon` | Portable skills, Astro starter, Playwright page tests, hook guards, and Quality/Process starters |
| Customer site repository | `<owner>/<your-site>` | Your own `docs/page-roles.md`, `DESIGN.md`, `src/pages/`, `tests/e2e/site.ts`, `quality/`, and private content |

Run `node tools/install.ts --scaffold <site>` or copy `starter/` and the folders below into your site repository without overwriting existing files.

## Template index

| Starter | Copies to | Purpose | Guide |
|---|---|---|---|
| Page roles | `docs/page-roles.md` | One-line role and one signature move per route | [page-roles.md](page-roles.md) |
| Design tokens | `DESIGN.md` | Brand Light palette (`#001970` floor), type scale, spacing, and motion caps | [design/README.md](design/README.md) |
| Page tests | `tests/e2e/` | Playwright specs for budget, origin, motion, and copy | [tests/README.md](tests/README.md) |
| Guard hooks | `.claude/hooks/` | Blocks hand edits to generated files, whole-tree adds, and unprompted deploys | [hooks/README.md](hooks/README.md) |
| Build CSP hashes | `tools/` | Deterministic SHA-256 hashes for inline scripts with zero `unsafe-inline` | [csp/README.md](csp/README.md) |
| Private-data overlay | `scripts/overlay/` | Synthetic fixtures for CI and fail-closed private store reads on deploy | [overlay/README.md](overlay/README.md) |
| Quality starter | `quality/` | Six-tab website scorecard config and targets | [quality/README.md](quality/README.md) |
| Process starter | `quality/process/` | Bastion Process starter config for release workflows | [process/README.md](process/README.md) |
| Board template | `.github/board-template/` | Visual GitHub Project v2 columns and priority labels | [board-template/README.md](board-template/README.md) |
| Wiki starter | `docs/wiki/` | Mermaid Home diagram, Craft/Reach/Fortress KPI table | [wiki-starter/README.md](wiki-starter/README.md) |
| Art record | `docs/art-record.md` | Model, prompt, style block, seed, and licence table per asset | [art-record.md](art-record.md) |
| Pull request form | `.github/PULL_REQUEST_TEMPLATE.md` | Route role, signature move, staged links, JS budget, and art table | [pull-request.md](pull-request.md) |
