# Footloop

An online store for sneakers and sports shoes: React + Node + PostgreSQL, mobile-first.
Four brands (Nike, Adidas, Puma, New Balance), live stock for every size from **UK 6 to UK 11**,
a per-user cart, checkout with coupons and a demo payment, order history, and an admin dashboard.

## What's in the box

| Area | Features |
|---|---|
| Accounts | Signup / login (bcrypt + httpOnly cookie), roles `user` and `admin` stored in the database, protected routes |
| Shop | 24 shoes, filters for brand, size (in-stock only), price, type, search and sort; product page with per-size stock and low-stock warnings |
| Cart and checkout | Cart saved per user, quantity limits from live stock, coupons (minimum order, expiry), delivery form, demo payment reference |
| Orders | Order history and detail pages; each user sees only their own orders |
| Admin | Add / edit / deactivate shoes, edit stock per size, view all orders, move orders through paid, shipped, delivered, or cancel (puts stock back) |

## Setup

**You need:** Node 18+, and a PostgreSQL database (local, or a free Neon / Supabase one).

```bash
# 1. Backend
cd backend
cp .env.example .env          # then fill in the values below
npm install
npm run migrate               # creates the tables (safe to re-run)
npm run seed:admin            # creates the admin account from .env
npm run seed:products         # 24 shoes with stock for UK 6 to 11
npm run seed:coupons          # FIRST10, FOOTLOOP20, EXPIRED15 (test coupon)
npm run dev                   # API on http://localhost:4000

# 2. Frontend (second terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Shoe pictures are generated placeholders already in `frontend/public/shoes/`. Run `npm run images` in `backend/` to regenerate them.

### Environment variables

`backend/.env`

| Variable | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `DATABASE_SSL` | for hosted DBs | `true` for Neon / Supabase / Render, `false` locally |
| `JWT_SECRET` | yes | Long random string. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | yes | Frontend address allowed to call the API (`http://localhost:5173` in development) |
| `COOKIE_SAMESITE` | production | `lax` when frontend and API share a domain; `none` when they are on different domains |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | for `seed:admin` | The only way to create an admin. Signup always creates a normal user |
| `PORT`, `NODE_ENV` | optional | Defaults: `4000`, `development` |
| `API_URL` | optional | Only for `npm run test:api`, if the API is not on `localhost:4000` |

`frontend/.env` (optional): `VITE_API_URL` is the deployed API address. Leave it empty in development, because Vite forwards `/api` to the backend.

Never commit `.env`. It is already in `.gitignore`.

## How the important parts work

- **Roles are checked on the server, on every request.** The login token holds only the user id. The role is read from the database each time, so hiding the Admin link in React is cosmetic and the real guard is `requireAdmin`.
- **Checkout is one database transaction.** It locks the buyer's row (no double orders), locks the size rows it will change, checks stock per size, takes prices from the database, validates the coupon, creates the order and item snapshots, decrements stock with a guarded `UPDATE ... WHERE stock >= qty`, and clears the cart. If anything fails, nothing is saved.
- **Stock can never go negative:** guarded update, row locks, and a `CHECK (stock >= 0)` in the schema.
- **Admin stock edits use optimistic checking:** the admin screen sends the number it was looking at, so an edit that would overwrite a sale made in the meantime is refused (409) instead.
- **Deactivating a shoe is a soft delete.** It disappears from the shop and cannot be bought, and past orders keep working.

## Test cases

Run them by hand (steps below) or run the automated version: start the API, then in `backend/` run `npm run test:api`. It uses throwaway data (two test users and one hidden "ZZ Test Shoe") and prints a pass / fail line for each check.

### Phase 2: accounts, roles and protected routes

| # | Do this | Expect |
|---|---|---|
| 1 | Logged out, open `/cart` or `/orders` | Redirected to `/login` with "Please log in to continue" |
| 2 | Sign up with a new email | Logged in as a normal user, back on the page you wanted |
| 3 | `POST /api/auth/signup` with `"role":"admin"` in the body | Account is still created as `user` |
| 4 | Sign up again with the same email | "An account with this email already exists" (409) |
| 5 | Log in with a wrong password | "Incorrect email or password" (401), same message as for an unknown email |
| 6 | Logged in as a normal user, open `/admin` | "Admins only" 403 page; `GET /api/admin/ping` returns 403 |
| 7 | Logged out, `GET /api/admin/ping` | 401 |
| 8 | Log in as the admin | Admin link appears and the dashboard opens |
| 9 | Refresh the page while logged in | Still logged in |

### Phase 3: catalogue and filters

| # | Do this | Expect |
|---|---|---|
| 10 | Filter brand = Nike | Only Nike shoes |
| 11 | Filter size = UK 9 | Only shoes with stock in UK 9 (sold-out UK 9 shoes are hidden) |
| 12 | Price from 10000 to 12000 | Only shoes inside that range |
| 13 | Brand + size + price together | Results satisfy all three |
| 14 | `GET /api/products?minPrice=5000&maxPrice=3000` | 400 "Minimum price cannot be higher than maximum price" |
| 15 | `GET /api/products?size=12` | 400 "Size must be between UK 6 and UK 11" |
| 16 | Open `/product/999999` | "Shoe not found" page |

### Phase 4: cart, coupons, checkout, orders

| # | Do this | Expect |
|---|---|---|
| 17 | Add more pairs than the stock of a size (try a size with 2 left, add 3) | 409 "Only 2 available in UK N". Sold-out sizes are greyed out in the UI |
| 18 | Add 6 of one size | 400 "Quantity must be between 1 and 5" |
| 19 | At checkout, apply `FIRST10` with a cart under ₹1,999 | "This coupon needs an order of at least ₹1,999" |
| 20 | Apply `EXPIRED15` | "This coupon has expired" |
| 21 | Apply `FIRST10` on a cart of ₹1,999 or more | 10% off shown, total updates |
| 22 | Submit the delivery form with empty or bad fields | Inline errors (name, 10-digit mobile, 6-digit pincode) |
| 23 | Place an order with a bad coupon | Order refused; cart and stock unchanged (all or nothing) |
| 24 | Place a valid order | Order page with a payment ref; stock lowered by the quantity bought; cart empty |
| 25 | **Last-pair race:** with the admin screen, set one size to stock 1. Put it in the cart of two different users (two browsers or a private window). Click Pay on both at about the same time | One order succeeds. The other is refused with "just sold out" and is sent to fix their cart. Stock ends at 0, never negative |
| 26 | Log in as user B, open `/orders/<id of user A's order>` | "Order not found" (404). B's order list does not show it |
| 27 | Reduce stock below a cart quantity (admin), then open the cart | "Only N left" with a "Reduce to N" button; checkout is blocked until fixed |

### Phase 5: admin

| # | Do this | Expect |
|---|---|---|
| 28 | Admin: Add shoe with starting stock | Appears in the shop with six sizes, UK 6 to 11 |
| 29 | Admin: edit a shoe's price | New price shows in the shop |
| 30 | Admin: Edit stock. Open it in two browser tabs, save in tab 1, then save a change in tab 2 | Tab 2 is refused: "stock changed while you were editing" and shows the new numbers |
| 31 | Admin: Deactivate a shoe | Gone from the shop and search, cannot be added to a cart; old orders containing it still open. Reactivate brings it back |
| 32 | Admin: orders tab, mark a paid order shipped, then delivered | Status badge updates; "Final" once delivered |
| 33 | Try an invalid move (`paid` to `delivered`, or `shipped` to `cancelled`) | 409 with the allowed moves |
| 34 | Admin: cancel a paid order (tap twice to confirm) | Status cancelled and the pairs go back into stock |
| 35 | As a normal user, `GET /api/admin/orders` or `PATCH /api/admin/orders/1/status` | 403 |

## Project layout

```
backend/   src/routes (auth, products, cart, coupons, orders, admin), src/lib, src/middleware,
           db/schema.sql, scripts (migrate, seeds, images, testApi)
frontend/  src/pages, src/components (+ admin/), src/context (Auth, Cart), src/lib
```

## Known limits

- Payment is a demo: no card or UPI details are collected and no money moves.
- Delivery is free; there is no shipping fee, tax calculation or stock reservation while items sit in a cart.
- Shoe images are generated placeholders. Admins can paste a real image link when adding or editing a shoe.
