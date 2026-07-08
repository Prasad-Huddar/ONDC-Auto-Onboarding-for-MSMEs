
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function checkConstraints() {
    try {
        const tables = ['business_profiles', 'products', 'documents'];
        for (const table of tables) {
            const res = await pool.query(`
        SELECT conname, contype, pg_get_constraintdef(pg_constraint.oid) as definition
        FROM pg_constraint
        INNER JOIN pg_class ON pg_constraint.conrelid = pg_class.oid
        WHERE pg_class.relname = $1;
      `, [table]);
            console.log(`\n--- ${table.toUpperCase()} CONSTRAINTS ---`);
            res.rows.forEach(row => {
                console.log(`${row.conname} (${row.contype}): ${row.definition}`);
            });
        }

        await pool.end();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkConstraints();
