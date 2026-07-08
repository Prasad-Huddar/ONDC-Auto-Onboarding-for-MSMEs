const pg = require('pg');
const { Pool } = pg;
const pool = new Pool({
  user: 'postgres',
  password: '123',
  host: 'localhost',
  port: 5432,
  database: 'ondc'
});

(async () => {
  const client = await pool.connect();
  try {
    const result = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'products' AND column_name IN ($1, $2)",
      ['fulfillment_type', 'country_of_origin']
    );
    console.log('Columns found:', result.rows.map(row => row.column_name));
  } catch (e) {
    console.error(e.message);
  } finally {
    client.release();
    await pool.end();
  }
})();
