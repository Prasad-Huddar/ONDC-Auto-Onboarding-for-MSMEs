
import pg from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function checkConstraints() {
    let output = '';
    try {
        const tables = ['business_profiles', 'products', 'documents'];
        for (const table of tables) {
            const res = await pool.query(`
        SELECT conname, contype, pg_get_constraintdef(pg_constraint.oid) as definition
        FROM pg_constraint
        INNER JOIN pg_class ON pg_constraint.conrelid = pg_class.oid
        WHERE pg_class.relname = $1;
      `, [table]);
            output += `\n--- ${table.toUpperCase()} CONSTRAINTS ---\n`;
            res.rows.forEach(row => {
                output += `${row.conname} (${row.contype}): ${row.definition}\n`;
            });
        }

        fs.writeFileSync('db-constraints.txt', output);
        await pool.end();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkConstraints();
