// Creates (or promotes) the admin account using values from .env.
// This is the ONLY way to get an admin: signup always makes a 'user'.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

(async () => {
  try {
    const name = process.env.ADMIN_NAME || 'Footloop Admin';
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!email || password.length < 8) {
      throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD (8+ chars) in .env');
    }
    const hash = await bcrypt.hash(password, 12);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
      [name, email, hash]
    );
    console.log(`Admin ready: ${email}`);
  } catch (err) {
    console.error('Seeding admin failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
