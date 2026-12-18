const express = require('express');
const { query } = require('../db');

const router = express.Router();

const CATEGORIES = ['running', 'casual', 'basketball'];
const SIZES = [6, 7, 8, 9, 10, 11];

// ?brand=Nike&brand=Puma  or  ?brand=Nike,Puma  -> ['Nike','Puma']
const asList = (v) =>
  [].concat(v ?? []).flatMap((x) => String(x).split(',')).map((s) => s.trim()).filter(Boolean);

// '' / undefined -> null (not given), digits -> number, anything else -> NaN (invalid)
const asInt = (v) => (v === undefined || v === '' ? null : /^\d+$/.test(String(v)) ? Number(v) : NaN);

const bad = (res, msg) => res.status(400).json({ error: msg });

// GET /api/products/filters  -> the choices to show in the filter UI
router.get('/filters', async (req, res, next) => {
  try {
    const [brands, price] = await Promise.all([
      query(`SELECT b.name FROM brands b
             WHERE EXISTS (SELECT 1 FROM products p WHERE p.brand_id = b.id AND p.is_active)
             ORDER BY b.name`),
      query('SELECT MIN(price) AS min, MAX(price) AS max FROM products WHERE is_active = TRUE'),
    ]);
    res.json({
      brands: brands.rows.map((r) => r.name),
      categories: CATEGORIES,
      sizes: SIZES,
      priceMin: price.rows[0].min,
      priceMax: price.rows[0].max,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products?brand=&size=&minPrice=&maxPrice=&category=&q=&sort=
// size=9 means "only shoes that have stock in UK 9".
router.get('/', async (req, res, next) => {
  try {
    const where = ['p.is_active = TRUE'];
    const params = [];
    const add = (value) => { params.push(value); return `$${params.length}`; };

    const brands = asList(req.query.brand);
    if (brands.length) where.push(`b.name = ANY(${add(brands)}::text[])`);

    const categories = asList(req.query.category);
    if (categories.some((c) => !CATEGORIES.includes(c))) return bad(res, 'Unknown category.');
    if (categories.length) where.push(`p.category = ANY(${add(categories)}::text[])`);

    const size = asInt(req.query.size);
    if (Number.isNaN(size) || (size !== null && !SIZES.includes(size)))
      return bad(res, 'Size must be between UK 6 and UK 11.');
    if (size !== null) {
      where.push(`EXISTS (SELECT 1 FROM product_sizes s
                          WHERE s.product_id = p.id AND s.size_uk = ${add(size)} AND s.stock > 0)`);
    }

    const minPrice = asInt(req.query.minPrice);
    const maxPrice = asInt(req.query.maxPrice);
    if (Number.isNaN(minPrice) || Number.isNaN(maxPrice)) return bad(res, 'Prices must be whole numbers.');
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice)
      return bad(res, 'Minimum price cannot be higher than maximum price.');
    if (minPrice !== null) where.push(`p.price >= ${add(minPrice)}`);
    if (maxPrice !== null) where.push(`p.price <= ${add(maxPrice)}`);

    const q = String(req.query.q || '').trim().slice(0, 60);
    if (q) {
      const like = add(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
      where.push(`(p.name ILIKE ${like} OR b.name ILIKE ${like})`);
    }

    // Whitelist: user input never goes straight into the ORDER BY
    const ORDER = {
      featured: 'p.id ASC',
      price_asc: 'p.price ASC, p.id ASC',
      price_desc: 'p.price DESC, p.id ASC',
      newest: 'p.created_at DESC, p.id DESC',
    };
    const orderBy = ORDER[req.query.sort] || ORDER.featured;

    const { rows } = await query(
      `SELECT p.id, p.name, p.price, p.image_url, p.category, b.name AS brand,
              json_agg(json_build_object('id', ps.id, 'size', ps.size_uk, 'stock', ps.stock)
                       ORDER BY ps.size_uk) AS sizes
       FROM products p
       JOIN brands b ON b.id = p.brand_id
       JOIN product_sizes ps ON ps.product_id = p.id
       WHERE ${where.join(' AND ')}
       GROUP BY p.id, b.name
       ORDER BY ${orderBy}`,
      params
    );

    res.json({ count: rows.length, products: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id  -> one shoe with stock for every size
router.get('/:id', async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'Shoe not found.' });

    const { rows } = await query(
      `SELECT p.id, p.name, p.price, p.image_url, p.description, p.features, p.category,
              b.name AS brand
       FROM products p JOIN brands b ON b.id = p.brand_id
       WHERE p.id = $1 AND p.is_active = TRUE`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Shoe not found.' });

    const sizes = await query(
      'SELECT id, size_uk AS size, stock FROM product_sizes WHERE product_id = $1 ORDER BY size_uk',
      [req.params.id]
    );

    res.json({ product: { ...rows[0], sizes: sizes.rows } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
