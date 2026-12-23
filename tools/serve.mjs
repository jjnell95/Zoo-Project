// Serves dist/ on http://localhost:5173
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, normalize, join } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
createServer(async (q, r) => { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''); try { const f = join('dist', p === '/' ? 'index.html' : p); r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }); r.end(await readFile(f)); } catch { r.writeHead(404); r.end('Not found'); } }).listen(+(process.env.PORT ?? 5173), '127.0.0.1', () => console.log('http://localhost:' + (process.env.PORT ?? 5173)));
