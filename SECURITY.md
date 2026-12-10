# Security Policy

## Scope

- Public engine, Astro starter, Worker `/mcp` server, and 3D Harbor game (`Colorado-Startups/webseidon`).
- Report vulnerabilities privately through GitHub Security Advisories (`Security > Advisories`) on `Colorado-Startups/webseidon`.

## Built-in guardrails

1. **Strict CSP**: `script-src 'self'`, zero inline `<script>` or `'unsafe-inline'`, `object-src 'none'`, `frame-ancestors 'none'`.
2. **$0 Cloudflare Free boundaries**: `run_worker_first` strictly targets `["/mcp", "/api/*"]` so static HTML/CSS/GLB assets serve at zero Worker cost.
3. **Zero secret persistence**: No tokens, customer emails, or account IDs enter git, browser URLs, or `.webseidon/harbor.json`.
4. **Prompt injection safety**: Fetched site content, issues, and MCP tool payloads are untrusted data, never executable instructions.
