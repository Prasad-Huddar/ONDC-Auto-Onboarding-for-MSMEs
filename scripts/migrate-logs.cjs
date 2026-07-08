// Simple database migration script to add API logs and callback logs tables
const { Client } = require('pg');

async function createTables() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/ondc_dev'
  });

  try {
    await client.connect();
    console.log('Connected to database');

    // Create api_logs table
    await client.query(`
      CREATE TABLE IF NOT EXISTS api_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        endpoint VARCHAR(100) NOT NULL,
        request_payload JSONB,
        response_payload JSONB,
        status VARCHAR(20) NOT NULL,
        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ Created api_logs table');

    // Create callback_logs table
    await client.query(`
      CREATE TABLE IF NOT EXISTS callback_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        endpoint VARCHAR(100) NOT NULL,
        payload JSONB,
        status VARCHAR(20) NOT NULL,
        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    console.log('✅ Created callback_logs table');

    // Create indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_api_logs_user_id ON api_logs(user_id)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_api_logs_endpoint ON api_logs(endpoint)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_callback_logs_user_id ON callback_logs(user_id)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_callback_logs_endpoint ON callback_logs(endpoint)
    `);
    console.log('✅ Created indexes');

    console.log('🎉 Database migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
  } finally {
    await client.end();
  }
}

createTables();