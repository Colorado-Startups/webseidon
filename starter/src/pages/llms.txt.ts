import type { APIRoute } from 'astro';

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const origin = site?.toString().replace(/\/+$/, '') ?? 'https://example.org';
  const body = `# Webseidon Harbor Starter

> Colorado Light-first Astro static site with Streamable HTTP /mcp on Cloudflare Free Workers.

## Endpoints
- [Home](${origin}/): Overview, Craft/Reach/Fortress summary, and FAQ.
- [Full context](${origin}/llms-full.txt): Extended architecture, CSP, and MCP pairing guide.
- [Sitemap](${origin}/sitemap-index.xml): XML sitemap index.
- Streamable HTTP MCP: ${origin}/mcp

## Key Defaults
- Light-only ink floor: #001970 on #ffffff ground.
- Worker billing scope: run_worker_first restricted to ["/mcp", "/api/*"].
- AI-assisted structure and copy reviewed before release.
`;
  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
};
