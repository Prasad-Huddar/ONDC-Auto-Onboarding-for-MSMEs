
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function checkConstraints() {
    try {
        const res = await pool.query(`
      SELECT conname, contype, pg_get_constraintdef(pg_constraint.oid) as definition
      FROM pg_constraint
      INNER JOIN pg_class ON pg_constraint.conrelid = pg_class.oid
      WHERE pg_class.relname = 'business_profiles';
    `);
        console.log('--- BUSINESS_PROFILES CONSTRAINTS ---');
        res.rows.forEach(row => {
            console.log(`${row.conname} (${row.contype}): ${row.definition}`);
        });

        const res2 = await pool.query(`
      SELECT conname, contype, pg_get_constraintdef(pg_constraint.oid) as definition
      FROM pg_constraint
      INNER JOIN pg_class ON pg_constraint.conrelid = pg_class.oid
      WHERE pg_class.relname = 'products';
    `);
        console.log('\n--- PRODUCTS CONSTRAINTS ---');
        res2.rows.forEach(row => {
            console.log(`${row.conname} (${row.contype}): ${row.definition}`);
        });

        await pool.end();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkConstraints();
