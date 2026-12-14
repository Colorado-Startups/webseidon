---
name: human-copy
description: "Write clear, concise, human-sounding website copy in Webseidon. Enforces plain spoken phrasing, role word budgets, zero AI tells, zero em/en dashes, and visual-first layout pairing via packages/copy/."
---

# Human-sounding website copy

Say what the page does in plain English, show the visual or data first, and cut every extra word. Source helpers live in `packages/copy/` (`auditCopy`, `auditHtmlCopy`, `tightenCopy`, `buildCopyBrief`).

## Word and character budgets by role

| Role | Limit | Job on the page |
| --- | --- | --- |
| `hero` | `<= 10` words | Name the page and what the reader gets right here |
| `subhead` | `<= 22` words | Explain who it helps and what they can do next |
| `cta` | `<= 4` words | One concrete verb and object (`Browse Colorado startups`) |
| `card` | `<= 25` words | One crisp fact or benefit; let numbers carry weight |
| `caption` | `<= 18` words | Label what the chart, map, or photo proves |
| `section` | `<= 80` words | Short intro beside a table, map, diagram, or list |
| `meta` | `<= 28` words, `<= 160` chars | Exact search summary with zero hype |

## AI slop vs. human copy

| Avoid (AI tell / bloat) | Write instead (plain human copy) |
| --- | --- |
| "In today's fast-paced ecosystem, discover how we empower founders to unlock seamless synergy." | "Find Colorado startups, active investors, and open events by region." |
| "We leverage cutting-edge 3D technology to elevate your interactive mapping journey." | "Inspect street-level pins on a 3D map filterable by corridor and sector." |
| "Moreover, join a holistic, transformative landscape built to supercharge innovation." | "Join Colorado founders in Slack, regional halls, and monthly demo nights." |
| "At its core, this platform revolutionizes how stakeholders foster impactful connections." | "Rate startups, investors, sponsors, and mentors on real community impact." |

## Rules every page must clear

| Check | Rule | Automated helper |
| --- | --- | --- |
| Visuals first | Pair text with tables, maps, charts, or UI controls instead of prose walls | `buildCopyBrief()` |
| Plain vocabulary | Zero filler (`delve`, `leverage`, `synergy`, `unlock`, `elevate`, `seamless`, `robust`, `empower`) | `auditCopy()` |
| Short sentences | One idea per sentence, max `30` words, average under `20` | `auditCopy()` |
| No machine dashes | Zero em dashes and zero spaced en dashes (`tools/check_dashes.ts`) | `tightenCopy()` |
| Claims preserved | Keep every verified number, date, name, and source URL intact when trimming | `tightenCopy()` |

## Verification commands

```bash
npm test
node tools/check_dashes.ts
node tools/voice_lint.ts
```
