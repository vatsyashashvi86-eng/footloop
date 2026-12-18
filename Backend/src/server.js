require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { query } = require('./db');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const couponRoutes = require('./routes/coupons');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const { AppError } = require('./lib/errors');
const { requireAuth, requireAdmin } = require('./middleware/auth');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me') {
  throw new Error('Set a strong JWT_SECRET in your .env file.');
}

const app = express();
app.set('trust proxy', 1); // correct client IPs behind Render/Railway/Vercel proxies

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Slow down password-guessing
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});

app.get('/api/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(500).json({ status: 'error', database: 'unreachable' });
  }
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/products', productRoutes); // public: anyone can browse

// Private: every route below needs a logged-in user
app.use('/api/cart', requireAuth, cartRoutes);
app.use('/api/coupons', requireAuth, couponRoutes);
app.use('/api/orders', requireAuth, orderRoutes);

// Admin only: requireAuth re-reads the user (and role) from the database on every request,
// then requireAdmin refuses anyone whose role is not 'admin' (403).
app.use('/api/admin', requireAuth, requireAdmin, adminRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Central error handler: log details, return a safe message
app.use((err, req, res, next) => {
  // Expected problems (sold out, bad coupon, invalid form) are shown to the shopper as-is
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message, ...err.extra });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Footloop API running on port ${port}`));
