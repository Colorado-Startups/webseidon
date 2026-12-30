# Webseidon Wiki

> Webseidon is an open-source Hero Agent from Colorado Startups. It runs in your own AI tool and can make mistakes, so inspect its previews and review Cloudflare or DNS changes before shipping ([`Colorado-Startups/brand@v6.1.0`](https://github.com/Colorado-Startups/brand/releases/tag/v6.1.0), Decisions 147 and 151 to 154; [`61797e5`](https://github.com/Colorado-Startups/brand/commit/61797e565d68f7ef5d9a32f456411a9963139d07), Decisions 155 and 156; docs head [`f52e518`](https://github.com/Colorado-Startups/brand/commit/f52e51812b95cf82a4bac42d84e92ac3d1a900e5)).

![Webseidon banner](https://raw.githubusercontent.com/Colorado-Startups/webseidon/main/docs/webseidon-banner.png)

| Surface | Verified baseline | Remaining v1 acceptance |
|---|---|---|
| Complete-site CLI | Complete static-only starter, opt-in `--with-auth` D1 member portal on `main` (PR #88 + WS-2 PR #91 + PR #95 `06bf27d`: sanitized Resend rejection logging, unverified retry token rotation, pre-write `503` guard, loopback-only `AUTH_PREVIEW_ORIGIN`), reproducible `webseidon pack-artifact` packer (`PR #101`, `e7a5b28`), public-only site defaults and signed OIDC distribution; [published versions](https://www.npmjs.com/package/@colorado-startups/webseidon) | Complete remote build workflow dispatch (`B2-04`); require packed-consumer QA before publication; fix `#98` (`[P1]` unverified signup password activation) |
| Free Linux app | Existing `v1.0.0` AppImage/deb and checksums; on `main`, `apps/desktop-linux/src-tauri` adopts `character-kit-core` + `tauri-plugin-character-kit` (`4b79902d`) with zero WebView `device_code`, SHA-256 `verifyApprovalEnvelope`, read-only `gh_check_permissions`, zero `.github/workflows/` seeding (`A1-02`, PR #97, `4c0ddcd`), isolated atomic per-site Harbor profiles (`#70`, PR #99, `aa1c9d3`), and source-bound `PublishArtifact` publishing with `metadata.assets.config._headers`, pre/post-approval GitHub HEAD and overwrite TOCTOU checks, and per-account `cf_rollback_site` (`#67`, PR #101, `e7a5b28`) | Interactive human browser sign-in acceptance (`A1-02`), live authorized Cloudflare deploy/update/rollback acceptance (`#67`, `B2-07`), and fresh reviewed-SHA installable release (`E5-03`) |
| Game | Five voyage nodes starting at `0%` unverified (zero endowed `node-ai`, `#68`, PR #96, `5576906`), eight adventures, five boss evaluations, 3D Harbor, advisory-only caller telemetry/manual claims (`webseidon#69`, PR #91), isolated per-site profile switching (`#70`, PR #99, `aa1c9d3`), and consent-safe GitHub/Cloudflare onboarding with honest untested-export labels via Character Kit reuse (`A1-01`, PR #93, live on `webseidon-game.coloradostartups.workers.dev`) | Wire live `mcp-handshake`/`adventures-verified` emitters (`C3-03`) and complete three-site switching/restart acceptance (`C3-06`) |
| Regional websites | Geometry, placement and HUD helpers; Website browser renderer | Reusable pages, records, search, 3D runtime, attribution and fallback in generated sites |
| MCP | HTTPS `/mcp`, 9 tools including `audit_pq_edge` and `verify_bootstrap_handshake`, stateless `Mcp-Session-Id` bootstrap pairing (`packages/mcp-worker/pairing.ts`, self-reported non-cryptographic metadata caveat), live reference-client handshake verified via `tools/verify-bootstrap-handshake.ts` (`A1-03`, PR #102, `5493ab7`, `opencode` v2.6.7 on `darwin-arm64` against `webseidon-game.coloradostartups.workers.dev/mcp`), site-bound public defaults, explicit alternate origins, configuration packaging and shared registry | Published-site client pairing (`A1-08`) and multi-client/version acceptance |
| Store companion | Naming and unsigned packaging verified | Product QA, final candidates and confirmed submissions; not currently store-ready |

## Priority pickup

| Order | Priority | Canonical [Board #28](https://github.com/orgs/Colorado-Startups/projects/28) milestone |
|---:|---|---|
| 1 | P0 | V1-01: install, actual AI pairing, guided provider signup/authorization |
| 2 | P0 | V1-02: complete repo, AI edit, build, preview, approve exact payload, publish/update/rollback |
| 3 | P1 | V1-03: evidence-based quests and isolated multi-site persistence |
| 4 | P1 | V1-04: regional pages, search and reusable sourced 3D maps |
| 5 | P1 | V1-05: free Linux parity, supported-platform QA and fresh packages |

V1-03 and V1-04 can run together after site infrastructure. Store-wrapper QA and submissions have separate private tracking.

```mermaid
flowchart LR
  A["Install + AI + account authorization"] --> B["Real website source + safe publishing"]
  B --> C["Verified quests + isolated sites"]
  B --> D["Regional search + 3D maps"]
  C --> E["Installed customer journeys"]
  D --> E
  E --> F["Fresh platform releases"]
  classDef work fill:#EBF5FE,stroke:#005DE0,color:#001970
  class A,B,C,D,E,F work
```

## Distribution and policy

| Contract | Rule |
|---|---|
| Public release | Free Linux AppImage/deb plus open-source engine, CLI and starter; see [releases](https://github.com/Colorado-Startups/webseidon/releases) |
| Pairing | Generated AI app configs are not proof that every client/version is tested; require an actual tool call |
| Provider accounts | Guide account creation and automate permitted configuration after authorization; account holders retain identity, consent and billing decisions |
| Direct MCP | Required independently of marketplace or directory listing approval |
| OpenAI directory | Identity/Persona-based submission is declined by owner policy, not completed; direct MCP support remains |
| Optional directories | Paid listing administration and unrelated organization holds are outside v1; no new paid plan is authorized |
| Costs | Verify provider usage/budget behavior; free-mode configuration alone is not proof of an account-wide spending cap |
| npm | OIDC publication is established; verify registry signatures and exact reviewed source provenance. Do not repeat obsolete manual-bootstrap instructions |
| Shared kit | Adoption evidence belongs to merged PRs and [Character Kit Board #43](https://github.com/orgs/Colorado-Startups/projects/43), not duplicate active milestones |

## Wiki map and execution gates

| Page | Purpose |
|---|---|
| [Architecture](Architecture) | Canonical source/sync boundaries and public/store split |
| [Harbor Game](Harbor-Game) | Existing game mechanics; independent evidence and multi-site acceptance remain above |
| [Cloudflare Edge](Cloudflare-Edge) | Worker/assets routing, headers and resource configuration |
| [Starter and Remote MCP](Starter-MCP) | Complete-site creation versus Harbor initialization and supplied-state tools |
| [Brand and AI Provenance](Brand-and-AI) | Colorado Light palette, provenance and copy constraints |
| [Troubleshooting](Troubleshooting) | Repository checks and diagnostic paths |

| Gate | Required proof |
|---|---|
| Tracking | Session-sized feature, improvement and refactor mini-plans on Board #28; bounded defects in Issues; handoffs here. Define outcome, scope, dependencies and testable acceptance. Keep complex defects in Issues with linked refactor prerequisites; follow [agent workflow](https://github.com/Colorado-Startups/webseidon/blob/main/AGENTS.md) |
| Shipping | Branch, draft PR, local gates, green CI, fresh independent head-SHA review, squash merge and live verification |
| Cleanup | Consolidate useful facts, confirm exact irreversible targets, delete superseded records and verify references; never archive |
