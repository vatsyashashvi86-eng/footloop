const express = require('express');
const { query, withTransaction } = require('../db');
const { AppError } = require('../lib/errors');

// Mounted as: app.use('/api/admin', requireAuth, requireAdmin, adminRoutes)
//  - requireAuth loads the user FRESH from the database on every request, so the role checked by
//    requireAdmin is the one in the DB right now (not something stored in the login token).
//  - Nothing in this file reads a role from the request.
const router = express.Router();

const CATEGORIES = ['running', 'casual', 'basketball'];
const SIZES = [6, 7, 8, 9, 10, 11];
const STATUSES = ['paid', 'shipped', 'delivered', 'cancelled'];
// Allowed status moves. Cancelling is only possible before shipping, and puts the stock back.
const NEXT = { paid: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] };
const MAX_STOCK = 9999;
const PLACEHOLDER_IMAGE = '/shoes/placeholder.svg';

const isId = (v) => /^\d{1,9}$/.test(String(v));
const str = (v) => String(v ?? '').trim();
const toInt = (v) => (typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v.trim())) ? Number(v) : NaN);
const validationError = (fields) => new AppError(400, 'Please fix the highlighted fields.', { code: 'VALIDATION', fields });

// ---------- helpers ----------
const PRODUCT_SELECT = `
  SELECT p.id, p.name, p.price, p.image_url, p.description, p.features, p.category, p.is_active,
         b.name AS brand,
         json_agg(json_build_object('id', ps.id, 'size', ps.size_uk, 'stock', ps.stock) ORDER BY ps.size_uk) AS sizes
  FROM products p
  JOIN brands b ON b.id = p.brand_id
  JOIN product_sizes ps ON ps.product_id = p.id`;

const shapeProduct = (r) => ({
  id: r.id, brand: r.brand, name: r.name, price: r.price, imageUrl: r.image_url,
  description: r.description || '', features: r.features || '', category: r.category,
  isActive: r.is_active, sizes: r.sizes, totalStock: r.sizes.reduce((n, s) => n + s.stock, 0),
});

async function loadProduct(run, id) {
  const { rows } = await run(`${PRODUCT_SELECT} WHERE p.id = $1 GROUP BY p.id, b.name`, [id]);
  return rows[0] ? shapeProduct(rows[0]) : null;
}

async function brandId(run, name) {
  const { rows: [b] } = await run('SELECT id FROM brands WHERE LOWER(name) = LOWER($1)', [name]);
  if (b) return b.id;
  const { rows: [nb] } = await run('INSERT INTO brands (name) VALUES ($1) RETURNING id', [name]);
  return nb.id;
}

// Validates shoe fields. partial=true (edit): only the fields that were sent are checked.
function validateProduct(b, partial) {
  const out = {};
  const errs = {};
  const want = (k) => !partial || b[k] !== undefined;

  if (want('brand')) {
    const v = str(b.brand);
    if (v.length < 2 || v.length > 50) errs.brand = 'Brand must be 2 to 50 characters.'; else out.brand = v;
  }
  if (want('name')) {
    const v = str(b.name);
    if (v.length < 2 || v.length > 150) errs.name = 'Name must be 2 to 150 characters.'; else out.name = v;
  }
  if (want('price')) {
    const v = toInt(b.price);
    if (!Number.isInteger(v) || v < 1 || v > 1000000) errs.price = 'Price must be a whole number of rupees (1 to 10,00,000).'; else out.price = v;
  }
  if (want('category')) {
    if (!CATEGORIES.includes(b.category)) errs.category = 'Choose running, casual or basketball.'; else out.category = b.category;
  }
  if (b.imageUrl !== undefined || !partial) {
    const v = str(b.imageUrl);
    if (!v) { if (!partial) out.imageUrl = PLACEHOLDER_IMAGE; else errs.imageUrl = 'Image URL cannot be empty.'; }
    else if (v.length > 500 || !/^(https?:\/\/|\/(?!\/))\S+$/.test(v)) errs.imageUrl = 'Use a full https:// link, or a path like /shoes/name.svg.';
    else out.imageUrl = v;
  }
  if (b.description !== undefined) {
    const v = str(b.description);
    if (v.length > 1000) errs.description = 'Description is too long (max 1000 characters).'; else out.description = v || null;
  }
  if (b.features !== undefined) {
    const lines = (Array.isArray(b.features) ? b.features : String(b.features).split('\n')).map(str).filter(Boolean);
    if (lines.length > 6 || lines.some((l) => l.length > 150)) errs.features = 'Up to 6 feature lines, each under 150 characters.';
    else out.features = lines.length ? lines.join('\n') : null;
  }
  if (partial && b.isActive !== undefined) {
    if (typeof b.isActive !== 'boolean') errs.isActive = 'isActive must be true or false.'; else out.isActive = b.isActive;
  }
  if (Object.keys(errs).length) throw validationError(errs);
  return out;
}

// ---------- GET /api/admin/ping, /stats, /brands ----------
router.get('/ping', (req, res) => res.json({ ok: true, message: `Welcome, ${req.user.name}` }));

router.get('/stats', async (req, res, next) => {
  try {
    const { rows: [s] } = await query(
      `SELECT (SELECT count(*)::int FROM orders) AS orders,
              (SELECT COALESCE(SUM(total), 0)::int FROM orders WHERE status <> 'cancelled') AS revenue,
              (SELECT count(*)::int FROM orders WHERE status = 'paid') AS to_ship,
              (SELECT count(*)::int FROM products WHERE is_active) AS active_products,
              (SELECT count(*)::int FROM products WHERE NOT is_active) AS inactive_products,
              (SELECT count(*)::int FROM product_sizes ps JOIN products p ON p.id = ps.product_id
                 WHERE p.is_active AND ps.stock BETWEEN 1 AND 3) AS low_stock_sizes,
              (SELECT count(*)::int FROM product_sizes ps JOIN products p ON p.id = ps.product_id
                 WHERE p.is_active AND ps.stock = 0) AS sold_out_sizes`
    );
    res.json({
      stats: {
        orders: s.orders, revenue: s.revenue, toShip: s.to_ship,
        activeProducts: s.active_products, inactiveProducts: s.inactive_products,
        lowStockSizes: s.low_stock_sizes, soldOutSizes: s.sold_out_sizes,
      },
    });
  } catch (err) { next(err); }
});

router.get('/brands', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT name FROM brands ORDER BY name');
    res.json({ brands: rows.map((r) => r.name) });
  } catch (err) { next(err); }
});

// ---------- Shoes ----------
// GET /api/admin/products  -> every shoe, including deactivated ones, with stock per size
router.get('/products', async (req, res, next) => {
  try {
    const { rows } = await query(`${PRODUCT_SELECT} GROUP BY p.id, b.name ORDER BY p.id`);
    res.json({ products: rows.map(shapeProduct) });
  } catch (err) { next(err); }
});

// POST /api/admin/products  -> new shoe + its six size rows (UK 6 to 11)
router.post('/products', async (req, res, next) => {
  try {
    const v = validateProduct(req.body, false);

    // optional starting stock: { "6": 4, "7": 10, ... }, anything not given starts at 0
    const given = req.body.stock && typeof req.body.stock === 'object' ? req.body.stock : {};
    const stock = {};
    const errs = {};
    for (const size of SIZES) {
      const raw = given[size];
      const n = raw === undefined || raw === '' ? 0 : toInt(raw);
      if (!Number.isInteger(n) || n < 0 || n > MAX_STOCK) errs.stock = `Stock must be a whole number from 0 to ${MAX_STOCK}.`;
      stock[size] = n;
    }
    if (errs.stock) throw validationError(errs);

    const product = await withTransaction(async (client) => {
      const run = (t, p) => client.query(t, p);
      const bId = await brandId(run, v.brand);
      const { rows: [p] } = await run(
        `INSERT INTO products (brand_id, name, price, image_url, description, features, category)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [bId, v.name, v.price, v.imageUrl, v.description ?? null, v.features ?? null, v.category]
      );
      for (const size of SIZES) {
        await run('INSERT INTO product_sizes (product_id, size_uk, stock) VALUES ($1, $2, $3)', [p.id, size, stock[size]]);
      }
      return loadProduct(run, p.id);
    });

    res.status(201).json({ product });
  } catch (err) { next(err); }
});

// PATCH /api/admin/products/:id  -> edit any of the fields (also used to re-activate: { isActive: true })
router.patch('/products/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) throw new AppError(404, 'Shoe not found.');
    const v = validateProduct(req.body, true);
    if (Object.keys(v).length === 0) throw new AppError(400, 'Nothing to update.');

    const product = await withTransaction(async (client) => {
      const run = (t, p) => client.query(t, p);
      const sets = [];
      const vals = [];
      const set = (col, val) => { vals.push(val); sets.push(`${col} = $${vals.length}`); };

      if (v.brand !== undefined) set('brand_id', await brandId(run, v.brand));
      if (v.name !== undefined) set('name', v.name);
      if (v.price !== undefined) set('price', v.price);
      if (v.category !== undefined) set('category', v.category);
      if (v.imageUrl !== undefined) set('image_url', v.imageUrl);
      if (v.description !== undefined) set('description', v.description);
      if (v.features !== undefined) set('features', v.features);
      if (v.isActive !== undefined) set('is_active', v.isActive);

      vals.push(req.params.id);
      const { rowCount } = await run(`UPDATE products SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
      if (rowCount === 0) throw new AppError(404, 'Shoe not found.');
      return loadProduct(run, req.params.id);
    });

    res.json({ product });
  } catch (err) { next(err); }
});

// DELETE /api/admin/products/:id  -> SOFT delete: hidden from the shop and blocked at checkout,
// but order history keeps pointing at it. Re-activate with PATCH { isActive: true }.
router.delete('/products/:id', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) throw new AppError(404, 'Shoe not found.');
    const { rowCount } = await query('UPDATE products SET is_active = FALSE WHERE id = $1', [req.params.id]);
    if (rowCount === 0) throw new AppError(404, 'Shoe not found.');
    res.json({ product: await loadProduct(query, req.params.id) });
  } catch (err) { next(err); }
});

// PUT /api/admin/products/:id/stock  { sizes: [{ size: 8, stock: 12, expected: 5 }, ...] }
// "expected" is the stock the admin was looking at. If a sale changed it in the meantime, the
// whole update is refused (409) instead of silently overwriting the sale.
router.put('/products/:id/stock', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) throw new AppError(404, 'Shoe not found.');
    const list = req.body.sizes;
    if (!Array.isArray(list) || list.length === 0 || list.length > SIZES.length)
      throw new AppError(400, 'Send the sizes you want to change.');

    const seen = new Set();
    const changes = list.map((c) => {
      const size = toInt(c?.size);
      const stock = toInt(c?.stock);
      const expected = toInt(c?.expected);
      if (!SIZES.includes(size) || seen.has(size)) throw new AppError(400, 'Sizes must be UK 6 to UK 11, once each.');
      if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK)
        throw new AppError(400, `Stock must be a whole number from 0 to ${MAX_STOCK}.`);
      if (!Number.isInteger(expected) || expected < 0) throw new AppError(400, 'Missing the stock you were looking at.');
      seen.add(size);
      return { size, stock, expected };
    }).sort((a, b) => a.size - b.size); // fixed order, same as checkout, so the two never deadlock

    const product = await withTransaction(async (client) => {
      const run = (t, p) => client.query(t, p);
      const { rowCount: exists } = await run('SELECT 1 FROM products WHERE id = $1', [req.params.id]);
      if (!exists) throw new AppError(404, 'Shoe not found.');

      for (const c of changes) {
        const { rowCount } = await run(
          `UPDATE product_sizes SET stock = $1
           WHERE product_id = $2 AND size_uk = $3 AND stock = $4`,
          [c.stock, req.params.id, c.size, c.expected]
        );
        if (rowCount === 0) {
          const { rows: [cur] } = await run('SELECT stock FROM product_sizes WHERE product_id = $1 AND size_uk = $2', [req.params.id, c.size]);
          throw new AppError(409,
            `UK ${c.size} stock changed to ${cur ? cur.stock : 0} while you were editing (probably a sale). Nothing was saved. Review the new numbers and save again.`,
            { code: 'STOCK_CHANGED' });
        }
      }
      return loadProduct(run, req.params.id);
    });

    res.json({ product });
  } catch (err) { next(err); }
});

// ---------- Orders ----------
// GET /api/admin/orders?status=paid  -> everyone's orders, newest first
router.get('/orders', async (req, res, next) => {
  try {
    const status = str(req.query.status);
    if (status && !STATUSES.includes(status)) throw new AppError(400, 'Unknown status.');

    const { rows } = await query(
      `SELECT o.id, o.status, o.subtotal, o.discount_amt, o.total, o.payment_ref, o.created_at,
              o.ship_name, o.ship_phone, o.ship_address, o.ship_city, o.ship_pincode,
              u.name AS customer_name, u.email AS customer_email, c.code AS coupon_code,
              COALESCE((SELECT json_agg(json_build_object('name', oi.product_name, 'size', oi.size_uk,
                                                          'quantity', oi.quantity, 'unitPrice', oi.unit_price) ORDER BY oi.id)
                        FROM order_items oi WHERE oi.order_id = o.id), '[]'::json) AS items
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN coupons c ON c.id = o.coupon_id
       ${status ? 'WHERE o.status = $1' : ''}
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT 200`,
      status ? [status] : []
    );

    res.json({
      orders: rows.map((r) => ({
        id: r.id, status: r.status, subtotal: r.subtotal, discountAmt: r.discount_amt, total: r.total,
        paymentRef: r.payment_ref, createdAt: r.created_at, couponCode: r.coupon_code,
        customer: { name: r.customer_name, email: r.customer_email },
        shipping: { name: r.ship_name, phone: r.ship_phone, address: r.ship_address, city: r.ship_city, pincode: r.ship_pincode },
        items: r.items, itemCount: r.items.reduce((n, i) => n + i.quantity, 0),
        nextStatuses: NEXT[r.status],
      })),
    });
  } catch (err) { next(err); }
});

// PATCH /api/admin/orders/:id/status  { status }
router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    if (!isId(req.params.id)) throw new AppError(404, 'Order not found.');
    const next_ = str(req.body.status);
    if (!STATUSES.includes(next_)) throw new AppError(400, 'Status must be paid, shipped, delivered or cancelled.');

    const order = await withTransaction(async (client) => {
      const run = (t, p) => client.query(t, p);
      const { rows: [o] } = await run('SELECT id, status FROM orders WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!o) throw new AppError(404, 'Order not found.');

      if (!NEXT[o.status].includes(next_)) {
        const allowed = NEXT[o.status];
        throw new AppError(409,
          allowed.length
            ? `A ${o.status} order can only move to: ${allowed.join(' or ')}.`
            : `A ${o.status} order can't be changed any more.`,
          { code: 'BAD_TRANSITION' });
      }

      if (next_ === 'cancelled') {
        // Cancelling returns the pairs to stock, in the same transaction as the status change.
        const { rows: items } = await run(
          'SELECT product_id, size_uk, quantity FROM order_items WHERE order_id = $1 ORDER BY product_id, size_uk',
          [o.id]
        );
        for (const i of items) {
          await run('UPDATE product_sizes SET stock = stock + $1 WHERE product_id = $2 AND size_uk = $3', [i.quantity, i.product_id, i.size_uk]);
        }
      }

      await run('UPDATE orders SET status = $1 WHERE id = $2', [next_, o.id]);
      return { id: o.id, status: next_, nextStatuses: NEXT[next_] };
    });

    res.json({ order });
  } catch (err) { next(err); }
});

module.exports = router;
