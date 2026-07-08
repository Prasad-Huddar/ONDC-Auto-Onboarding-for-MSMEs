import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function listUsers() {
    try {
        console.log('--- DETAILED USER LIST ---');
        const res = await pool.query('SELECT clerk_user_id, email, name, created_at FROM users;');

        if (res.rows.length === 0) {
            console.log('No users found in the database.');
        } else {
            res.rows.forEach(user => {
                console.log(`Clerk ID: ${user.clerk_user_id}`);
                console.log(`Email:    ${user.email || 'N/A'}`);
                console.log(`Name:     ${user.name || 'N/A'}`);
                console.log(`Joined:   ${user.created_at}`);
                console.log('---------------------------');
            });
        }
    } catch (err) {
        console.error('Error querying users:', err.message);
    } finally {
        await pool.end();
    }
}

listUsers();
