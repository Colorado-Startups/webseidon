import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://example.org',
  output: 'static',
  trailingSlash: 'always',
  build: {
    // Emit external /_astro/*.css compatible with strict style-src 'self' CSP.
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      // Keep every module script external under strict script-src 'self' CSP.
      assetsInlineLimit: (filePath) => (filePath.endsWith('.js') ? false : undefined),
    },
  },
  server: { port: 3308 },
  integrations: [sitemap()],
});
