# Process maps

Four Process maps matching [Bastion](https://github.com/SoulCraft-Org/bastion/blob/main/pages/maps/README.md). Pin `Colorado-Startups/webseidon@<sha>` in `quality/config.json`, then add `use:` entries in `quality/process/config.json`.

```mermaid
flowchart LR
  K[maps/*.json] -->|packs: sha| Q[quality/config.json]
  P[quality/process/config.json] --> D[Process page]
  Q --> D
```

| Map | Steps | Reads the tabs | Needs |
| --- | :-: | --- | --- |
| `media` | 5 | `pages`, `pull-requests` | none |
| `stage` | 6 | `pages`, `pull-requests`, `actions` | `wrangler-login` |
| `reveal` | 6 | `pages`, `code` | none |
| `open` | 5 | `pull-requests`, `issues`, `actions` | none |

## Media

Art, video and 3D for a page, from its prompt to a light, steady asset.

| Step | Rule | Metric |
| --- | --- | --- |
| Record | Each asset's pull request records its model, prompt, licence and date in a table. | `pull_requests.body_table_share` |
| Size | Export each image at the widths the page shows, in AVIF or WebP. | `design.total_bytes` |
| Hero first | The hero loads first; every asset below the fold loads lazily. | `design.lcp_mobile` |
| Reserve | Every image, video and canvas has its box before it loads. | `design.cls_mobile` |
| Contrast | Text over art keeps its contrast ratio in both themes. | `design.contrast_violations` |

## Stage

A change to the site, from one build to private previews, a merge and the live page.

| Step | Rule | Metric |
| --- | --- | --- |
| Build once | Build once per change; every later step reads that build. | `ci.latest_pr_dollars` |
| Stage | Stage each changed page as a private preview; keep the change small enough for one sitting. | `pull_requests.over_400_lines` |
| Browser tests | A browser test opens each page and checks what a visitor sees there. | `tests.e2e_routes` |
| Review | The owner saw the previews, and the pull request is reviewed at its head. | `pull_requests.reviewed` |
| Merge | Merge within minutes of all green. | `pull_requests.green_to_merge_minutes` |
| Read live | A change is live only when the live page shows it; read it after each deploy. | `deploy.latest_lead_hours` |

## Reveal

A page's first seconds, from first paint to its signature move.

| Step | Rule | Metric |
| --- | --- | --- |
| Role | Say what the page is for first; few words come before its first action. | `usability.words_before_action` |
| First paint | The hero paints first, at the size the page shows it. | `design.lcp_mobile` |
| Start-up budget | Start-up JavaScript stays under the budget; each demo loads by import() near the screen. | `code.client_js_kb` |
| Hold still | Nothing moves the layout once it paints. | `design.cls_mobile` |
| Signature move | The signature move answers input at once; no long task blocks it. | `usability.tbt_mobile` |
| Pause | One Pause motion button stills every animation, loop and video, and a keyboard reaches it. | `usability.axe_violations` |

## Open

A site's public code, from each change it takes to each contributor it answers.

| Step | Rule | Metric |
| --- | --- | --- |
| Check | Every change reaches the public repo by pull request, after the pre-publish check. | `pull_requests.commits_via_pr` |
| Intake | Issue forms route each bug and quick fix; the open-repo files say how to help. | `issues.intake_ready` |
| Pin | Every action is pinned to a full commit SHA that Dependabot bumps. | `actions.pinned_share` |
| Answer | Each issue closes by a merged fix or a reply within days. | `issues.latest_close_hours` |
| Cost | A contribution's CI runs on free runners in minutes. | `issues.latest_fix_ci_minutes` |

Validated by `tests/pack-maps.test.mjs`.
