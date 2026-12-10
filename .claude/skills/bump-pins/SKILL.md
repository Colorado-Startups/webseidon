---
name: bump-pins
description: Moves the Bastion engine pin and pack pins to their latest release tags or reviewed commits in one pull request. Use when an upstream pack or engine publishes a release.
compatibility: Requires gh signed in and git.
---

# Bump pins

Dependabot updates action SHAs (`uses: ...@<sha>`), but it never updates `quality/config.json` or `quality/process/config.json` pack pins.

| Step | Do |
| --- | --- |
| 1 | Check latest tags with `gh release view -R SoulCraft-Org/bastion --json tagName` and upstream pack commits via `gh api` |
| 2 | Resolve each full 40-hex commit SHA using `git ls-remote https://github.com/SoulCraft-Org/<repo> refs/tags/<tag>^{}` |
| 3 | Update the Bastion engine SHA and comment in `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and `templates/` |
| 4 | Update `SoulCraft-Org/pylon@<sha>`, `SoulCraft-Org/tekton@<sha>`, and `Colorado-Startups/webseidon@<sha>` across `quality/` and `templates/` |
| 5 | Run `bash tests/engine.sh` and open one pull request confirming `pages.yml` builds cleanly |

Never pin a mutable branch name, short SHA, or unreviewed commit.
