// A tiny local web server for the finished game: node tools/serve.mjs, then open http://localhost:5178
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const dist = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
createServer(async (q, s) => { const f = q.url.startsWith('/dev') ? 'dev.html' : 'hidamari.html'; try { const b = await readFile(resolve(dist, f)); s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); s.end(b); } catch { s.writeHead(404); s.end('Build it first: node tools/build.mjs'); } }).listen(5178, '127.0.0.1', () => console.log('http://localhost:5178'));
