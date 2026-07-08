import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function checkDatabase() {
    let output = '';
    try {
        output += '--- COMPREHENSIVE DB CHECK ---\n';

        const tables = ['users', 'business_profiles', 'products', 'documents', 'bpp_configurations'];

        for (const table of tables) {
            try {
                const res = await pool.query(`SELECT count(*) FROM ${table}`);
                output += `${table}: ${res.rows[0].count} records\n`;
            } catch (e) {
                output += `${table}: Error or table doesn't exist\n`;
            }
        }

        output += '\n--- USER IDS FOUND IN BUSINESS PROFILES ---\n';
        const businessRes = await pool.query('SELECT DISTINCT user_id FROM business_profiles;');
        businessRes.rows.forEach(row => {
            output += `- ${row.user_id}\n`;
        });

        output += '\n--- RECENT PRODUCTS ---\n';
        const productRes = await pool.query('SELECT name, user_id FROM products LIMIT 5;');
        productRes.rows.forEach(p => {
            output += `- ${p.name} (by ${p.user_id})\n`;
        });

        output += '\n--- END ---';
        fs.writeFileSync(path.join(__dirname, 'db-report.txt'), output);
        console.log('Report updated in scripts/db-report.txt');
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await pool.end();
    }
}

checkDatabase();
