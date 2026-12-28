# Starter & Remote `/mcp`

| Surface | Current contract |
|---|---|
| Website | `starter/` pairs Astro 7 static output with a remote `/mcp` endpoint on Cloudflare Workers |
| Registry | Official MCP Registry namespace `io.github.Colorado-Startups/webseidon` |
| New sites | Published CLI `@colorado-startups/webseidon@1.1.2`: `create` generates the complete static-only starter and requires an explicit HTTPS root origin; see [CLI usage](https://github.com/Colorado-Startups/webseidon/blob/main/README.md) |
| Opt-in auth | On `main` (PR #88), `webseidon create --with-auth` layers `starter/auth/` onto the starter: D1 `0001_core_auth.sql`, `/#join`, `/login/`, 6-tab `/account/`, host-only dual cookies (`cs_session` + `cs_logged_in=1`), `AUTH_RATE_LIMIT`, fail-closed Turnstile + Resend delivery, zero `/api/auth/me` calls for anonymous visitors, and zero third-party requests when `PUBLIC_TURNSTILE_SITE_KEY` is unset; omitting `--with-auth` keeps sites static-only |
| Existing sites | `init` retains its Harbor-state initialization behavior; it does not generate a complete website |

## MCP Tools Exposed at the Site's `/mcp`

| Tool | Purpose |
|---|---|
| `audit_harbor` | Compute Hull Shields, Tier, XP, Deck ranks and Site Clocks from supplied Harbor state |
| `get_voyage_status` | Return 5-Node Setup Voyage progress and Express Mode status |
| `suggest_next_node` | Surface the single next unblocked Voyage, Adventure step, or Boss action |
| `list_adventures` | Return the 8-Branch Adventure Skill Tree across Craft, Reach, and Fortress Wings |
| `export_blueprint` | Return client-specific desktop MCP config JSON and `.webseidon/harbor.json` |
| `get_preview_url` | Compute Cloudflare Workers Preview URL and pre-merge visual audit checklist |
| `ingest_boss_telemetry` | Normalize supplied Lighthouse / PageSpeed and Cloudflare Web Analytics telemetry for Boss Audits |

## Packaging Across Connected AI Apps

```bash
# Emit AI client configs + OpenAI plugin ZIP (webseidon-openai-plugin.zip)
node tools/package-directories.ts --openai-zip
```
