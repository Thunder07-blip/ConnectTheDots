import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = process.env.HOST || '127.0.0.1';
const BASE_PORT = parsePort(process.argv.slice(2)) ?? Number(process.env.PORT || 3000);
const HAS_EXPLICIT_PORT = process.argv.some((a) => a === '--port' || a.startsWith('--port=')) || Boolean(process.env.PORT);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function parsePort(args) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) return Number(args[i + 1]);
    if (args[i].startsWith('--port=')) return Number(args[i].slice('--port='.length));
  }
  return null;
}

/** Resolve a request URL path safely inside ROOT, or return null if invalid. */
function resolvePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  const rel = decoded.replace(/^\/+/, '');
  const resolved = path.resolve(ROOT, rel);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) return null;
  return resolved;
}

function sendError(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendError(res, 405, 'Method Not Allowed');
  }

  let filePath = resolvePath(req.url || '/');
  if (!filePath) return sendError(res, 400, 'Bad Request');

  fs.stat(filePath, (err, stat) => {
    if (err) return sendError(res, 404, 'Not Found');

    if (stat.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      return fs.stat(filePath, (dirErr, dirStat) => {
        if (dirErr || !dirStat.isFile()) return sendError(res, 404, 'Not Found');
        streamFile(req, res, filePath, dirStat.size);
      });
    }

    if (!stat.isFile()) return sendError(res, 404, 'Not Found');
    streamFile(req, res, filePath, stat.size);
  });
});

function streamFile(req, res, filePath, size) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': size,
    'Cache-Control': 'no-store',
  });
  if (req.method === 'HEAD') return res.end();

  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) sendError(res, 500, 'Internal Server Error');
    else res.destroy();
  });
  stream.pipe(res);
}

function listen(port) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && !HAS_EXPLICIT_PORT && port < BASE_PORT + 20) {
      listen(port + 1);
      return;
    }
    console.error(`Failed to start server on ${HOST}:${port}:`, err.message);
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    console.log(`Serving ${ROOT}`);
    console.log(`Local: http://localhost:${port}`);
    console.log(`       http://${HOST}:${port}`);
  });
}

listen(BASE_PORT);
