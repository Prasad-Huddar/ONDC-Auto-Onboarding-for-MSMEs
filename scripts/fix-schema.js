
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function fixSchema() {
    try {
        console.log('Fixing products table schema...');

        // Add missing columns used by services
        const queries = [
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS cv_analysis JSONB',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS nlp_analysis JSONB',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS ai_confidence DECIMAL(5,2)',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS processing_status VARCHAR(50) DEFAULT \'pending\'',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS error_message TEXT',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS colors JSONB',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS specifications JSONB',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS features JSONB',
            'ALTER TABLE products ADD COLUMN IF NOT EXISTS keywords JSONB'
        ];

        for (const query of queries) {
            await pool.query(query);
            console.log(`Executed: ${query}`);
        }

        console.log('✅ Schema fixed successfully');
        await pool.end();
    } catch (err) {
        console.error('❌ Failed to fix schema:', err);
        process.exit(1);
    }
}

fixSchema();
