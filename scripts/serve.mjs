/**
 * Minimal static server for /dist with optional rebuild-on-change.
 *
 *   node scripts/serve.mjs            serve dist on http://127.0.0.1:8080
 *   node scripts/serve.mjs --watch    rebuild when src/ or public/ change
 *   PORT=3000 node scripts/serve.mjs  choose another port
 */
import { createReadStream, existsSync, statSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function safeBuild() {
  try { build(); } catch (err) { console.error(`Build failed: ${err.message}`); }
}

if (process.argv.includes('--watch')) {
  safeBuild();
  let timer;
  for (const dir of ['src', 'public']) {
    watch(join(ROOT, dir), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(safeBuild, 120);
    });
  }
  console.log('Watching src/ and public/ for changes');
} else if (!existsSync(join(DIST, 'index.html'))) {
  safeBuild();
}

createServer((req, res) => {
  let path;
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }
  let file = join(DIST, path);
  if (!file.startsWith(DIST)) { res.writeHead(403).end('Forbidden'); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;

  let status = 200;
  if (!existsSync(file)) { status = 404; file = join(DIST, '404.html'); }

  // dist/ is wiped and rewritten on every rebuild, so a file can vanish between the
  // existence check and the read. Answer 503 instead of crashing the server.
  const stream = createReadStream(file);
  stream.on('open', () => {
    res.writeHead(status, {
      'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    stream.pipe(res);
  });
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(503, { 'Retry-After': '1', 'Content-Type': 'text/plain' });
    res.end('Rebuilding, refresh in a moment.');
  });
}).listen(PORT, HOST, () => console.log(`Serving dist/ at http://${HOST}:${PORT}`));
