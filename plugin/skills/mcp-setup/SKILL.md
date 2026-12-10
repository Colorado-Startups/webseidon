---
name: mcp-setup
description: Wire a user's deployed Cloudflare site Remote Streamable HTTP /mcp endpoint into desktop AI clients without legacy file servers or secrets in git.
---

# Remote MCP Pairing

Webseidon connects desktop AI tools (`Claude`, `Cursor`, `VS Code Copilot`, `Goose`, `OpenCode`, `Zed`, `Antigravity`) directly to the user's deployed Cloudflare Worker `/mcp` endpoint via Streamable HTTP JSON-RPC 2.0.

| Tool exposed at `/mcp` | Output |
|---|---|
| `audit_harbor` | Deterministic 5-Shield Boss Audit status, tier, and next action |
| `get_voyage_status` | Current 5-Node Setup Voyage progress (`20%` endowed base) |
| `suggest_next_node` | Plain-word instruction for the next uncompleted setup node |
| `export_blueprint` | Copyable desktop MCP JSON + GitHub workflow setup |
