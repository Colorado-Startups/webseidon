---
name: webseidon
description: "Unified website-building skill: connect your AI app, set up GitHub and Cloudflare $0 Free Edge, and clear Structure, Theme, Brand, SEO, and AEO Adventures."
license: Apache-2.0
compatibility: Works with AI apps you already use (such as Hermes, OpenCode, Devin, Claude, Zed, Goose, Copilot, Gemini, and Antigravity).
---

# Webseidon Unified Website Skill

Use this skill to pair your favorite AI app with a Webseidon website (`io.github.Colorado-Startups/webseidon`).

Webseidon is an open-source Hero Agent from Colorado Startups. It runs in your own AI tool and can make mistakes, so inspect its previews and review Cloudflare or DNS changes before shipping ([`Colorado-Startups/brand@v6.1.0`](https://github.com/Colorado-Startups/brand/releases/tag/v6.1.0), Decisions 147 and 151 to 154; [`61797e5`](https://github.com/Colorado-Startups/brand/commit/61797e565d68f7ef5d9a32f456411a9963139d07), Decisions 155 and 156; docs head [`f52e518`](https://github.com/Colorado-Startups/brand/commit/f52e51812b95cf82a4bac42d84e92ac3d1a900e5)).

## AI-First Workflow

```mermaid
flowchart LR
  A["1. Connect AI (/mcp + SKILL.md)"] --> B["2. GitHub Repo (Personal/Org/Enterprise)"]
  B --> C["3. Cloudflare $0 Free Edge"]
  C --> D["4. Live Upgrade (.workers.dev/mcp)"]
  D --> E["5. 8 Adventures (F through K)"]
```

## 8 Remote `/mcp` Tools

| Tool | Read-Only | Purpose |
|---|---|---|
| `audit_harbor` | Yes | Evaluate 5 Hull Shields, Boss HP, Adventures, Tier, and Clocks |
| `get_voyage_status` | Yes | Inspect 5-Node Setup Voyage progress (`20%` endowed base) |
| `suggest_next_node` | Yes | Identify the highest-priority Voyage node, Adventure step, or Boss |
| `list_adventures` | Yes | List Craft, Reach, and Fortress Wing Adventure steps and deliverables |
| `export_blueprint` | Yes | Export `.webseidon/harbor.json` (`v2`) and AI client configs |
| `get_preview_url` | Yes | Compute deterministic Cloudflare Workers Preview URL & audit checklist |
| `ingest_boss_telemetry` | Yes | Score Lighthouse LHR or Web Analytics JSON as advisory-only (never awards verified shields) |
| `audit_pq_edge` | Yes | Check `X25519MLKEM768` TLS, HSTS preload, strict CSP, and `ML-DSA-65` token signing |

## 8 Post-Setup Adventures

1. **Craft Wing**: Structure (`docs/page-roles.md`), Theme (`#001970` Colorado Light + Pause motion), Brand Guidelines (`DESIGN.md`, `<25k`-tri GLB provenance).
2. **Reach Wing**: SEO Mastery (meta, OG, sitemap, `<= 15 KB` gzip JS, `CLS <= 0.1`) and AEO / AI Findability (`/llms.txt`, `/llms-full.txt`, `/mcp`, `server.json`, `FAQPage` JSON-LD).
3. **Fortress Wing**: Security & Privacy (SHA-256 CSP, GPC/DNT), Custom Domain & DNSSEC/SPF/DKIM/DMARC, and Launch Loop (Workers Previews, Project Board, Visual Wiki).
4. **3D Map & Address Builder**: Follow `map-builder` (`plugin/skills/map-builder/SKILL.md`, with source-repo TypeScript helpers in `packages/map/`) for interactive 3D terrain, real geography, road labels above fills, and verified street-address pins with inside-boundary vs surrounding closest-geography placement.
5. **Human-Sounding Website Copy**: Follow `human-copy` (`plugin/skills/human-copy/SKILL.md`) as non-blocking founder-to-founder guidance (plain English, benefits first, visual first, zero policy banners or jargon).
