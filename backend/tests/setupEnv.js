// backend/tests/setupEnv.js
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, '../.env.test');

config({ path: envPath });

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}
