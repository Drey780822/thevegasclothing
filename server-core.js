import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const mime = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };

export function createRequestHandler(root) {
  return async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
    const requested = normalize(join(root, pathname === '/' ? 'index.html' : pathname));
    const safePath = requested.startsWith(root) ? requested : join(root, 'index.html');
    try {
      const file = await stat(safePath).then(() => safePath);
      response.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      response.end(await readFile(file));
    } catch {
      response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
      response.end(await readFile(join(root, 'index.html')));
    }
  };
}
