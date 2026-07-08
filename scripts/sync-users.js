
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function syncUsers() {
    try {
        console.log('Syncing users from business_profiles and products...');

        const res1 = await pool.query(`
      INSERT INTO users (id, created_at, updated_at)
      SELECT DISTINCT user_id, NOW(), NOW()
      FROM business_profiles
      ON CONFLICT (id) DO NOTHING
      RETURNING id;
    `);
        console.log(`Synced ${res1.rowCount} users from business_profiles`);

        const res2 = await pool.query(`
      INSERT INTO users (id, created_at, updated_at)
      SELECT DISTINCT user_id, NOW(), NOW()
      FROM products
      ON CONFLICT (id) DO NOTHING
      RETURNING id;
    `);
        console.log(`Synced ${res2.rowCount} users from products`);

        const countRes = await pool.query('SELECT count(*) FROM users');
        console.log(`Total users in table: ${countRes.rows[0].count}`);

        await pool.end();
    } catch (err) {
        console.error('❌ Sync failed:', err);
        process.exit(1);
    }
}

syncUsers();
