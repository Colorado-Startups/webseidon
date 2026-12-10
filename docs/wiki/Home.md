# Webseidon Wiki (`Colorado-Startups/webseidon`)

![Webseidon banner](https://raw.githubusercontent.com/Colorado-Startups/webseidon/main/docs/webseidon-banner.png)

Welcome to the visual Wiki for **Webseidon** (`web-SY-dun`), the open-source Colorado Startups website-building AI agent, Cloudflare Astro starter, Remote `/mcp` Worker, and 3D Harbor game.

## Architecture at a Glance

```mermaid
flowchart LR
  U["Founder or Builder"] --> PRO["Webseidon App ($99 Store App)"]
  U --> CLI["Open-Source Starter & Plugin (Free Apache-2.0)"]
  PRO --> CF["Cloudflare Workers + Static Assets ($0 Free Tier)"]
  CLI --> CF
  CF --> MCP["Remote Streamable HTTP /mcp"]
  MCP --> AI["Desktop AI Clients (Claude, VS Code, Cursor, Goose, OpenCode, Zed, Antigravity)"]
  CF --> GAME["3D Harbor HUD & 5 Boss Audits"]
```

## Wiki Map

| Page | Covers |
|---|---|
| [Architecture & Pack](Architecture) | Monorepo structure, Bastion Process maps pack (`#8`, `#9`, `#10`), CLI installer, evals, public/private split |
| [Harbor Game](Harbor-Game) | 5-Node Setup Voyage (20% endowed), Express Mode, 5 Sea-Monster Boss Audits, 6 Tiers, `.webseidon/harbor.json` |
| [Cloudflare Edge](Cloudflare-Edge) | `$0` No-Card Free Workers + Static Assets, scoped `run_worker_first`, CSP headers |
| [Starter and Remote MCP](Starter-MCP) | Astro 7 starter layout and Streamable HTTP JSON-RPC 2.0 `/mcp` tools |
| [Brand and AI Provenance](Brand-and-AI) | `#001970` ink floor, `navy_point.py`, `check_glb.py`, IPTC XMP, AI disclosures |
| [Troubleshooting](Troubleshooting) | Pre-merge gates, dash checks, CSP blocks, and GLB verification |
