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

async function inspectUsers() {
    try {
        console.log('\n🔍 --- DATABASE USER INSPECTION ---');

        // 1. Check Users table
        const userRes = await pool.query('SELECT id, email, name, created_at FROM users ORDER BY created_at DESC');
        console.log(`\nFound ${userRes.rowCount} users in the 'users' table:`);

        for (const user of userRes.rows) {
            console.log(`\n- Clerk User ID: ${user.id}`);
            console.log(`  Email:         ${user.email || 'None (Email syncing from Clerk not implemented)'}`);
            console.log(`  Name:          ${user.name || 'None'}`);
            console.log(`  Created:       ${user.created_at}`);

            // Check for associated business profiles
            const profileRes = await pool.query('SELECT business_name, email as profile_email FROM business_profiles WHERE user_id = $1', [user.id]);
            if (profileRes.rowCount > 0) {
                console.log(`  Business Profile: ${profileRes.rows[0].business_name} (${profileRes.rows[0].profile_email || 'No email'})`);
            } else {
                console.log(`  Business Profile: Not created yet`);
            }

            // Check for products
            const productCount = await pool.query('SELECT COUNT(*) FROM products WHERE user_id = $1', [user.id]);
            console.log(`  Products Count:   ${productCount.rows[0].count}`);
        }

    } catch (err) {
        console.error('❌ Error:', err.message);
    } finally {
        await pool.end();
    }
}

inspectUsers();
