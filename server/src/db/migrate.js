import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { createPool } from './index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runMigration() {
  const connectionString = config.directUrl || config.databaseUrl;
  if (!connectionString) {
    console.error('Migration failed: DIRECT_URL or DATABASE_URL must be set in server/.env');
    process.exit(1);
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  const pool = createPool(connectionString);

  try {
    await pool.query(sql);
    console.log('LeakLens database migration completed successfully.');
  } finally {
    await pool.end();
  }
}

runMigration().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
