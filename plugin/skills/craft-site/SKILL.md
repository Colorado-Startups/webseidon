---
name: craft-site
description: "The Webseidon method for planning, building, and shipping a website. Use when designing page roles, budgeting start-up JavaScript, enforcing same-origin links, pausing motion, linting copy, or staging changes."
---

# Craft a site

Six measurable rules in order. Each passes or fails in an automated test, never by eye.

```mermaid
flowchart LR
  R[1 Role and move] --> B[2 Start-up budget] --> O[3 Same origin] --> M[4 Pausable motion] --> W[5 Words lint] --> S[6 Stage] --> P[Ship]
```

## Overview

| # | Rule | Automated pass criterion |
| --- | --- | --- |
| 1 | Role & signature move | One reader role and one memorable move defined before layout |
| 2 | Start-up budget | Initial gzip JS stays under `15 KB` (goal) and `CLS <= 0.1` |
| 3 | Same origin | Network requests hit own origin only (`ALLOWED_HOSTS` exceptions named) |
| 4 | Pausable motion | One `"Pause motion"` button with `aria-pressed` stills all animation |
| 5 | HTML quality | Built HTML has zero unfilled placeholders, local paths, missing titles/meta, or missing content `alt` text |
| 6 | Stage before ship | Changed routes reviewed privately before pull-request merge |

## Implementation details

| Area | How to implement |
| --- | --- |
| Roles (`Home`, `Product`, `Pricing`, `Guide`) | Assign one outcome and one signature move per URL; split competing moves |
| Budgets & CLS | Ship static HTML/CSS; lazy-load demos via `IntersectionObserver` + `import()`; mount 3D `<model-viewer ar ar-scale="auto">` only on tap; set explicit box dimensions |
| Grids & bars | Use full-row responsive column counts with zero orphans; render relative speed meters and status pills from measured baselines |
| Same-origin assets | Self-host fonts, images, and videos; link out to payment or auth rather than embedding |
| Private-data overlay | Keep private people or customer records in a private object store; ship fake fixtures in git and fail closed on deploy (`templates/overlay/`) |
| Privacy & metadata | Prefer cookie-free analytics, honor Global Privacy Control and Do Not Track, drop raw form IPs, and strip image EXIF metadata |
| AI findability | Publish `/llms.txt` and, for public directories or docs sites, a read-only `/mcp` endpoint backed by public data only |
| Strict script CSP | Hash built inline `<script>` tags cleanly at build time (`csp-hashes.mjs`) instead of `'unsafe-inline'` |
| Motion switch | Button toggles `data-motion="paused"` on `<html>`, persists in `try { localStorage }`, respects `prefers-reduced-motion` |
| Accessible wrappers | Keep a visually hidden `<span class="sr-only">` label whenever search boxes or icon controls combine SVG and text |
| HTML checks | Configure `templates/tests/words.spec.ts` to block unfilled placeholders, leaked local paths, and missing `<title>`/meta/image `alt` text; use `human-copy` as non-blocking guidance |
| Staging & ship | Build once, share private per-page previews, stage commits by path, merge green PRs, verify live URLs |
| CI & credit failover | Wire [Bastion](https://github.com/SoulCraft-Org/bastion) `ci-overflow.yml` in `ci.yml` and `pages.yml` with `CI_OVERFLOW_RUNNER` and `vars.CI_FREE_POOL` under `$0` caps |

## Done checklist

| Check | Done |
| --- | --- |
| Role and move recorded per route | [ ] |
| Budget (`budget.spec.ts`), origin (`origin.spec.ts`), motion (`motion.spec.ts`), HTML quality (`words.spec.ts`) green | [ ] |
| Owner approved private previews and verified live pages post-merge | [ ] |
