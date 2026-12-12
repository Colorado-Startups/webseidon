import type { APIRoute } from 'astro';

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const origin = site?.toString().replace(/\/+$/, '') ?? 'https://example.org';
  const body = `# Webseidon Harbor Starter (Extended)

Site Origin: ${origin}
MCP Endpoint: ${origin}/mcp
Architecture: Astro 7 static build + Cloudflare Workers Assets (run_worker_first: ["/mcp", "/api/*"])

## MCP Tools (Streamable HTTP)
- harbor_summary: Returns voyage progress, Boss Audits, and 8-Adventure steps.
- audit_harbor: Validates HTTPS, CSP headers, AEO /llms.txt presence, and Boss Shield scores.
- export_harbor_snapshot: Generates schemaVersion 2 .webseidon/harbor.json state.

## Accessibility & Brand Guardrails
- Brand ink floor: #001970, light-only ground #ffffff.
- Motion toggle: data-motion-toggle + prefers-reduced-motion: reduce.
- Security headers: strict CSP (default-src 'self', frame-ancestors 'none').
`;
  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
};
