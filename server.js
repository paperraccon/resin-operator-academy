import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm'
};

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }

  const requested = path.resolve(root, pathname === '/' ? 'index.html' : `.${pathname}`);
  if (!requested.startsWith(root + path.sep) && requested !== path.join(root, 'index.html')) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let file = requested;
  if (!existsSync(file) || !statSync(file).isFile()) {
    if (path.extname(pathname)) {
      res.writeHead(404).end('Not found');
      return;
    }
    file = path.join(root, 'index.html');
  }

  res.writeHead(200, {
    'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': file.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable'
  });
  createReadStream(file).pipe(res);
});

if (!existsSync(root)) {
  console.error('Build directory "dist" not found. Run "npm run build:web" first.');
  process.exit(1);
}

const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => {
  console.log(`Resin Operator Academy is listening on port ${port}`);
});
