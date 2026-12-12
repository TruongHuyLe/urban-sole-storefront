import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const { productsApi, sendJson } = await import('./products-api.mjs');
const { checkoutApi, handlesCheckout } = await import('./checkout-api.mjs');

const root = fileURLToPath(new URL('./public', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
const port = Number(process.env.PORT || 5173);

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    if (handlesCheckout(url.pathname)) return checkoutApi(req, res, url.pathname);
    if (req.method === 'GET') return productsApi(url, res);
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { message: 'Phương thức không được hỗ trợ.' });
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const relative = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = resolve(root, '.' + relative);
    const type = types[extname(file)];
    if (!file.startsWith(root + sep) || !type) throw new Error('Unknown file');
    const info = await stat(file);
    if (!info.isFile()) throw new Error('Expected file');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
