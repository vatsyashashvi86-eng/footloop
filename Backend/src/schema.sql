-- Footloop schema (PostgreSQL). Safe to re-run.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at    TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS brands (
  id   SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  brand_id    INT NOT NULL REFERENCES brands(id),
  name        VARCHAR(150) NOT NULL,
  price       INT NOT NULL CHECK (price > 0),
  image_url   TEXT NOT NULL,
  description TEXT,
  features    TEXT,
  category    VARCHAR(15) NOT NULL CHECK (category IN ('running','casual','basketball')),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_brand_price ON products(brand_id, price);

CREATE TABLE IF NOT EXISTS product_sizes (
  id         SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size_uk    SMALLINT NOT NULL CHECK (size_uk BETWEEN 6 AND 11),
  stock      INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  UNIQUE (product_id, size_uk)
);

CREATE TABLE IF NOT EXISTS cart_items (
  id              SERIAL PRIMARY KEY,
  user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_size_id INT NOT NULL REFERENCES product_sizes(id) ON DELETE CASCADE,
  quantity        INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  added_at        TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_size_id)
);

CREATE TABLE IF NOT EXISTS coupons (
  id            SERIAL PRIMARY KEY,
  code          VARCHAR(30) NOT NULL UNIQUE,
  discount_pct  INT NOT NULL CHECK (discount_pct BETWEEN 1 AND 100),
  min_order_amt INT NOT NULL DEFAULT 0,
  expires_at    TIMESTAMP,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS orders (
  id           SERIAL PRIMARY KEY,
  user_id      INT NOT NULL REFERENCES users(id),
  coupon_id    INT REFERENCES coupons(id),
  subtotal     INT NOT NULL,
  discount_amt INT NOT NULL DEFAULT 0,
  total        INT NOT NULL,
  status       VARCHAR(15) NOT NULL DEFAULT 'paid'
               CHECK (status IN ('paid','shipped','delivered','cancelled')),
  payment_ref  VARCHAR(40),
  ship_name    VARCHAR(100) NOT NULL,
  ship_phone   VARCHAR(15),
  ship_address TEXT NOT NULL,
  ship_city    VARCHAR(80) NOT NULL,
  ship_pincode VARCHAR(10) NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id           SERIAL PRIMARY KEY,
  order_id     INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INT NOT NULL REFERENCES products(id),
  size_uk      SMALLINT NOT NULL CHECK (size_uk BETWEEN 6 AND 11),
  product_name VARCHAR(150) NOT NULL,
  unit_price   INT NOT NULL,
  quantity     INT NOT NULL CHECK (quantity > 0)
);

CREATE TABLE IF NOT EXISTS reviews (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  rating     SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS review_summaries (
  product_id   INT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  summary      TEXT NOT NULL,
  tags         TEXT NOT NULL,
  review_count INT NOT NULL,
  generated_at TIMESTAMP NOT NULL DEFAULT now()
);
