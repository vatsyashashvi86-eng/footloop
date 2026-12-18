const MAX_QTY = 5; // most pairs of one shoe in one size per order

// Reads a user's cart with live stock, so the UI can warn about sold-out or short-stock lines.
// `run` is any (text, params) => Promise function: the pool's query helper or a transaction client.
async function getCart(run, userId) {
  const { rows } = await run(
    `SELECT ci.id, ci.quantity,
            ps.id AS product_size_id, ps.size_uk, ps.stock,
            p.id AS product_id, p.name, p.price, p.image_url, p.is_active,
            b.name AS brand
     FROM cart_items ci
     JOIN product_sizes ps ON ps.id = ci.product_size_id
     JOIN products p ON p.id = ps.product_id
     JOIN brands b ON b.id = p.brand_id
     WHERE ci.user_id = $1
     ORDER BY ci.added_at DESC, ci.id DESC`,
    [userId]
  );

  const items = rows.map((r) => {
    let issue = null;
    if (!r.is_active) issue = 'unavailable';
    else if (r.stock === 0) issue = 'sold_out';
    else if (r.quantity > r.stock) issue = 'low_stock';
    return {
      id: r.id,
      productSizeId: r.product_size_id,
      productId: r.product_id,
      brand: r.brand,
      name: r.name,
      imageUrl: r.image_url,
      size: r.size_uk,
      price: r.price,
      quantity: r.quantity,
      stock: r.stock,
      maxQty: Math.min(r.stock, MAX_QTY),
      lineTotal: r.price * r.quantity,
      issue,
    };
  });

  return {
    items,
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    subtotal: items.reduce((n, i) => n + i.lineTotal, 0),
    canCheckout: items.length > 0 && items.every((i) => !i.issue),
  };
}

module.exports = { MAX_QTY, getCart };
