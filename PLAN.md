Markdown
# Footloop Build Plan

## Phase 1: Project Setup & Database
- Initialize a full-stack web app (Next.js + SQLite/Prisma or React/Vite + FastAPI/SQLite).
- Create database tables: `users`, `shoes`, `shoe_sizes` (UK 6 to 11 with individual stock), `cart_items`, `orders`, and `order_items`.
- Set up `.env` and `.gitignore` so secrets are never pushed to GitHub.

## Phase 2: Authentication & Roles
- Build Sign Up and Log In pages with role support (`user` vs `admin`).
- Protect private routes: redirect logged-out users away from Cart, Checkout, and Order History; block non-admins from Admin pages.

## Phase 3: Seed Data & Storefront
- Create a seed script with 20+ sneakers/sports shoes across 4+ brands (Nike, Adidas, Puma, New Balance) with UK 6–11 stock.
- Build the Home/Catalog page with filters for Brand, Size (UK 6–11), and Price Range.
- Build the individual Product Detail page showing per-size stock availability.

## Phase 4: Cart, Checkout & Orders
- Connect Cart to the database per user; disable "Add to Cart" for any size with 0 stock.
- Build a mock Checkout page with simulated payment.
- On order placement: create order records, clear the user's cart, and decrement the purchased size's stock by 1.
- Build the Order History page showing only the logged-in user's orders.

## Phase 5: Admin Dashboard
- Build an Admin page to add new shoes, edit existing shoes, update per-size stock, and view all customer orders.

## Phase 6: Bonus Features & Testing
- Add AI Size Helper on the product page and AI Description Generator on the admin page.
- Add Reviews & Ratings with AI "Customers Say" summary (triggers at 3+ reviews).
- Add Coupon Codes (e.g., `FIRST10` for 10% off above Rs 1,999) and "Use my location" button on checkout.
- Deploy to a public live URL and verify 8–10 manual pass/fail test cases for `README.md`.
