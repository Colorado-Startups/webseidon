import type { APIRoute } from 'astro';

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const origin = site?.toString().replace(/\/+$/, '') ?? 'https://example.org';
  const body = `# Webseidon Harbor Starter (Extended)

Site Origin: ${origin}
MCP Endpoint: ${origin}/mcp
Architecture: Astro 7 static build + Cloudflare Workers Assets (run_worker_first: ["/mcp", "/api/*"])

## MCP Tools (Streamable HTTP)
- audit_harbor: Evaluate Harbor state, edge route scope, security posture, and boss readiness.
- get_voyage_status: Read the 5-Node Setup Voyage completion state and XP tier.
- suggest_next_node: Recommend the next Voyage, Adventure, or Boss step for the project.
- list_adventures: Return the 8 Post-Setup Adventures across Craft, Reach, and Fortress wings.
- export_blueprint: Emit schemaVersion 2 .webseidon/harbor.json snapshot state.
- get_preview_url: Build a Cloudflare Workers preview URL and audit checklist.
- audit_pq_edge: Verify runtime X25519MLKEM768 TLS, HSTS preload, strict CSP, webcrypto_modern_algorithms, and ML-DSA-65 token signing.
- ingest_boss_telemetry: Normalize Lighthouse or Web Analytics JSON as advisory metrics (never auto-verifies Boss shields).

## Accessibility & Brand Guardrails
- Brand ink floor: #001970, light-only ground #ffffff.
- Motion toggle: data-motion-toggle + prefers-reduced-motion: reduce + html[data-motion="paused"].
- Security headers: strict CSP (default-src 'self', script-src 'self', style-src 'self', frame-ancestors 'none').
`;
  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
};
