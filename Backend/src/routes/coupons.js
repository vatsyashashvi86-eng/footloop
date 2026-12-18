const { AppError } = require('../errors');

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Checks a coupon against an order subtotal. Throws a friendly AppError when it can't be used.
// Returns { id, code, discountPct, discount }. Used by both "Apply" and the real checkout,
// so the discount the shopper sees is the discount the server charges.
async function evaluateCoupon(run, rawCode, subtotal) {
const amount = Number(subtotal);
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) throw new AppError(400, 'Enter a coupon code.', { code: 'COUPON_INVALID' });

  const { rows } = await run(
    `SELECT id, code, discount_pct, min_order_amt, is_active,
            (expires_at IS NOT NULL AND expires_at <= now()) AS expired
     FROM coupons WHERE UPPER(code) = $1`,
    [code]
  );
  const c = rows[0];

  if (!c || !c.is_active) throw new AppError(400, 'That coupon code is not valid.', { code: 'COUPON_INVALID' });
  if (c.expired) throw new AppError(400, 'This coupon has expired.', { code: 'COUPON_INVALID' });
  if (amount < c.min_order_amt) {
    throw new AppError(400, `This coupon needs an order of at least ${rupees(c.min_order_amt)}.`, { code: 'COUPON_INVALID' });
  }

  return {
    id: c.id,
    code: c.code,
    discountPct: c.discount_pct,
    discount: Math.floor((amount * c.discount_pct) / 100),
  };
}

module.exports = { evaluateCoupon };
