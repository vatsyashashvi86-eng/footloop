const jwt = require('jsonwebtoken');
const { query } = require('../db');

const COOKIE_NAME = 'footloop_token';

// Reads the login cookie, verifies it, then loads the user FRESH from the
// database. The role is never trusted from the token, so changing a role in
// the database takes effect immediately.
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies[COOKIE_NAME];
    if (!token) return res.status(401).json({ error: 'Please log in to continue.' });

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
    }

    const { rows } = await query(
      'SELECT id, name, email, role FROM users WHERE id = $1',
      [payload.sub]
    );
    if (rows.length === 0) return res.status(401).json({ error: 'Account not found.' });

    req.user = rows[0];
    next();
  } catch (err) {
    next(err);
  }
}

// Use AFTER requireAuth: router.post('/products', requireAuth, requireAdmin, ...)
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access only.' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin, COOKIE_NAME };
