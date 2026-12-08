// Local static HTTP server for Monsoon Cup (serves game/ on 127.0.0.1:8080).
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = resolve(dirname(fileURLToPath(import.meta.url)), 'game');

function resolvePort(argv: string[]): number {
  const idx = argv.indexOf('--port');
  if (idx !== -1 && idx + 1 < argv.length) {
    const parsed = Number.parseInt(argv[idx + 1]!, 10);
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
      return parsed;
    }
  }
  return 8080;
}

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
};

const port = resolvePort(process.argv.slice(2));

const server = createServer((req, res) => {
  const parsed = new URL(req.url ?? '/', 'http://127.0.0.1');
  let rawPath: string;
  try {
    rawPath = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400).end('Bad Request');
    return;
  }

  if (rawPath === '/' || rawPath.endsWith('/')) {
    rawPath += 'index.html';
  }

  const candidate = resolve(join(gameDir, normalize(rawPath)));
  if (candidate !== gameDir && !candidate.startsWith(gameDir + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let fileSize = 0;
  try {
    const info = statSync(candidate);
    if (!info.isFile()) {
      res.writeHead(404).end('Not Found');
      return;
    }
    fileSize = info.size;
  } catch {
    res.writeHead(404).end('Not Found');
    return;
  }

  const ext = extname(candidate).toLowerCase();
  res.writeHead(200, {
    'content-type': MIME_MAP[ext] ?? 'application/octet-stream',
    'content-length': fileSize,
    'cache-control': 'no-store',
  });
  createReadStream(candidate).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Monsoon Cup serving game/ at http://127.0.0.1:${port}`);
});
