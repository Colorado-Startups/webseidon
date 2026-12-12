import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';

const port = Number(process.argv[2] ?? process.env.SITE_PORT ?? 3100);
const dir = resolve(process.argv[3] ?? process.env.SITE_DIR ?? 'good');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let candidate = resolve(dir, `.${urlPath}`);
  if (!candidate.startsWith(dir)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }
  if (existsSync(candidate) && statSync(candidate).isDirectory()) {
    candidate = join(candidate, 'index.html');
  }
  if (!existsSync(candidate) || !statSync(candidate).isFile()) {
    res.statusCode = 404;
    res.end('Not found');
    return;
  }
  res.setHeader('Content-Type', MIME[extname(candidate)] ?? 'application/octet-stream');
  createReadStream(candidate).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Fixture server listening on http://127.0.0.1:${port}/ (${dir})`);
});
