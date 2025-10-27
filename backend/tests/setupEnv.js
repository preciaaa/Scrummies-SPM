// backend/tests/setupEnv.js
import http from 'http';
import path from 'path';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import app from '../app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, '../.env.test');
config({ path: envPath });

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}

const HOST = '127.0.0.1';

async function startServer() {
  if (globalThis.__TEST_SERVER__) {
    process.env.BACKEND_URL = `http://${HOST}:${globalThis.__TEST_SERVER_PORT__}`;
    return;
  }

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, HOST, resolve));
  const { port } = server.address();

  globalThis.__TEST_SERVER__ = server;
  globalThis.__TEST_SERVER_PORT__ = port;
  process.env.BACKEND_URL = `http://${HOST}:${port}`;

  process.on('exit', () => {
    try {
      server.close();
    } catch (err) {
      // ignore
    }
  });
}

await startServer();
