// Fills the store with 24 shoes from 4 brands, each with stock for UK 6 to UK 11.
//   npm run seed:products             -> only runs if the products table is empty
//   npm run seed:products -- --reset  -> DEV ONLY: wipes products, sizes, carts, reviews and
//                                        order lines, then re-seeds from scratch
require('dotenv').config();
const { pool, withTransaction } = require('../src/db');
const shoes = require('./data/shoes');

const SIZES = [6, 7, 8, 9, 10, 11];
// Predictable "random" stock so every run gives the same data. Includes several 0s
// (sold-out sizes) and some low numbers (1 to 3) to show "low stock" messages.
const STOCK_LEVELS = [0, 0, 1, 2, 3, 5, 8, 10, 12, 15, 20];
const stockFor = (shoeIndex, size) => STOCK_LEVELS[(shoeIndex * 7 + size * 13) % STOCK_LEVELS.length];

(async () => {
  try {
    const reset = process.argv.includes('--reset');
    const { rows: [{ count }] } = await pool.query('SELECT COUNT(*)::int AS count FROM products');

    if (count > 0 && !reset) {
      console.log(`Products table already has ${count} shoes. Nothing to do. (Use -- --reset in development to start over.)`);
      return;
    }

    await withTransaction(async (client) => {
      if (reset) await client.query('TRUNCATE products RESTART IDENTITY CASCADE');

      const brandIds = {};
      for (const name of [...new Set(shoes.map((s) => s.brand))]) {
        const { rows } = await client.query(
          `INSERT INTO brands (name) VALUES ($1)
           ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
          [name]
        );
        brandIds[name] = rows[0].id;
      }

      for (let i = 0; i < shoes.length; i++) {
        const s = shoes[i];
        const { rows } = await client.query(
          `INSERT INTO products (brand_id, name, price, image_url, description, features, category)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [brandIds[s.brand], s.name, s.price, s.image_url, s.description, s.features, s.category]
        );
        for (const size of SIZES) {
          await client.query(
            'INSERT INTO product_sizes (product_id, size_uk, stock) VALUES ($1, $2, $3)',
            [rows[0].id, size, stockFor(i, size)]
          );
        }
      }
    });

    console.log(`Seeded ${shoes.length} shoes across ${new Set(shoes.map((s) => s.brand)).size} brands, with stock for UK ${SIZES[0]} to UK ${SIZES[SIZES.length - 1]}.`);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
