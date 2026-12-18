const crypto = require('crypto');
const express = require('express');
const { query, withTransaction } = require('../db');
const { AppError } = require('../lib/errors');
const { evaluateCoupon } = require('../lib/coupons');

// Mounted behind requireAuth. Every read is filtered by user_id, so changing the id in the URL
// to someone else's order gives "not found", never their data.
const router = express.Router();

const str = (v) => String(v ?? '').trim();

function validateShipping(raw = {}) {
  const v = {
    name: str(raw.name),
    phone: str(raw.phone).replace(/[\s-]/g, '').replace(/^\+91/, ''),
    address: str(raw.address),
    city: str(raw.city),
    pincode: str(raw.pincode),
  };
  const f = {};
  if (v.name.length < 2 || v.name.length > 100) f.name = 'Enter the name for delivery (2 to 100 characters).';
  if (!/^[6-9]\d{9}$/.test(v.phone)) f.phone = 'Enter a valid 10-digit mobile number.';
  if (v.address.length < 5 || v.address.length > 300) f.address = 'Enter your full address (5 to 300 characters).';
  if (v.city.length < 2 || v.city.length > 80) f.city = 'Enter your city.';
  if (!/^[1-9]\d{5}$/.test(v.pincode)) f.pincode = 'Enter a valid 6-digit pincode.';
  if (Object.keys(f).length) throw new AppError(400, 'Please fix the highlighted fields.', { code: 'VALIDATION', fields: f });
  return v;
}

// POST /api/orders  { shipping: {...}, couponCode? }
// The whole checkout is ONE transaction: if anything fails, nothing is saved, stock is untouched,
// and the cart stays as it was.
router.post('/', async (req, res, next) => {
  try {
    const ship = validateShipping(req.body.shipping);
    const couponCode = str(req.body.couponCode);
    const userId = req.user.id;

    const order = await withTransaction(async (client) => {
      const run = (text, params) => client.query(text, params);

      // 1. Serialise this user's checkouts: a double-click or second tab waits here, then finds
      //    an empty cart instead of ordering twice.
      await run('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

      // 2. Read the cart and LOCK the size rows (in id order, so two checkouts can't deadlock).
      //    From here until COMMIT nobody else can change this stock.
      const { rows: lines } = await run(
        `SELECT ci.id AS cart_item_id, ci.quantity,
                ps.id AS product_size_id, ps.size_uk, ps.stock,
                p.id AS product_id, p.name, p.price, p.is_active
         FROM cart_items ci
         JOIN product_sizes ps ON ps.id = ci.product_size_id
         JOIN products p ON p.id = ps.product_id
         WHERE ci.user_id = $1
         ORDER BY ps.id
         FOR UPDATE OF ps`,
        [userId]
      );
      if (lines.length === 0) throw new AppError(400, 'Your cart is empty.', { code: 'EMPTY_CART' });

      // 3. Per-size stock check, reporting every problem at once.
      const problems = [];
      for (const l of lines) {
        if (!l.is_active) problems.push({ cartItemId: l.cart_item_id, name: l.name, size: l.size_uk, reason: 'unavailable', available: 0 });
        else if (l.stock < l.quantity)
          problems.push({ cartItemId: l.cart_item_id, name: l.name, size: l.size_uk, reason: l.stock === 0 ? 'sold_out' : 'low_stock', available: l.stock });
      }
      if (problems.length) {
        throw new AppError(409, 'Some shoes in your cart are no longer available in the quantity you chose.', { code: 'STOCK', items: problems });
      }

      // 4. Prices come from the database, never from the browser.
      const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);

      // 5. Coupon: validated again here (exists, active, not expired, minimum order met).
      let coupon = null;
      let discount = 0;
      if (couponCode) {
        coupon = await evaluateCoupon(run, couponCode, subtotal);
        discount = coupon.discount;
      }
      const total = subtotal - discount;
      const paymentRef = `PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`; // demo payment

      // 6. Create the order and its price/name snapshots.
      const { rows: [o] } = await run(
        `INSERT INTO orders (user_id, coupon_id, subtotal, discount_amt, total, status, payment_ref,
                             ship_name, ship_phone, ship_address, ship_city, ship_pincode)
         VALUES ($1, $2, $3, $4, $5, 'paid', $6, $7, $8, $9, $10, $11)
         RETURNING id, total, payment_ref`,
        [userId, coupon ? coupon.id : null, subtotal, discount, total, paymentRef,
         ship.name, ship.phone, ship.address, ship.city, ship.pincode]
      );

      for (const l of lines) {
        await run(
          `INSERT INTO order_items (order_id, product_id, size_uk, product_name, unit_price, quantity)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [o.id, l.product_id, l.size_uk, l.name, l.price, l.quantity]
        );

        // 7. Atomic decrement. The WHERE clause is the last line of defence against overselling:
        //    if stock is somehow too low, 0 rows change and the whole order rolls back.
        const { rowCount } = await run(
          'UPDATE product_sizes SET stock = stock - $1 WHERE id = $2 AND stock >= $1',
          [l.quantity, l.product_size_id]
        );
        if (rowCount === 0) {
          throw new AppError(409, `${l.name} (UK ${l.size_uk}) just sold out.`, {
            code: 'STOCK',
            items: [{ cartItemId: l.cart_item_id, name: l.name, size: l.size_uk, reason: 'sold_out', available: 0 }],
          });
        }
      }

      // 8. Empty the cart. COMMIT (in withTransaction) makes all of it permanent at once.
      await run('DELETE FROM cart_items WHERE user_id = $1', [userId]);

      return o;
    });

    res.status(201).json({ order: { id: order.id, total: order.total, paymentRef: order.payment_ref } });
  } catch (err) { next(err); }
});

// GET /api/orders  -> the logged-in user's orders, newest first
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT o.id, o.status, o.total, o.created_at,
              COALESCE((SELECT json_agg(json_build_object(
                          'name', oi.product_name, 'size', oi.size_uk,
                          'quantity', oi.quantity, 'imageUrl', p.image_url) ORDER BY oi.id)
                        FROM order_items oi JOIN products p ON p.id = oi.product_id
                        WHERE oi.order_id = o.id), '[]'::json) AS items
       FROM orders o
       WHERE o.user_id = $1
       ORDER BY o.created_at DESC, o.id DESC`,
      [req.user.id]
    );
    res.json({
      orders: rows.map((r) => ({
        id: r.id, status: r.status, total: r.total, createdAt: r.created_at,
        itemCount: r.items.reduce((n, i) => n + i.quantity, 0), items: r.items,
      })),
    });
  } catch (err) { next(err); }
});

// GET /api/orders/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!/^\d{1,9}$/.test(req.params.id)) throw new AppError(404, 'Order not found.');

    const { rows: [o] } = await query(
      `SELECT o.id, o.status, o.subtotal, o.discount_amt, o.total, o.payment_ref, o.created_at,
              o.ship_name, o.ship_phone, o.ship_address, o.ship_city, o.ship_pincode,
              c.code AS coupon_code, c.discount_pct
       FROM orders o LEFT JOIN coupons c ON c.id = o.coupon_id
       WHERE o.id = $1 AND o.user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!o) throw new AppError(404, 'Order not found.');

    const { rows: items } = await query(
      `SELECT oi.id, oi.product_id, oi.product_name, oi.size_uk, oi.unit_price, oi.quantity, p.image_url
       FROM order_items oi JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1 ORDER BY oi.id`,
      [o.id]
    );

    res.json({
      order: {
        id: o.id, status: o.status, subtotal: o.subtotal, discountAmt: o.discount_amt, total: o.total,
        paymentRef: o.payment_ref, createdAt: o.created_at,
        couponCode: o.coupon_code, discountPct: o.discount_pct,
        shipping: { name: o.ship_name, phone: o.ship_phone, address: o.ship_address, city: o.ship_city, pincode: o.ship_pincode },
        items: items.map((i) => ({
          id: i.id, productId: i.product_id, name: i.product_name, size: i.size_uk,
          unitPrice: i.unit_price, quantity: i.quantity, lineTotal: i.unit_price * i.quantity, imageUrl: i.image_url,
        })),
      },
    });
  } catch (err) { next(err); }
});

module.exports = router;
