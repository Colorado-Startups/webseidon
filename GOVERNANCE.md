# Governance

Webseidon is maintained by `@Colorado-Startups` under Apache-2.0. Changes land through signed, reviewed pull requests to `main`.

```mermaid
flowchart LR
  I[Issue or Discussion] --> B[Feature branch]
  B --> P[Pull request with DCO sign-off]
  P --> C[CI and independent review]
  C --> M[Squash merge at head SHA]
```

## Decision model

| Area | Path | Owner |
|---|---|---|
| Method, starters, and skills | Pull request with green `ci / ci-ok` and starter tests | Maintainers (`@Colorado-Startups`) |
| Architecture and breaking changes | Discussion proposal or labeled issue before coding | Repository owner |
| Security vulnerabilities | Private report via [SECURITY.md](SECURITY.md) | Security maintainers |
| Code of conduct | Incident report per [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Maintainers |

## Contribution standards

| Requirement | Rule |
|---|---|
| Commit sign-off | Sign every commit with `git commit -s` to certify the Developer Certificate of Origin |
| Pull requests | Link an issue (`Closes #<n>`), pass all CI checks, and keep diffs focused |
| Neutral starters | Keep `templates/` and `plugin/skills/` free of organization branding or private art ([NOTICE](NOTICE)) |

<details>
<summary>Release and pin policy</summary>

1. Tags use annotated semantic versions (`v0.1.0`, `v0.1.1`) protected from deletion or movement.
2. Pack pins in `templates/` and `quality/` advance only to reviewed commits or release tags.

</details>
