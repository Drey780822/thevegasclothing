import { createServer } from 'node:http';
import { createRequestHandler } from './server-core.js';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
createServer(createRequestHandler(root)).listen(port, () => console.log(`THEVEGASCLOTHING is ready at http://localhost:${port}`));
