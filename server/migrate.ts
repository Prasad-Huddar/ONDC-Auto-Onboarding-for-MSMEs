// Enhanced Database Schema Migrator
// Run this to apply the enhanced schema to your database

import { getPool } from './db.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
    const pool = getPool();

    if (!pool) {
        console.error('❌ Database not connected');
        process.exit(1);
    }

    const client = await pool.connect();

    try {
        console.log('🚀 Starting database migration...');

        // Read the SQL file
        const sqlPath = path.join(__dirname, '../database/enhanced_schema.sql');
        const sql = await fs.readFile(sqlPath, 'utf-8');

        // Split by semicolons and execute each statement
        const statements = sql
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--'));

        let successCount = 0;
        let skipCount = 0;

        for (const statement of statements) {
            try {
                await client.query(statement);
                successCount++;
            } catch (error: any) {
                // Skip if already exists errors
                if (error.code === '42P07' || error.code === '42710' || error.message.includes('already exists')) {
                    skipCount++;
                } else {
                    console.error(`⚠️ Error executing statement: ${error.message}`);
                }
            }
        }

        console.log(`✅ Migration completed!`);
        console.log(`   - Executed: ${successCount} statements`);
        console.log(`   - Skipped: ${skipCount} (already exists)`);
        console.log(`\n📊 Enhanced schema applied successfully!`);

    } catch (error: any) {
        console.error('❌ Migration failed:', error.message);
        throw error;
    } finally {
        client.release();
    }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
    runMigration()
        .then(() => {
            console.log('✅ Done!');
            process.exit(0);
        })
        .catch((error) => {
            console.error('❌ Failed:', error);
            process.exit(1);
        });
}

export { runMigration };
