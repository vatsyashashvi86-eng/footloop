// Demo coupons. Safe to re-run (updates existing codes).
require('dotenv').config();
const { pool } = require('../src/db');

const COUPONS = [
  // code, % off, minimum order (Rs), expiry
  ['FIRST10', 10, 1999, null],                      // works for any order of Rs 1,999 or more
  ['FOOTLOOP20', 20, 9999, '2027-12-31 23:59:59'],  // bigger orders only
  ['EXPIRED15', 15, 0, '2020-01-01 00:00:00'],      // already expired: handy for testing the error
];

(async () => {
  try {
    for (const [code, pct, min, exp] of COUPONS) {
      await pool.query(
        `INSERT INTO coupons (code, discount_pct, min_order_amt, expires_at, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (code) DO UPDATE
           SET discount_pct = EXCLUDED.discount_pct, min_order_amt = EXCLUDED.min_order_amt,
               expires_at = EXCLUDED.expires_at, is_active = TRUE`,
        [code, pct, min, exp]
      );
    }
    console.log(`Coupons ready: ${COUPONS.map((c) => c[0]).join(', ')}`);
  } catch (err) {
    console.error('Seeding coupons failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
