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

async function listAllUsers() {
    try {
        console.log('\n--- ALL SIGNED UP ACCOUNTS IN DATABASE ---');

        const res = await pool.query(`
            SELECT 
                u.id as clerk_id, 
                u.email as auth_email, 
                u.created_at,
                bp.business_name,
                bp.email as profile_email
            FROM users u
            LEFT JOIN business_profiles bp ON u.id = bp.user_id
            ORDER BY u.created_at DESC
        `);

        if (res.rows.length === 0) {
            console.log('No accounts found.');
        } else {
            res.rows.forEach((user, index) => {
                console.log(`\nAccount #${index + 1}:`);
                console.log(`  Clerk ID:       ${user.clerk_id}`);
                console.log(`  Auth Email:     ${user.auth_email || 'Not synced from Clerk yet'}`);
                console.log(`  Profile Email:  ${user.profile_email || 'Not provided'}`);
                console.log(`  Business:       ${user.business_name || 'None'}`);
                console.log(`  Signed Up At:   ${user.created_at}`);
                console.log('  ------------------------------------------');
            });
        }

    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await pool.end();
    }
}

listAllUsers();
