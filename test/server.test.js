import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequestHandler } from '../server-core.js';

const root = fileURLToPath(new URL('../', import.meta.url));

test('serves SPA routes and application modules', async () => {
  const handler = createRequestHandler(root);
  const invoke = async (path) => {
    const result = { status: 0, headers: {}, body: '' };
    await handler(
      { url: path, headers: { host: 'localhost' } },
      { writeHead: (status, headers) => { result.status = status; result.headers = headers; }, end: (body) => { result.body = body.toString(); } },
    );
    return result;
  };
  for (const path of ['/', '/shop', '/collections/avant-garde', '/collections/graphic-street-wear', '/collections/silhouette-couture', '/products/oracle-panel-jacket', '/cart', '/checkout', '/custom-design', '/account', '/admin']) {
    const response = await invoke(path);
    assert.equal(response.status, 200, path);
    assert.match(response.body, /THEVEGASCLOTHING/, path);
  }
  const app = await invoke('/src/app.js');
  assert.equal(app.headers['content-type'], 'text/javascript');
});
