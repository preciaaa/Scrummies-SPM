// backend/scripts/prepareIntegrationTestDb.js
import { config } from 'dotenv';
import { promises as fs } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { Client } from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..', '..');
const backendDir = path.resolve(__dirname, '..');

const envCandidates = [
  path.join(backendDir, '.env.test'),
  path.join(backendDir, '.env'),
];

const args = process.argv.slice(2);
const shouldReset = args.includes('--reset');

for (const envPath of envCandidates) {
  try {
    await fs.access(envPath);
    config({ path: envPath, override: false });
  } catch {
    // ignore missing env files
  }
}

const connectionString = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;

if (!connectionString) {
  console.error('ERROR: TEST_DATABASE_URL (or DATABASE_URL) must be set to run migrations.');
  process.exit(1);
}

const migrationsDir = path.join(projectRoot, 'database', 'migrations');
const seedsDir = path.join(backendDir, 'tests', 'integration', 'seeds');

async function collectSqlFiles(dir) {
  try {
    const entries = await fs.readdir(dir);
    return entries
      .filter((file) => file.endsWith('.sql'))
      .sort()
      .map((file) => ({
        name: file,
        path: path.join(dir, file),
      }));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function executeSql(client, file) {
  const sql = await fs.readFile(file.path, 'utf-8');
  if (!sql.trim()) {
    return;
  }

  console.log(`Running ${file.name}`);
  await client.query(sql);
}

async function resetDatabase(client) {
  const tables = [
    'public.notification',
    'public.comment',
    'public.task_collaborator',
    'public.task',
    'public.project_collaborator',
    'public.project',
  ];

  if (tables.length === 0) {
    return;
  }

  console.log('Resetting integration tables...');
  const truncateStatement = `TRUNCATE TABLE ${tables.join(', ')} RESTART IDENTITY CASCADE;`;
  await client.query(truncateStatement);
}

async function main() {
  const migrations = await collectSqlFiles(migrationsDir);
  const seeds = await collectSqlFiles(seedsDir);

  if (migrations.length === 0 && seeds.length === 0) {
    console.warn('WARNING: No migration or seed files found. Nothing to run.');
    return;
  }

  const client = new Client({ connectionString });
  await client.connect();

  try {
    if (shouldReset) {
      await resetDatabase(client);
    }

    for (const file of migrations) {
      await executeSql(client, file);
    }

    for (const file of seeds) {
      await executeSql(client, file);
    }

    console.log('Database prepared for integration tests.');
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('ERROR: Failed to prepare database:', error);
  process.exit(1);
});
