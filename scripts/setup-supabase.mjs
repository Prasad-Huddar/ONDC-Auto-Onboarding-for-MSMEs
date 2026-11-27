import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import pg from 'pg';

const { Pool } = pg;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL is not set in .env');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });

  const sqlPath = path.join(process.cwd(), 'database', 'supabase_setup.sql');
  const sql = await fs.readFile(sqlPath, 'utf-8');

  const client = await pool.connect();
  try {
    console.log('Connected to Supabase PostgreSQL:', new URL(connectionString).hostname);
    await client.query(sql);

    const tablesRes = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
    );
    console.log('Verified public tables (' + tablesRes.rows.length + '):');
    for (const row of tablesRes.rows) {
      console.log('  -', row.tablename);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Supabase setup failed:', err.message);
  process.exit(1);
});
