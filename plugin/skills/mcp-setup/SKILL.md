---
name: mcp-setup
description: "Wire a deployed Cloudflare site Remote Streamable HTTP /mcp endpoint into 13+ desktop and cloud AI surfaces with zero legacy file servers or secrets in git."
---

# Remote MCP Pairing (13+ Surfaces)

Webseidon connects 13+ desktop, IDE, local, and cloud AI tools directly to your deployed Cloudflare Worker `/mcp` endpoint via Streamable HTTP JSON-RPC 2.0 (`io.github.Colorado-Startups/webseidon`), keeping PRC-hosted backends excluded for data sovereignty.

| Client (`id`) | Config Target | Format |
|---|---|---|
| ChatGPT / Codex (`chatgpt`) | `.codex/config.toml` | TOML |
| VS Code / Copilot (`vscode`) | `.vscode/mcp.json` | JSON |
| Claude Desktop / Code (`claude`) | `.mcp.json` / Connectors | JSON |
| Grok Build / Cursor (`grok`) | `.cursor/mcp.json` | JSON |
| Devin Desktop / CLI (`devin`) | `.devin/mcp_config.json` | JSON |
| OpenCode (`opencode`) | `opencode.json` | JSON |
| LM Studio (`lmstudio`) | `mcp-configs/lmstudio/mcp.json` | JSON |
| Antigravity (`antigravity`) | `mcp-configs/antigravity/mcp_config.json` | JSON |
| AnythingLLM (`anythingllm`) | `mcp-configs/anythingllm/anythingllm_mcp_servers.json` | JSON |
| Goose Desktop (`goose`) | `mcp-configs/goose/config.yaml` | YAML |
| Zed Desktop (`zed`) | `mcp-configs/zed/settings.json` | JSON |
| Microsoft 365 Copilot (`m365`) | `mcp-configs/m365/declarative-agent.json` | JSON |
| Generic Streamable HTTP (`generic`) | `mcp-configs/generic/mcp.json` | JSON |
