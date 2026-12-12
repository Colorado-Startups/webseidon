# Starter & Remote `/mcp`

The starter in `starter/` combines **Astro 7** static output with a **Streamable HTTP JSON-RPC 2.0** server mounted directly on `/mcp`.

## MCP Tools Exposed at `https://<your-site>.workers.dev/mcp`

| Tool | Purpose |
|---|---|
| `audit_harbor` | Compute verified 5 Hull Shields, Tier, XP, Deck ranks, and Site Clocks |
| `get_voyage_status` | Return 5-Node Setup Voyage progress and Express Mode status |
| `suggest_next_node` | Surface the single next unblocked Voyage, Adventure step, or Boss action |
| `list_adventures` | Return the 8-Branch Adventure Skill Tree across Craft, Reach, and Fortress Wings |
| `export_blueprint` | Return client-specific desktop MCP config JSON and `.webseidon/harbor.json` |
| `get_preview_url` | Compute Cloudflare Workers Preview URL and pre-merge visual audit checklist |
| `ingest_boss_telemetry` | Normalize Lighthouse / PageSpeed + Cloudflare Web Analytics telemetry for Boss Audits |
