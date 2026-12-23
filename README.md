# RIFAYI — Luxury Editorial Menswear

A complete, animated, fully responsive menswear e-commerce storefront and admin studio for the fictional brand **RIFAYI** — *“Modern tailoring, made for the every day.”*

Built with **Node.js, Express, EJS, MongoDB (Mongoose) and Bootstrap 5**, with hand-written CSS/JS animations, a persistent dark/light theme, Razorpay test-mode checkout (plus a safe demo mode) and a full admin panel for catalog, orders, customers, coupons and newsletter subscribers.

---

## Highlights

### Storefront
- **Editorial animated home page** — preloader, GSAP hero entrance + scroll-linked effects, Lenis smooth scrolling, AOS section reveals, Swiper carousels (new arrivals, testimonials), parallax lookbook imagery, marquee trust strip, values, newsletter block and a deep footer.
- **Dark / light mode** — charcoal “Atelier Dark” and warm bone editors light palette, persisted in `localStorage` + cookie so it follows you between pages and between storefront and admin.
- **Shop** — server-rendered catalog with AJAX filter/sort/pagination (no full reload), category, price, size and colour filters, active filter chips, sort presets and URL state (`pushState`, Back/Forward supported). Filters stay perfectly in sync with the URL.
- **Product pages** — multi-image gallery with hover zoom, colour swatches, size selector, quantity stepper, stock indicators, accordion details (fabric, fit, care, shipping & returns), related products, customer reviews and add-to-bag drawer.
- **Search overlay** — live type-ahead results from `/api/search` with product thumbnails, prices and keyboard support.
- **Cart** — slide-in bag drawer (add, update quantity, free-shipping progress bar) plus a full cart page with coupon codes, order summary and savings.
- **Wishlist** — for signed-in customers, persisted per user.
- **Checkout** — validated shipping form with pincode/phone masks, server-side price/stock re-validation, coupon re-check, free-shipping threshold, **Cash on Delivery**, **Razorpay test mode**, and a one-click **demo payment** flow when no Razorpay keys are configured.
- **Order success & order tracking** — guests can view the order they just placed; customers see all their orders in their profile.
- **Customer account** — register, login, forgot/reset password (dev reset link shown in-app since no mail provider is wired), edit profile, change password, address book with default address.
- **Content pages** — Shipping & Delivery, Returns & Exchange, Size Guide, About, Contact, Privacy Policy, Terms of Service.
- **Newsletter** — subscribe forms on the home page and footer; subscribers are stored and surfaced in the admin studio.

### Admin panel (`/admin`)
- **Dashboard** — revenue, orders, customers, low-stock alerts, sales chart, order status breakdown, top products, recent orders.
- **Products** — list/search/filter, create & edit with multi-image upload (Multer, up to 6 files, 5 MB each) or image URLs, dynamic size/colour repeaters, pricing, stock, flags (`featured`, `new arrival`, active), delete with confirmation.
- **Categories** — CRUD with image, tagline, description and display order.
- **Orders** — search/filter, detail view with items, customer, shipping & payment info, status updates (pending → confirmed → processing → shipped → delivered / cancelled) with an optional note on the timeline; cancelling restocks items (and prepaid orders are blocked from shipping until paid).
- **Customers** — list/search, order counts & spend, block/unblock (admin account is protected).
- **Coupons** — percentage or flat discounts, minimum order, max discount cap, usage limit, expiry, active/pause toggle, delete, live offer copy.
- **Newsletter** — subscriber list with active stats and one-click copy-all / copy-one emails for your email tool; no mail provider is wired, so exports are copy-to-clipboard (same as the dev password-reset link).
- Fully responsive admin with off-canvas sidebar on mobile and the same dark/light theme toggle.

### Engineering
- **Security** — Helmet (production CSP), rate limiting on auth routes, session-backed CSRF protection on every state-changing request (form field, header or `?_csrf=` for multipart), password hashing with bcrypt, role-protected admin routes, server-side validation with `express-validator`, server-side price/stock/total recalculation at checkout, HTML escaping in client-rendered templates.
- **Sessions** — `express-session` + `connect-mongo`; cart, coupon, flash messages and recent guest orders live in the session.
- **Offline-ready media** — all product, editorial and auth imagery is committed under `public/img/`, so the store works without any external image CDN. Fonts and JS/CSS libraries load from CDNs (Google Fonts, Bootstrap, Bootstrap Icons, Swiper, AOS, GSAP + ScrollTrigger, Lenis).
- **No build step** — plain CSS and vanilla JS, EJS templates, server-rendered pages.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js (tested on v22) |
| Server | Express 4 |
| Views | EJS + `express-ejs-layouts` |
| Database | MongoDB + Mongoose 8 |
| Sessions | `express-session` + `connect-mongo` |
| Auth | `bcryptjs`, `express-rate-limit` |
| Payments | Razorpay Node SDK (test mode) + built-in demo mode |
| Uploads | `multer` (local `public/uploads/`) |
| Security | `helmet`, CSRF middleware, `express-validator` |
| Frontend | Bootstrap 5.3, Bootstrap Icons, Swiper, AOS, GSAP + ScrollTrigger, Lenis, Google Fonts (Playfair Display + Inter) |

---

## Quick start

**Prerequisites:** Node.js 18+ (22 recommended) and a running MongoDB instance (local service or Atlas).

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
copy .env.example .env        # Windows
# cp .env.example .env        # macOS / Linux
#   -> edit MONGO_URI / SESSION_SECRET if needed (defaults work with local MongoDB)

# 3. Seed the database (categories, 32 products, reviews, coupons, orders, users)
npm run seed:fresh

# 4. Start the app
npm start
#   or: npm run dev   (nodemon)
```

Open **http://localhost:3000** — admin studio at **http://localhost:3000/admin**.

### Demo credentials (created by the seed)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@rifayi.com` | `Admin@123` |
| Customer | `demo@rifayi.com` | `demo1234` |

Seeded coupons: `WELCOME10` (10% off, max ₹500), `RIFAYI500` (₹500 off orders over ₹3,999), `FESTIVE20` (20% off orders over ₹4,999, capped at ₹1,500).

`npm run seed:fresh` wipes and recreates all collections (including sessions/orders), so use it whenever you want a pristine demo.

---

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `NODE_ENV` | `development` | Set to `production` for cached views, HSTS/CSP and 7-day static caching |
| `BASE_URL` | `http://localhost:3000` | Used for canonical URLs / Razorpay callback URL |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/rifayi` | MongoDB connection string |
| `SESSION_SECRET` | – | Long random string for signing session cookies |
| `RAZORPAY_KEY_ID` | *(empty)* | Razorpay **test** key id (`rzp_test_…`) |
| `RAZORPAY_KEY_SECRET` | *(empty)* | Razorpay **test** key secret |
| `STORE_NAME` | `RIFAYI` | Brand name shown in metadata / emails |
| `FREE_SHIPPING_THRESHOLD` | `2999` | Order subtotal (₹) above which shipping is free |
| `SHIPPING_FLAT_RATE` | `99` | Shipping fee (₹) below the threshold |

---

## Payments: Razorpay test mode & demo mode

RIFAYI supports two modes and picks automatically based on whether Razorpay keys are present:

### Demo mode (default, keys empty)
- No network calls are made to Razorpay.
- Choosing “Pay online” at checkout opens the branded **demo payment** modal; confirming it calls `POST /checkout/verify` with `{ demo: true }`.
- The order is marked paid with a `pay_demo_…` reference, stock is reduced and the cart is cleared.
- Perfect for local demos and automated tests.

### Razorpay test mode (real integration, no real money)
1. Create a Razorpay account and open **Dashboard → Settings → API Keys → Generate Test Keys**.
2. Put them in `.env`:

```env
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
```

3. Restart the app. At checkout, “Pay online” creates a Razorpay order server-side and opens Razorpay Checkout (`checkout.js`).
4. On success the browser posts `razorpay_payment_id`, `razorpay_order_id` and `razorpay_signature` to `POST /checkout/verify`; the server verifies the HMAC-SHA256 signature with your key secret before marking the order paid.
5. Use Razorpay’s test cards (e.g. `4111 1111 1111 1111`, any future expiry, any CVV; UPI success flow in test mode) to exercise success and failure paths.
6. For live payments you would switch to live keys, serve over HTTPS and add a Razorpay webhook as a belt-and-braces confirmation. **Never commit real keys.**

Cash on Delivery always remains available as an alternative (orders are marked `cod` / payment due on delivery).

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the production-style server (`node server.js`) |
| `npm run dev` | Start with nodemon auto-restart |
| `npm run seed` | Seed only if the database is empty |
| `npm run seed:fresh` | Clear all data and re-seed demo content |
| `npm run smoke` | HTTP + database smoke test (**173 checks**; server must be running) |
| `npm run test:e2e` | Headless Chrome end-to-end test via DevTools protocol (**98 checks**; server must be running and Chrome installed; `CHROME_PATH` overrides the browser) |
| `npm run fetch:extra-images` | Re-download the five Pexels menswear shots used for outerwear/denim |

The original image bootstrap scripts (`scripts/fetch-images.js`, `scripts/organize-images.js`, `scripts/contact-sheet.ps1`) are kept for reference; all final assets are already committed, so you do not need to run them.

### Tests at a glance
- **`scripts/smoke-test.js`** — self-contained HTTP client (cookie jar, CSRF handling, multipart uploads) plus direct Mongoose assertions: all storefront pages and content slugs, newsletter subscribe/unsubscribe, cart add/update/remove, coupon apply/remove + invalid coupon, COD checkout, demo Razorpay checkout + idempotent verify, guest order access, customer register/login/profile/addresses/wishlist/review/password change/reset, admin auth & CRUD for categories, products (with image upload), coupons, orders (status, tracking, cancel + restock lock), users (block/unblock, admin self-protection), CSRF negatives, error handling and cleanup of its own fixtures.
- **`scripts/browser-check.js`** — drives headless Chrome through the preloader, hero animations, scroll reveals, theme toggle persistence, search overlay + live results, product gallery/variants/zoom, cart drawer, cart page coupon, checkout validation + demo payment + order success, shop AJAX sort/filter/clear-all/Back, mobile layouts (390×844 overflow checks on storefront, admin and drawers), admin login/pages/repeaters, 404 page — and asserts **zero console errors, uncaught exceptions or failed requests**. Requirement: seeded database; it places a demo order as “Browser Tester” (re-run `npm run seed:fresh` afterwards for a clean DB).

Both suites currently pass **100%**.

---

## Project structure

```
rifayi/
├─ server.js                  # Express app: security, sessions, CSRF, routes, error handling
├─ config/
│  ├─ db.js                   # Mongoose connection
│  └─ razorpay.js             # Razorpay client + demo-mode detection
├─ models/                    # User, Category, Product, Order, Coupon, Review, Subscriber
├─ middleware/
│  ├─ auth.js                 # attachUser, requireAuth, requireAdmin, guestOnly
│  ├─ csrf.js                 # session-backed CSRF token + verification (incl. multipart)
│  ├─ upload.js               # Multer image upload (5 MB, max 6, jpg/png/webp/avif)
│  ├─ validate.js             # express-validator result handling (JSON or flash+redirect)
│  ├─ locals.js               # Template locals (cart count, wishlist, theme, SEO helpers)
│  └─ errors.js               # 404 + central error handler (JSON for API/XHR)
├─ controllers/
│  ├─ pageController.js       # Home, shop (HTTP + AJAX partial), product, search API
│  ├─ cartController.js       # Session cart, coupons, totals
│  ├─ checkoutController.js   # Checkout, place order, Razorpay order/verify, success
│  ├─ authController.js       # Login, register, logout, forgot/reset password
│  ├─ profileController.js    # Profile, password change, addresses, orders
│  ├─ wishlistController.js   # Wishlist page + toggle
│  ├─ newsletterController.js # Subscribe / unsubscribe
│  ├─ contentController.js    # Shipping, returns, size guide, about, contact, legal
│  └─ adminController.js      # Dashboard + catalog/order/customer/coupon/subscriber admin
├─ routes/                    # pages, auth, cart, checkout, profile, wishlist, newsletter, admin
├─ utils/                     # slugify, format (₹ currency/dates), cart totals helpers
├─ seed/seed.js               # Demo data: 6 categories, 32 products, users, reviews, coupons, subscribers, orders
├─ scripts/
│  ├─ smoke-test.js           # HTTP + DB smoke test (173 checks)
│  ├─ browser-check.js        # Headless Chrome E2E (98 checks)
│  ├─ fetch-extra-images.js   # Downloads the Pexels outerwear/denim shots
│  ├─ fetch-images.js / organize-images.js / contact-sheet.ps1  # Original image bootstrap
├─ views/
│  ├─ layouts/                # main.ejs (storefront), admin.ejs
│  ├─ partials/               # header, nav, footer, product-card, shop-filters, shop-results, drawers…
│  └─ pages/                  # home, shop, product, cart, checkout, order-detail, profile, wishlist,
│     │                       #   content, 403/404/500, auth/*, admin/*
├─ public/
│  ├─ css/                    # style.css (tokens/base), home.css, shop.css, pages.css, animations.css,
│  │                          #   responsive.css, admin.css
│  ├─ js/                     # main.js (theme, animations, cart, product, search), shop.js (AJAX filters),
│  │                          #   checkout.js (validation, demo modal, Razorpay), admin.js
│  ├─ img/products/           # 60+ local product & editorial photos
│  ├─ img/placeholder.svg     # Brand fallback image
│  └─ uploads/                # Admin-uploaded product images
├─ .env / .env.example
└─ package.json
```

---

## Routes overview

### Storefront
| Method | Path | Description |
| --- | --- | --- |
| GET | `/` | Animated home page |
| GET | `/shop` | Catalog with filters (`category`, `size`, `color`, `min`, `max`, `q`, `tag`, `sort`, `page`); `?ajax=1` returns the results partial |
| GET | `/shop/:slug` | Product detail, gallery, variants, reviews |
| GET | `/api/search?q=` | Live search JSON for the overlay |
| POST | `/products/:id/reviews` | Submit a review (signed-in customers; rating 1–5 + comment) |
| GET | `/pages/:slug` | Content pages (`shipping`, `returns`, `size-guide`, `about`, `contact`, `privacy`, `terms`) |
| GET | `/cart` | Cart page |
| POST | `/cart/add`, `/cart/update`, `/cart/remove` | Session cart operations |
| POST | `/cart/coupon`, `/cart/coupon/remove` | Apply / remove coupon |
| GET | `/checkout` | Checkout page (redirects to cart when empty) |
| POST | `/checkout/place` | Create order & payment: COD returns success redirect; online returns a pending order + `{ mode: 'demo' }` or Razorpay order details |
| POST | `/checkout/verify` | Verify Razorpay signature or demo payment, finalize order, reduce stock, increment coupon usage and clear the cart |
| GET | `/order/:orderNumber/success` | Order confirmation |
| GET | `/orders/:orderNumber` | Order detail (owner, session guest or admin) |
| GET/POST | `/login`, `/register`, `/logout` | Authentication |
| GET/POST | `/forgot-password`, `/reset-password/:token` | Password reset (dev link shown in-app) |
| GET | `/profile` + POST actions | Profile details, password, addresses, orders |
| GET | `/wishlist`, POST `/wishlist/toggle/:productId` | Wishlist (signed in) |
| POST | `/newsletter` | Subscribe an email (JSON or form redirect) |

### Admin (`/admin`, admin role required)
| Method | Path | Description |
| --- | --- | --- |
| GET | `/admin` | Dashboard |
| GET/POST | `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/products/:id/delete` | Product management |
| GET/POST | `/admin/categories`, `/admin/categories/:id/edit`, `/admin/categories/:id/delete` | Category management |
| GET | `/admin/orders`, `/admin/orders/:id` | Orders list + detail |
| POST | `/admin/orders/:id/status` | Update status + note; restock on cancel; delivered COD collects payment |
| GET/POST | `/admin/users`, `/admin/users/:id/block` | Customers (toggle block; admin protected) |
| GET/POST | `/admin/coupons`, `/admin/coupons/:id/toggle`, `/admin/coupons/:id/delete` | Coupons |
| GET | `/admin/subscribers` | Newsletter subscriber list |

All state-changing requests require a valid CSRF token (automatically injected into forms by the templates).

---

## Admin quick tour

1. Sign in at `/login` with `admin@rifayi.com` / `Admin@123` and open **Admin Studio** (or go to `/admin`).
2. **Products → New product** — fill the title, category, pricing, add sizes/colours with the repeaters and upload images (drag files into the dropzone) or paste image URLs.
3. **Orders** — open an order, change its status with an optional note; cancelling an order returns its items to stock, and marking a COD order delivered collects payment.
4. **Coupons** — create a code, choose percentage/flat, set minimum, cap, usage limit and expiry; pause it instead of deleting if you may run the offer again.
5. **Customers** — block abusive accounts (the admin account cannot be blocked).
6. **Newsletter** — see subscribers from the home page and footer forms.

---

## Design system

- **Palette** — charcoal ink `#1c1a17` on warm bone `#f5f1ea`, sand `#c9b79c`, muted gold accent `#b8894a`, deep atelier-dark surfaces for dark mode; semantic success/warning/danger tokens adapt per theme.
- **Typography** — Playfair Display (serif display, italic gold accents) paired with Inter (body/UI) and a monospace accent for codes.
- **Motion** — CSS keyframes, AOS reveals (re-measured after fonts/images settle so late sections always trigger), GSAP hero timeline + ScrollTrigger accents, Lenis smooth scrolling that respects `prefers-reduced-motion`, Swiper carousels with custom pagination, product image zoom, drawer/off-canvas micro-interactions. Reduced-motion users get static content instantly.
- **Accessibility** — semantic landmarks, labelled controls, focus-visible rings, aria labels/expanded states on toggles and drawers, keyboard Escape to close overlays, alt text on images.

---

## Troubleshooting

- **`EADDRINUSE :::3000`** — another instance is already running on the port. Stop it or change `PORT` in `.env`.
- **MongoDB connection refused** — make sure the MongoDB service is running, or set `MONGO_URI` to your Atlas/remote connection string.
- **Blank sections on the home page while scrolling programmatically** — AOS elements start hidden until revealed; the app refreshes AOS after `load`, `document.fonts.ready` and layout shifts. Normal scrolling and anchor links work out of the box.
- **Razorpay checkout does not open** — confirm both `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set and the server was restarted; otherwise the app falls back to demo mode by design.
- **Images missing after re-running image scripts** — run `node scripts/fetch-images.js`, `node scripts/organize-images.js`, then `node scripts/fetch-extra-images.js`.

---

## Image credits & licenses

- Product and editorial photography: curated **Unsplash** photos (free Unsplash License) downloaded locally by `scripts/fetch-images.js`.
- Outerwear/denim supplement: **Pexels** photos (free Pexels License), courtesy of Gursher Gill, Oguz Inan, Elina Volkova and Fernando Huelgas — see `scripts/fetch-extra-images.js`.
- Brand names, products, copy, prices, reviews and coupons are fictional demo content.

## License

MIT (project code). Photography remains subject to the Unsplash and Pexels licenses.
