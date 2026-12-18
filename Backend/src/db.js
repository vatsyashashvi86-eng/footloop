require('dotenv').config();
const { Pool, types } = require('pg');

// Our timestamps are TIMESTAMP (no zone). Keep everything in UTC so order times are right
// whether the database is local, on Neon or on Supabase, and wherever Node runs.
types.setTypeParser(1114, (v) => new Date(v.replace(' ', 'T') + 'Z'));

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Copy .env.example to .env and fill it in.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

pool.on('connect', (client) => { client.query("SET TIME ZONE 'UTC'").catch(() => {}); });
pool.on('error', (err) => console.error('Unexpected database error:', err.message));

// Simple query helper: query('SELECT ... WHERE id = $1', [id])
const query = (text, params) => pool.query(text, params);

// Run several queries as ONE all-or-nothing unit (used later for checkout:
// decrement stock + create order + clear cart).
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
