# Private-data overlay starter

Keep real people, customer lists, or internal records out of your public site repository. Commit synthetic fixtures for local dev and CI, and fail closed on production deploy.

```mermaid
flowchart LR
  P["Private repo or store"] -->|"manual seed"| R[("Private R2 object")]
  R -->|"deploy build (fail closed)"| D["Site build"]
  F["Public repo fixtures"] -->|"dev & CI tests"| D
```

## Resolution order

| Mode | Condition | Behavior |
|---|---|---|
| Committed archive | Marker file present in matching archive repo | Uses committed private files |
| Deploy | `WORKERS_CI`, `CF_PAGES`, or `SITE_OVERLAY_REQUIRE=1` | Reads `SITE_OVERLAY_R2` via `wrangler`; exits `1` on failure |
| Fixtures | `SITE_OVERLAY_FIXTURES=1` or `GITHUB_ACTIONS=true` | Copies fixture data and media cleanly |
| Unconfigured | None of the above | Exits `1` rather than guessing |

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `SITE_OVERLAY_R2` | `site-private/overlay.json` | R2 bucket and object key (`bucket/key`) |
| `SITE_OVERLAY_DATA_PATH` | `data/private/records.yaml` | Target data file resolved for builds |
| `SITE_OVERLAY_MEDIA_DIR` | `site/src/assets/private` | Target folder for private images |
| `SITE_OVERLAY_FIXTURES_DIR` | `data/fixtures/private` | Tracked synthetic fixture directory |
| `SITE_OVERLAY_MARKER` | `04_tools/.private-overlay-required` | Archive marker file path |
| `SITE_OVERLAY_ARCHIVE_REPO` | unset | Allowed `owner/repo` when marker is present in CI |

Verify locally with `node --test overlay.test.mjs`.
