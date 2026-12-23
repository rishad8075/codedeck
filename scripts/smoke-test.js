/* eslint-disable no-console */
/**
 * RIFAYI smoke test — exercises the running app end to end over HTTP.
 *
 *   node scripts/smoke-test.js [baseUrl]
 *
 * Needs the server running (npm start) and a seeded database (npm run seed:fresh).
 * It creates and then cleans up its own test records (user, product, category, coupon, review).
 * Orders placed during the run are kept in the database.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fs = require('fs');
const mongoose = require('mongoose');

const BASE = (process.argv[2] || process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const ROOT = path.join(__dirname, '..');

const Product = require('../models/Product');
const Category = require('../models/Category');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const Review = require('../models/Review');
const Subscriber = require('../models/Subscriber');

const RUPEE = '\u20B9';
const stamp = Date.now().toString(36);
const TEST_EMAIL = `smoke.${stamp}@rifayi.test`;
const TEST_PRODUCT_NAME = `Smoke Test Blazer ${stamp}`;
const TEST_CATEGORY_NAME = `Smoke Cat ${stamp}`;
const TEST_COUPON = `SMK${stamp.slice(-5)}`.toUpperCase();

const results = { pass: 0, fail: 0, failures: [] };

function section(title) {
  console.log('\n' + title);
}
function check(name, cond, detail) {
  if (cond) {
    results.pass += 1;
    console.log('  ok   ' + name);
  } else {
    results.fail += 1;
    const msg = name + (detail !== undefined && detail !== '' ? '  -> ' + String(detail).slice(0, 260) : '');
    results.failures.push(msg);
    console.log('  FAIL ' + msg);
  }
}
function checkPage(name, r, status, includes) {
  const markers = includes || [];
  const missing = markers.filter((m) => !(r.text || '').includes(m));
  const noErr = !/Something went wrong on our side|Internal Server Error|ReferenceError|TypeError:/.test(r.text || '');
  const ok = r.status === status && missing.length === 0 && noErr;
  check(name, ok, `status=${r.status}${missing.length ? ' missing=[' + missing.join(', ') + ']' : ''}${r.location ? ' loc=' + r.location : ''}${!noErr ? ' (error text in page)' : ''}`);
  return ok;
}

/* ------------------------------------------------------------------ */
/* Tiny HTTP client with a cookie jar                                  */
/* ------------------------------------------------------------------ */
class Client {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
    this.csrf = '';
  }
  cookieHeader() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
  storeCookies(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of list) {
      const pair = raw.split(';')[0];
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (!v || /^expires=Thu, 01 Jan 1970/i.test(raw)) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
  }
  async raw(pathname, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (this.cookies.size) headers.Cookie = this.cookieHeader();
    const res = await fetch(BASE + pathname, {
      method: opts.method || 'GET',
      headers,
      body: opts.body,
      redirect: 'manual',
    });
    this.storeCookies(res);
    const text = await res.text();
    return { status: res.status, headers: res.headers, text, location: res.headers.get('location') || '' };
  }
  get(pathname, headers) {
    return this.raw(pathname, { headers });
  }
  /** GET an HTML page and pick up the CSRF token rendered into it. */
  async page(pathname) {
    const r = await this.raw(pathname, { headers: { Accept: 'text/html' } });
    const m = r.text.match(/<meta name="csrf-token" content="([^"]+)"/);
    if (m) this.csrf = m[1];
    return r;
  }
  async postForm(pathname, fields = {}, opts = {}) {
    const body = new URLSearchParams({ _csrf: this.csrf, ...fields });
    const headers = { Accept: 'text/html', 'Content-Type': 'application/x-www-form-urlencoded' };
    if (opts.referer) headers.Referer = BASE + opts.referer;
    return this.raw(pathname, { method: 'POST', headers, body: body.toString() });
  }
  async postJSON(pathname, payload = {}, opts = {}) {
    const body = JSON.stringify({ _csrf: this.csrf, ...payload });
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (opts.referer) headers.Referer = BASE + opts.referer;
    const r = await this.raw(pathname, { method: 'POST', headers, body });
    let json = null;
    try {
      json = JSON.parse(r.text);
    } catch (e) {
      json = null;
    }
    return { status: r.status, json, text: r.text, location: r.location };
  }
  async login(email, password) {
    await this.page('/login');
    return this.postForm('/login', { email, password });
  }
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */
async function main() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/rifayi');
  console.log(`Smoke test against ${BASE} (db: ${mongoose.connection.name})`);

  // Fixtures from the seeded database
  const categories = await Category.find({ isActive: true }).sort({ order: 1 }).lean();
  const products = await Product.find({ isActive: true }).lean();
  const p1 = products.find((p) => p.name === 'Oxford Button-Down Shirt') || products.find((p) => p.price >= 1500 && p.price <= 2800);
  const p2 = products.find((p) => p.name === 'Pima Cotton Polo') || products.find((p) => p._id.toString() !== (p1 && p1._id.toString()));
  if (!categories.length || !p1 || !p2) throw new Error('Seed data missing — run `npm run seed:fresh` first.');

  const p1Size = p1.sizes.find((s) => s.stock >= 6) || p1.sizes[0];
  const p1Color = (p1.colors[0] || {}).name || '';
  const p2Size = p2.sizes.find((s) => s.stock >= 2) || p2.sizes[0];
  const p2Color = (p2.colors[0] || {}).name || '';
  const stockOf = async (pid, size) => {
    const doc = await Product.findById(pid).lean();
    const s = doc.sizes.find((x) => x.size === size);
    return s ? s.stock : -1;
  };

  const created = { userId: null, productId: null, categoryId: null, couponId: null, reviewId: null, files: [], orderNumber: null };

  try {
    /* ================================================================
       A. Storefront pages (anonymous)
       ================================================================ */
    section('A. Storefront pages');
    const anon = new Client('anon');
    let r = await anon.page('/');
    checkPage('GET /', r, 200, ['hero__title', 'id="preloader"', 'newArrivalsSwiper', 'testimonialsSwiper', 'id="cartDrawer"', 'id="searchOverlay"', 'window.RIFAYI']);
    check('CSRF meta token exposed on home', /^[a-f0-9]{48}$/.test(anon.csrf), anon.csrf);

    r = await anon.get('/shop');
    checkPage('GET /shop', r, 200, ['id="filterForm"', 'id="shopResults"', 'id="shopResultsInner"']);

    r = await anon.get('/shop?sort=price-asc&category=' + encodeURIComponent(categories[0].slug));
    checkPage('GET /shop?sort=price-asc&category=' + categories[0].slug, r, 200, ['id="shopResultsInner"']);

    r = await anon.get('/shop?sort=price-desc&min=1000&max=5000');
    checkPage('GET /shop?sort=price-desc&min=1000&max=5000', r, 200, ['id="shopResultsInner"']);

    r = await anon.get('/shop?tag=new&sort=popular');
    checkPage('GET /shop?tag=new&sort=popular', r, 200, ['id="shopResultsInner"']);

    r = await anon.get('/shop?q=shirt');
    checkPage('GET /shop?q=shirt', r, 200, ['id="shopResultsInner"']);
    check('search query returns at least one product card', r.text.includes('product-card'));

    r = await anon.get('/shop?category=does-not-exist&page=999');
    check('GET /shop with bogus filters does not 500', r.status === 200, `status=${r.status}`);

    r = await anon.get('/shop?ajax=1&sort=price-asc', { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/html' });
    check('AJAX shop partial renders without layout', r.status === 200 && r.text.includes('shopResultsInner') && !/<html/i.test(r.text), `status=${r.status}`);
    check('AJAX shop partial has data-sort-select + product-card', r.text.includes('data-sort-select') && r.text.includes('product-card'));

    r = await anon.get('/shop?ajax=1&q=zzzzzznotaproduct');
    check('AJAX shop empty state renders', r.status === 200 && /empty-state/i.test(r.text), `status=${r.status}`);

    r = await anon.get('/api/search?q=shirt', { Accept: 'application/json' });
    let searchJson = null;
    try {
      searchJson = JSON.parse(r.text);
    } catch (e) {
      searchJson = null;
    }
    check('GET /api/search?q=shirt → JSON results', r.status === 200 && searchJson && searchJson.ok === true && Array.isArray(searchJson.results) && searchJson.results.length > 0 && searchJson.results[0].slug, `status=${r.status}`);

    r = await anon.get('/api/search?q=' + encodeURIComponent('zzzzzz'));
    check('GET /api/search with no matches → ok with empty list', r.status === 200 && JSON.parse(r.text).ok === true && JSON.parse(r.text).results.length === 0);

    r = await anon.get('/shop/' + p1.slug);
    checkPage('GET /shop/' + p1.slug, r, 200, ['id="productForm"', 'id="galleryMain"', 'id="addToBagBtn"', 'id="qtyInput"', 'data-wishlist', 'data-quick-add']);

    r = await anon.get('/shop/definitely-not-a-product');
    check('Unknown product → 404', r.status === 404, `status=${r.status}`);

    const contentSlugs = ['shipping', 'returns', 'size-guide', 'about', 'contact', 'privacy', 'terms'];
    for (const slug of contentSlugs) {
      r = await anon.get('/pages/' + slug);
      checkPage(`GET /pages/${slug}`, r, 200, ['page-content', 'content-main']);
    }
    r = await anon.get('/pages/not-a-real-page');
    check('Unknown content page → 404', r.status === 404, `status=${r.status}`);

    r = await anon.get('/cart');
    checkPage('GET /cart (empty)', r, 200, ['id="cartPageItems"', 'id="cartSummaryBox"']);
    r = await anon.get('/checkout');
    check('GET /checkout with empty bag redirects to /shop', r.status === 302 && r.location === '/shop', `status=${r.status} loc=${r.location}`);
    r = await anon.get('/wishlist');
    check('GET /wishlist anonymous redirects to /login', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);
    r = await anon.get('/profile');
    check('GET /profile anonymous redirects to /login', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);

    r = await anon.page('/login');
    checkPage('GET /login', r, 200, ['action="/login"', 'name="password"', 'name="email"']);
    r = await anon.page('/register');
    checkPage('GET /register', r, 200, ['action="/register"', 'name="confirmPassword"']);
    r = await anon.page('/forgot-password');
    checkPage('GET /forgot-password', r, 200, ['forgot']);

    r = await anon.get('/definitely-not-a-page');
    check('Unknown URL → 404 page', r.status === 404, `status=${r.status}`);
    r = await anon.get('/api/nope', { Accept: 'application/json' });
    check('Unknown /api URL → 404 JSON', r.status === 404 && /"ok":false/.test(r.text), `status=${r.status} body=${r.text.slice(0, 80)}`);
    r = await anon.get('/cart/add', { 'X-Requested-With': 'XMLHttpRequest' });
    check('GET on POST-only /cart/add → 404 (not 500)', r.status === 404, `status=${r.status}`);

    /* ---------- Newsletter ---------- */
    section('B. Newsletter (AJAX)');
    await anon.page('/');
    let j = await anon.postJSON('/newsletter', { email: 'not-an-email' });
    check('Newsletter rejects invalid email with 422 JSON', j.status === 422 && j.json && j.json.ok === false, `status=${j.status}`);
    const newsEmail = `smoke.news.${stamp}@rifayi.test`;
    j = await anon.postJSON('/newsletter', { email: newsEmail, source: 'smoke-test' });
    check('Newsletter accepts valid email', j.status === 200 && j.json && j.json.ok === true && /Welcome/i.test(j.json.message || ''), `status=${j.status} ${j.text.slice(0, 100)}`);
    const sub = await Subscriber.findOne({ email: newsEmail }).lean();
    check('Subscriber stored in DB', !!sub);
    const before = new Client('csrf');
    await before.page('/');
    const noCsrf = await before.raw('/newsletter', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nocsrf@rifayi.test' }),
    });
    check('Newsletter without CSRF → 403 JSON', noCsrf.status === 403 && /"ok":false/.test(noCsrf.text), `status=${noCsrf.status}`);

    /* ================================================================
       C. Cart (guest) + coupons
       ================================================================ */
    section('C. Cart & coupons (guest)');
    const cart = new Client('cart');
    await cart.page('/');
    j = await cart.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 1 });
    check('Add p1 to bag', j.status === 200 && j.json && j.json.ok === true && j.json.cart.count === 1, `status=${j.status} ${j.text.slice(0, 120)}`);
    check('Cart item price/total computed', j.json && j.json.cart.itemsPrice === p1.price && j.json.cart.shipping === (p1.price >= 2999 ? 0 : 99) && j.json.cart.total === p1.price + j.json.cart.shipping, JSON.stringify(j.json && j.json.cart && { ip: j.json.cart.itemsPrice, sh: j.json.cart.shipping, total: j.json.cart.total }));

    j = await cart.postJSON('/cart/coupon', { code: 'welcome10' });
    check('Apply WELCOME10 (lowercase input)', j.status === 200 && j.json && j.json.ok === true && j.json.cart.coupon && j.json.cart.coupon.code === 'WELCOME10', `status=${j.status} ${j.text.slice(0, 140)}`);
    const expectW = Math.min(500, Math.round((p1.price * 10) / 100));
    check('WELCOME10 discount = 10% capped 500', j.json && j.json.cart.discount === expectW, JSON.stringify(j.json && j.json.cart && { discount: j.json.cart.discount, expectW }));
    check('Coupon success message contains rupee sign', j.json && (j.json.message || '').includes(RUPEE), j.json && j.json.message);

    j = await cart.postJSON('/cart/coupon', { code: 'NOPE123' });
    check('Invalid coupon → 400 JSON', j.status === 400 && j.json && j.json.ok === false, `status=${j.status}`);

    j = await cart.postJSON('/cart/update', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 2 });
    check('Increment qty to 2', j.status === 200 && j.json && j.json.ok === true && j.json.cart.count === 2 && j.json.cart.itemsPrice === p1.price * 2, `status=${j.status} ${j.text.slice(0, 120)}`);
    check('Free shipping unlocked above threshold (when 2×price ≥ 2999)', j.json && j.json.cart.shipping === (p1.price * 2 - j.json.cart.discount >= 2999 ? 0 : 99), JSON.stringify(j.json && j.json.cart && { ship: j.json.cart.shipping, ip: j.json.cart.itemsPrice }));

    j = await cart.postJSON('/cart/coupon', { code: 'RIFAYI500' });
    check('RIFAYI500 applies (or explains minimum)', (j.status === 200 && j.json.ok) || (j.status === 400 && j.json.ok === false), `status=${j.status}`);
    // make sure whichever coupon applies, removal works
    j = await cart.postJSON('/cart/coupon/remove', {});
    check('Remove coupon', j.status === 200 && j.json && j.json.ok === true && j.json.cart.coupon === null && j.json.cart.discount === 0, `status=${j.status}`);

    // Coupon minimum error message should have a properly formatted rupee amount
    j = await cart.postJSON('/cart/coupon', { code: 'FESTIVE20' });
    const festiveMsg = (j.json && (j.json.message || '')) || '';
    if (p1.price * 2 < 4999) {
      check('FESTIVE20 below minimum → 400 with rupee amount', j.status === 400 && /4,999/.test(festiveMsg) && festiveMsg.includes(RUPEE), `status=${j.status} msg=${festiveMsg}`);
    } else {
      check('FESTIVE20 applied on qualifying cart', j.status === 200 && j.json.ok === true, `status=${j.status} msg=${festiveMsg}`);
      await cart.postJSON('/cart/coupon/remove', {});
      await cart.postJSON('/cart/update', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 2 });
    }

    // Decrement, then remove entirely
    j = await cart.postJSON('/cart/update', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 1 });
    check('Decrement qty to 1', j.json && j.json.ok && j.json.cart.count === 1, `status=${j.status}`);
    j = await cart.postJSON('/cart/update', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 0 });
    check('Qty 0 removes the line', j.json && j.json.ok && j.json.cart.count === 0 && j.json.cart.items.length === 0 && /removed/i.test(j.json.message || ''), `status=${j.status} ${j.text.slice(0, 120)}`);

    // Adding again + remove endpoint
    j = await cart.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 1 });
    check('Re-add p1', j.json && j.json.ok && j.json.cart.count === 1, `status=${j.status}`);
    j = await cart.postJSON('/cart/remove', { productId: p1._id.toString(), size: p1Size.size, color: p1Color });
    check('Remove line via /cart/remove', j.json && j.json.ok && j.json.cart.count === 0, `status=${j.status}`);

    // Invalid requests
    j = await cart.postJSON('/cart/add', { productId: 'not-an-object-id', size: 'S', color: '', qty: 1 });
    check('Add with malformed product id → 400 friendly JSON', j.status === 400 && j.json && j.json.ok === false && /no longer available/i.test(j.json.message || ''), `status=${j.status} ${j.text.slice(0, 120)}`);
    j = await cart.postJSON('/cart/add', { productId: p1._id.toString(), size: 'NO-SUCH-SIZE', color: p1Color, qty: 1 });
    check('Add with invalid size → 400 JSON', j.status === 400 && j.json && !j.json.ok, `status=${j.status} ${j.text.slice(0, 120)}`);
    j = await cart.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 9999 });
    check('Add clamps quantity to available stock', j.status === 200 && j.json && j.json.ok && j.json.cart.count === Math.min(9999, p1Size.stock), `status=${j.status} count=${j.json && j.json.cart && j.json.cart.count}`);
    await cart.postJSON('/cart/remove', { productId: p1._id.toString(), size: p1Size.size, color: p1Color });

    /* ================================================================
       D. Checkout (guest, COD + demo gateway)
       ================================================================ */
    section('D. Checkout (guest) — COD & demo payment');
    const orderBase = {
      fullName: 'Smoke Tester',
      phone: '9876543210',
      email: 'smoke.order@rifayi.test',
      line1: '12 Smoke Lane, Bandra West',
      line2: 'Near the park',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
    };

    await cart.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 1 });
    await cart.postJSON('/cart/add', { productId: p2._id.toString(), size: p2Size.size, color: p2Color, qty: 1 });
    r = await cart.page('/cart');
    checkPage('GET /cart with 2 items', r, 200, ['id="cartPageItems"', 'id="cartSummaryBox"']);
    r = await cart.page('/checkout');
    checkPage('GET /checkout (guest with items)', r, 200, ['id="checkoutForm"', 'id="demoPayModal"', 'id="placeOrderBtn"']);
    check('Checkout page exposes Razorpay/demo config', r.text.includes('window.RIFAYI'));

    j = await cart.postJSON('/checkout/place', { ...orderBase, phone: '12345', paymentMethod: 'cod' });
    check('Checkout validation failure → 422 JSON with errors array', j.status === 422 && j.json && j.json.ok === false && Array.isArray(j.json.errors), `status=${j.status} ${j.text.slice(0, 140)}`);

    const itemsPrice = p1.price + p2.price;
    const shipCOD = itemsPrice >= 2999 ? 0 : 99;
    const stockP1Before = await stockOf(p1._id, p1Size.size);
    const stockP2Before = await stockOf(p2._id, p2Size.size);
    const soldP1Before = (await Product.findById(p1._id).lean()).numSold || 0;

    j = await cart.postJSON('/checkout/place', { ...orderBase, paymentMethod: 'cod' });
    check('COD order placed', j.status === 200 && j.json && j.json.ok === true && j.json.mode === 'cod' && /^\/order\/.+\/success$/.test(j.json.redirect || ''), `status=${j.status} ${j.text.slice(0, 160)}`);
    const codNumber = j.json && j.json.redirect ? j.json.redirect.split('/')[2] : null;
    const codOrder = codNumber ? await Order.findOne({ orderNumber: codNumber }).lean() : null;
    check('COD order stored (confirmed, totals, address)', !!codOrder && codOrder.status === 'confirmed' && codOrder.total === itemsPrice + shipCOD && codOrder.paymentMethod === 'cod' && codOrder.payment.status === 'cod' && codOrder.items.length === 2 && codOrder.shippingAddress.city === 'Mumbai' && codOrder.shippingAddress.line2 === 'Near the park', codOrder ? JSON.stringify({ st: codOrder.status, total: codOrder.total, exp: itemsPrice + shipCOD, items: codOrder.items.length }) : 'missing');
    check('COD order reduced stock', (await stockOf(p1._id, p1Size.size)) === stockP1Before - 1 && (await stockOf(p2._id, p2Size.size)) === stockP2Before - 1, `${stockP1Before}->${await stockOf(p1._id, p1Size.size)}`);
    check('COD order increased numSold', ((await Product.findById(p1._id).lean()).numSold || 0) === soldP1Before + 1);

    r = await cart.get(j.json.redirect);
    checkPage('GET order success page (same session)', r, 200, [codNumber, 'order']);
    const stranger = new Client('stranger');
    r = await stranger.get('/order/' + codNumber + '/success');
    check('Order success page is private to session/owner', r.status === 404, `status=${r.status}`);
    r = await cart.get('/orders/' + codNumber);
    checkPage('GET /orders/:orderNumber (recent guest order)', r, 200, [codNumber]);
    r = await cart.get('/checkout');
    check('Bag cleared after order → /checkout redirects to /shop', r.status === 302 && r.location === '/shop', `status=${r.status} loc=${r.location}`);
    j = await cart.postJSON('/checkout/place', { ...orderBase, paymentMethod: 'cod' });
    check('Placing an order with empty bag → 400 JSON', j.status === 400 && j.json && j.json.ok === false && /empty/i.test(j.json.message || ''), `status=${j.status} ${j.text.slice(0, 120)}`);

    // ---- Demo Razorpay flow with coupon ----
    await cart.page('/shop');
    j = await cart.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 2 });
    check('Add p1 ×2 for prepaid order', j.json && j.json.ok && j.json.cart.count === 2, `status=${j.status}`);
    j = await cart.postJSON('/cart/coupon', { code: 'WELCOME10' });
    check('WELCOME10 applied for prepaid order', j.json && j.json.ok && j.json.cart.coupon && j.json.cart.coupon.code === 'WELCOME10', `status=${j.status} ${j.text.slice(0, 120)}`);
    const welcomeBefore = await Coupon.findOne({ code: 'WELCOME10' }).lean();
    const demoExpectedDiscount = Math.min(500, Math.round((p1.price * 2 * 10) / 100));
    const demoExpectedShip = p1.price * 2 - demoExpectedDiscount >= 2999 ? 0 : 99;
    const demoExpectedTotal = p1.price * 2 - demoExpectedDiscount + demoExpectedShip;
    const stockBeforeDemo = await stockOf(p1._id, p1Size.size);

    j = await cart.postJSON('/checkout/place', { ...orderBase, paymentMethod: 'razorpay' });
    check('Razorpay order → demo mode response', j.status === 200 && j.json && j.json.ok === true && j.json.mode === 'demo' && j.json.orderNumber && j.json.amount === demoExpectedTotal * 100 && j.json.prefill && j.json.prefill.contact === orderBase.phone, `status=${j.status} ${j.text.slice(0, 200)}`);
    const demoNumber = j.json && j.json.orderNumber;
    created.orderNumber = demoNumber || created.orderNumber;
    let demoOrder = demoNumber ? await Order.findOne({ orderNumber: demoNumber }).lean() : null;
    check('Prepaid demo order saved as pending/unpaid before verification', !!demoOrder && demoOrder.status === 'pending' && demoOrder.payment.status === 'pending' && demoOrder.discount === demoExpectedDiscount && demoOrder.total === demoExpectedTotal && demoOrder.couponCode === 'WELCOME10', demoOrder ? JSON.stringify({ st: demoOrder.status, ps: demoOrder.payment.status, disc: demoOrder.discount, total: demoOrder.total }) : 'missing');
    check('Stock NOT reduced before payment verification', (await stockOf(p1._id, p1Size.size)) === stockBeforeDemo);

    j = await cart.postJSON('/checkout/verify', { orderNumber: demoNumber, demo: true });
    check('Demo payment verified → redirect to success', j.status === 200 && j.json && j.json.ok === true && j.json.redirect === `/order/${demoNumber}/success`, `status=${j.status} ${j.text.slice(0, 160)}`);
    demoOrder = await Order.findOne({ orderNumber: demoNumber }).lean();
    check('Order marked paid + confirmed + payment id', demoOrder.status === 'confirmed' && demoOrder.payment.status === 'paid' && demoOrder.isPaid === true && /^pay_demo_/.test(demoOrder.payment.razorpayPaymentId || ''), JSON.stringify({ st: demoOrder.status, ps: demoOrder.payment.status, pid: demoOrder.payment.razorpayPaymentId }));
    check('Stock reduced by 2 after verification', (await stockOf(p1._id, p1Size.size)) === stockBeforeDemo - 2, `${stockBeforeDemo} -> ${await stockOf(p1._id, p1Size.size)}`);
    const welcomeAfter = await Coupon.findOne({ code: 'WELCOME10' }).lean();
    check('Coupon usedCount incremented', welcomeAfter.usedCount === (welcomeBefore.usedCount || 0) + 1, `${welcomeBefore.usedCount} -> ${welcomeAfter.usedCount}`);

    j = await cart.postJSON('/checkout/verify', { orderNumber: demoNumber, demo: true });
    check('Re-verifying a paid order is idempotent (no extra stock reduction)', j.status === 200 && j.json && j.json.ok === true && (await stockOf(p1._id, p1Size.size)) === stockBeforeDemo - 2, `status=${j.status}`);
    r = await cart.get(j.json.redirect);
    checkPage('GET success page for prepaid order', r, 200, [demoNumber, RUPEE]);
    r = await cart.get('/checkout');
    check('Bag cleared after prepaid order', r.status === 302, `status=${r.status}`);

    j = await cart.postJSON('/checkout/verify', { orderNumber: 'RIF-00000000-0000', demo: true });
    check('Verify unknown order → 404 JSON', j.status === 404 && j.json && j.json.ok === false, `status=${j.status}`);

    /* ================================================================
       E. Customer account flows
       ================================================================ */
    section('E. Customer account (register, profile, addresses, wishlist, reviews, password, reset)');
    const cust = new Client('customer');
    await cust.page('/register');
    r = await cust.postForm('/register', { name: 'Smoke User', email: TEST_EMAIL, password: 'Smoke@1234', confirmPassword: 'Smoke@1234' }, { referer: '/register' });
    check('POST /register → redirect', r.status === 302, `status=${r.status} loc=${r.location}`);
    let user = await User.findOne({ email: TEST_EMAIL }).select('+password').lean();
    created.userId = user ? user._id : null;
    check('Registered user stored with hashed password', !!user && user.password && user.password !== 'Smoke@1234' && user.name === 'Smoke User');
    r = await cust.page('/');
    checkPage('GET / after register (logged in)', r, 200, ['/logout', 'Smoke']);
    r = await cust.page('/profile');
    checkPage('GET /profile', r, 200, ['Smoke User', TEST_EMAIL]);

    r = await cust.postForm('/profile', { name: 'Smoke User Jr', phone: '9876501234' }, { referer: '/profile' });
    check('POST /profile updates name + phone', r.status === 302 && (await User.findById(created.userId).lean()).name === 'Smoke User Jr', `status=${r.status} loc=${r.location}`);

    r = await cust.postForm('/profile/addresses', {
      label: 'Studio',
      fullName: 'Smoke User Jr',
      phone: '9876501234',
      line1: '42 Test Street, Bandra',
      line2: 'Floor 2',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
      isDefault: 'on',
    }, { referer: '/profile' });
    user = await User.findById(created.userId).lean();
    check('POST /profile/addresses saves address (default)', r.status === 302 && user.addresses.length === 1 && user.addresses[0].city === 'Mumbai' && user.addresses[0].isDefault === true && user.addresses[0].label === 'Studio', `status=${r.status} n=${user.addresses.length}`);
    const addrId = user.addresses[0] ? String(user.addresses[0]._id) : '';

    r = await cust.postForm('/profile/addresses', { fullName: 'Bad', phone: '123', line1: 'x', city: 'Mumbai', state: 'MH', pincode: '12' }, { referer: '/profile' });
    check('Invalid address is rejected (no new address saved)', r.status === 302 && (await User.findById(created.userId).lean()).addresses.length === 1, `status=${r.status}`);

    // Wishlist toggle (JSON)
    let wl = await cust.postJSON('/wishlist/toggle/' + p1._id.toString(), {});
    check('Wishlist toggle adds product', wl.status === 200 && wl.json && wl.json.ok === true && wl.json.added === true && wl.json.count === 1, `status=${wl.status} ${wl.text.slice(0, 120)}`);
    r = await cust.page('/wishlist');
    checkPage('GET /wishlist shows saved product', r, 200, ['id="wishlistGrid"', p1.name, 'data-wishlist="' + p1._id.toString() + '"']);
    wl = await cust.postJSON('/wishlist/toggle/' + p2._id.toString(), {});
    check('Wishlist toggle adds second product', wl.json && wl.json.ok && wl.json.added === true && wl.json.count === 2, `status=${wl.status}`);
    wl = await cust.postJSON('/wishlist/toggle/' + p2._id.toString(), {});
    check('Wishlist toggle removes product', wl.json && wl.json.ok && wl.json.added === false && wl.json.count === 1, `status=${wl.status}`);
    wl = await cust.postJSON('/wishlist/toggle/bad-id', {});
    check('Wishlist toggle on malformed id → 404 JSON', wl.status === 404 && wl.json && wl.json.ok === false, `status=${wl.status} ${wl.text.slice(0, 100)}`);
    r = await anon.postJSON('/wishlist/toggle/' + p1._id.toString(), {});
    check('Wishlist toggle requires sign in (anonymous gets redirect)', r.status === 302 || (r.json && r.json.ok === false), `status=${r.status} loc=${r.location}`);

    // Review
    const reviewBefore = await Review.countDocuments({ product: p1._id, user: created.userId });
    r = await cust.postForm('/products/' + p1._id.toString() + '/reviews', { rating: '5', title: 'Smoke review', comment: 'Excellent cotton and a crisp collar — happy with this purchase.' }, { referer: '/shop/' + p1.slug + '#reviews' });
    check('Logged-in customer can post a review', r.status === 302 && /#reviews$/.test(r.location || ''), `status=${r.status} loc=${r.location}`);
    const review = await Review.findOne({ product: p1._id, user: created.userId }).lean();
    if (reviewBefore === 0) created.reviewId = review ? review._id : null;
    check('Review stored with rating 5', !!review && review.rating === 5 && review.comment.includes('crisp collar'), review ? `rating=${review.rating}` : 'missing');
    r = await anon.get('/shop/' + p1.slug);
    check('Product page renders reviews section', r.status === 200 && r.text.includes('reviews'));

    // Checkout as logged-in user with saved address
    j = await cust.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 1 });
    check('Customer adds product to bag', j.json && j.json.ok && j.json.cart.count === 1, `status=${j.status}`);
    r = await cust.page('/checkout');
    checkPage('GET /checkout (logged in)', r, 200, ['id="checkoutForm"', 'data-address', 'Smoke User Jr']);
    check('Checkout pre-fills saved address chip', r.text.includes('42 Test Street, Bandra'));
    j = await cust.postJSON('/checkout/place', {
      fullName: 'Smoke User Jr',
      phone: '9876501234',
      email: TEST_EMAIL,
      line1: '99 Order Lane',
      line2: '',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      paymentMethod: 'cod',
      saveAddress: 'on',
    });
    check('Logged-in COD order placed', j.status === 200 && j.json && j.json.ok === true && j.json.mode === 'cod', `status=${j.status} ${j.text.slice(0, 140)}`);
    const custNumber = j.json && j.json.redirect ? j.json.redirect.split('/')[2] : null;
    const custOrder = custNumber ? await Order.findOne({ orderNumber: custNumber }).lean() : null;
    check('Order linked to user, no guest email', !!custOrder && String(custOrder.user) === String(created.userId) && !custOrder.guestEmail);
    user = await User.findById(created.userId).lean();
    check('saveAddress added second address (not duplicated)', user.addresses.length === 2 && user.addresses.some((a) => a.line1 === '99 Order Lane' && a.city === 'Pune'), `n=${user.addresses.length}`);
    r = await cust.get('/orders/' + custNumber);
    checkPage('Owner can view /orders/:orderNumber', r, 200, [custNumber]);
    r = await anon.get('/order/' + custNumber + '/success');
    check('Another visitor cannot view the user order → 404', r.status === 404, `status=${r.status}`);

    // Delete an address + set default
    r = await cust.postForm('/profile/addresses/' + addrId + '/delete', {}, { referer: '/profile' });
    user = await User.findById(created.userId).lean();
    check('Delete address removes it', r.status === 302 && user.addresses.length === 1, `status=${r.status} n=${user.addresses.length}`);

    // Change password
    r = await cust.postForm('/profile/password', { currentPassword: 'wrong-pass', newPassword: 'Smoke@5678', confirmPassword: 'Smoke@5678' }, { referer: '/profile' });
    check('Password change with wrong current password rejected (still logged in & old works)', r.status === 302 && (await User.findById(created.userId).select('+password').lean()).password && (await bcryptCompare('Smoke@1234', (await User.findById(created.userId).select('+password').lean()).password)), `status=${r.status}`);
    r = await cust.postForm('/profile/password', { currentPassword: 'Smoke@1234', newPassword: 'Smoke@5678', confirmPassword: 'Smoke@5678' }, { referer: '/profile' });
    const afterPwd = await User.findById(created.userId).select('+password').lean();
    check('Password change succeeds', r.status === 302 && (await bcryptCompare('Smoke@5678', afterPwd.password)), `status=${r.status}`);

    // Logout
    await cust.page('/');
    r = await cust.postForm('/logout', {}, { referer: '/' });
    check('POST /logout redirects home', r.status === 302 && r.location === '/', `status=${r.status} loc=${r.location}`);
    r = await cust.get('/profile');
    check('After logout /profile redirects to /login', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);

    // Forgot / reset password
    const guest2 = new Client('reset');
    await guest2.page('/forgot-password');
    r = await guest2.postForm('/forgot-password', { email: TEST_EMAIL }, { referer: '/forgot-password' });
    check('POST /forgot-password redirects to /login', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);
    r = await guest2.page('/login');
    const linkMatch = r.text.match(/\/reset-password\/[a-f0-9]+/);
    check('Dev reset link shown on login page (non-production)', !!linkMatch, linkMatch ? '' : 'no link found');
    const resetTokenPath = linkMatch ? linkMatch[0] : '';
    if (resetTokenPath) {
      r = await guest2.page(resetTokenPath);
      checkPage('GET reset-password link', r, 200, ['reset']);
      r = await guest2.postForm(resetTokenPath, { password: 'Smoke@9999', confirmPassword: 'Smoke@9999' }, { referer: resetTokenPath });
      check('POST reset-password → redirect /login', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);
      r = await guest2.login(TEST_EMAIL, 'Smoke@9999');
      check('Login with newly reset password', r.status === 302 && r.location !== '/login', `status=${r.status} loc=${r.location}`);
      const oldPwd = new Client('oldpwd');
      r = await oldPwd.login(TEST_EMAIL, 'Smoke@5678');
      check('Old password no longer works', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);
      r = await guest2.page('/profile');
      checkPage('Reset user is logged in (GET /profile)', r, 200, ['Smoke User Jr']);
      await guest2.postForm('/logout', {}, { referer: '/' });
    }
    r = await guest2.page('/reset-password/not-a-real-token');
    check('Invalid reset token redirects to /forgot-password', r.status === 302 && r.location === '/forgot-password', `status=${r.status} loc=${r.location}`);

    /* ================================================================
       F. Admin panel
       ================================================================ */
    section('F. Admin panel');
    const admin = new Client('admin');
    r = await admin.get('/admin');
    check('GET /admin anonymous → redirect /login', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);
    r = await admin.login('admin@rifayi.com', 'Admin@123');
    check('Admin login redirects to /admin', r.status === 302 && r.location === '/admin', `status=${r.status} loc=${r.location}`);
    r = await admin.page('/admin');
    checkPage('GET /admin (dashboard)', r, 200, ['admin-sidebar', 'Dashboard']);
    r = await admin.get('/admin/products');
    checkPage('GET /admin/products', r, 200, ['/admin/products/new']);
    r = await admin.get('/admin/products?q=shirt');
    checkPage('GET /admin/products?q=shirt', r, 200, ['admin']);
    r = await admin.get('/admin/products/new');
    checkPage('GET /admin/products/new', r, 200, ['id="productForm"', 'id="addSizeBtn"', 'id="addColorBtn"', 'id="uploadBox"', '?_csrf=']);
    r = await admin.get('/admin/products/' + p1._id.toString() + '/edit');
    checkPage('GET /admin/products/:id/edit', r, 200, ['id="productForm"', p1.name]);
    r = await admin.get('/admin/categories');
    checkPage('GET /admin/categories', r, 200, ['admin']);
    r = await admin.get('/admin/orders');
    checkPage('GET /admin/orders', r, 200, ['admin']);
    r = await admin.get('/admin/orders?status=delivered&q=rif');
    checkPage('GET /admin/orders?status=delivered&q=rif', r, 200, ['admin']);
    r = await admin.get('/admin/orders/' + codOrder._id.toString());
    checkPage('GET /admin/orders/:id', r, 200, [codNumber, 'Smoke Tester']);
    r = await admin.get('/admin/users');
    checkPage('GET /admin/users', r, 200, ['admin']);
    r = await admin.get('/admin/users?q=demo');
    checkPage('GET /admin/users?q=demo', r, 200, ['demo@rifayi.com']);
    r = await admin.get('/admin/coupons');
    checkPage('GET /admin/coupons', r, 200, ['WELCOME10', 'data-copy']);
    r = await admin.get('/admin/subscribers');
    checkPage('GET /admin/subscribers', r, 200, ['data-copy', newsEmail]);
    r = await admin.get('/admin/orders/not-an-id');
    check('GET /admin/orders/:badId does not 500', r.status === 302 || r.status === 404, `status=${r.status}`);

    // Non-admin cannot enter admin
    const demo = new Client('demo');
    r = await demo.login('demo@rifayi.com', 'demo1234');
    check('Demo customer login', r.status === 302 && r.location !== '/login', `status=${r.status} loc=${r.location}`);
    r = await demo.get('/admin');
    check('Non-admin GET /admin → 403 page', r.status === 403, `status=${r.status}`);

    // ---- Admin: categories CRUD ----
    r = await admin.postForm('/admin/categories', { name: TEST_CATEGORY_NAME, tagline: 'Smoke tagline', description: 'Created by smoke test', image: '/img/products/backpack.jpg', order: '99', isActive: 'on' }, { referer: '/admin/categories' });
    let cat = await Category.findOne({ name: TEST_CATEGORY_NAME });
    created.categoryId = cat ? cat._id : null;
    check('Create category', r.status === 302 && !!cat && cat.slug && cat.isActive === true && cat.order === 99, `status=${r.status} ${cat && cat.slug}`);
    r = await admin.get('/admin/categories?edit=' + (cat ? cat._id.toString() : ''));
    checkPage('GET /admin/categories?edit=… prefilled', r, 200, [TEST_CATEGORY_NAME]);
    r = await admin.postForm('/admin/categories/' + (cat ? cat._id.toString() : ''), { name: TEST_CATEGORY_NAME + ' X', tagline: 'Updated', image: '/img/products/backpack.jpg', order: '5', isActive: 'on' }, { referer: '/admin/categories' });
    cat = await Category.findById(created.categoryId).lean();
    check('Update category', r.status === 302 && cat && cat.name === TEST_CATEGORY_NAME + ' X' && cat.order === 5, `status=${r.status} ${cat && cat.name}`);
    r = await admin.postForm('/admin/categories', { name: 'A' }, { referer: '/admin/categories' });
    check('Category validation failure redirects with flash (no crash)', r.status === 302, `status=${r.status}`);

    // Deleting a category that still has products is refused
    const seededCat = categories[0];
    r = await admin.postForm('/admin/categories/' + seededCat._id.toString() + '/delete', {}, { referer: '/admin/categories' });
    check('Category with products cannot be deleted', r.status === 302 && !!(await Category.findById(seededCat._id).lean()), `status=${r.status}`);

    // ---- Admin: products (multipart) ----
    const imgPath = path.join(ROOT, 'public', 'img', 'products', 'backpack.jpg');
    const imgBlob = new Blob([fs.readFileSync(imgPath)], { type: 'image/jpeg' });
    const catIdStr = created.categoryId.toString();
    const productDesc = 'A smoke-test blazer cut from lightweight wool with a soft shoulder and half-canvas construction for everyday wear.';

    // a) Missing CSRF on multipart → rejected before anything is stored
    const badFd = new FormData();
    badFd.append('name', 'Should Not Exist ' + stamp);
    badFd.append('description', productDesc);
    badFd.append('category', catIdStr);
    badFd.append('price', '100');
    r = await admin.raw('/admin/products', { method: 'POST', headers: { Accept: 'text/html', Referer: BASE + '/admin/products/new' }, body: badFd });
    check('Multipart product create without CSRF rejected', r.status === 302 && /\/admin\/products\/new$/.test(r.location) && !(await Product.exists({ name: 'Should Not Exist ' + stamp })), `status=${r.status} loc=${r.location}`);

    const buildProductForm = (fields, withFile) => {
      const fd = new FormData();
      Object.keys(fields).forEach((k) => {
        const v = fields[k];
        if (Array.isArray(v)) v.forEach((item) => fd.append(k, item));
        else fd.append(k, v);
      });
      if (withFile) fd.append('images', imgBlob, `smoke-upload-${stamp}.jpg`);
      return fd;
    };
    const productFields = {
      name: TEST_PRODUCT_NAME,
      category: catIdStr,
      price: '4200',
      oldPrice: '5200',
      shortDescription: 'Smoke-test blazer in navy wool.',
      description: productDesc,
      fabric: '80% Wool, 20% Polyamide',
      fit: 'Tailored fit',
      care: 'Dry clean only',
      tags: 'smoke, blazer, wool',
      sizeName: ['38', '40'],
      sizeStock: ['7', '9'],
      colorName: ['Navy', 'Charcoal'],
      colorHex: ['#1f2a44', '#333333'],
      isActive: 'on',
      isNewArrival: 'on',
      isFeatured: 'on',
    };

    // b) Validation failure (missing description) → flash + redirect, nothing saved
    const invalidFields = { ...productFields, name: 'Invalid ' + stamp, description: 'too short' };
    r = await admin.raw('/admin/products?_csrf=' + encodeURIComponent(admin.csrf), { method: 'POST', headers: { Accept: 'text/html', Referer: BASE + '/admin/products/new' }, body: buildProductForm(invalidFields, false) });
    check('Product validation failure redirects with flash', r.status === 302 && !(await Product.exists({ name: 'Invalid ' + stamp })), `status=${r.status} loc=${r.location}`);

    // c) Valid create with one uploaded image
    r = await admin.raw('/admin/products?_csrf=' + encodeURIComponent(admin.csrf), { method: 'POST', headers: { Accept: 'text/html', Referer: BASE + '/admin/products/new' }, body: buildProductForm(productFields, true) });
    const createdProduct = await Product.findOne({ name: TEST_PRODUCT_NAME });
    created.productId = createdProduct ? createdProduct._id : null;
    check('Create product (multipart + upload)', r.status === 302 && !!createdProduct && createdProduct.price === 4200 && createdProduct.oldPrice === 5200, `status=${r.status} loc=${r.location}`);
    if (createdProduct) {
      check('Uploaded image stored under /uploads and on disk', createdProduct.images.length === 1 && createdProduct.images[0].startsWith('/uploads/') && fs.existsSync(path.join(ROOT, 'public', createdProduct.images[0])), JSON.stringify(createdProduct.images));
      created.files.push(createdProduct.images[0]);
      check('Sizes parsed from repeated fields', createdProduct.sizes.length === 2 && createdProduct.sizes[0].size === '38' && createdProduct.sizes[0].stock === 7 && createdProduct.sizes[1].stock === 9, JSON.stringify(createdProduct.sizes.map((s) => [s.size, s.stock])));
      check('Colours parsed from repeated fields', createdProduct.colors.length === 2 && createdProduct.colors[0].name === 'Navy' && createdProduct.colors[0].hex === '#1f2a44', JSON.stringify(createdProduct.colors.map((c) => c.name)));
      check('Flags isNewArrival/isFeatured/isActive + tags saved', createdProduct.isNewArrival === true && createdProduct.isFeatured === true && createdProduct.isActive === true && createdProduct.tags.includes('blazer'), JSON.stringify({ n: createdProduct.isNewArrival, f: createdProduct.isFeatured, t: createdProduct.tags }));
      check('Slug generated', createdProduct.slug && createdProduct.slug.startsWith('smoke-test-blazer'), createdProduct.slug);

      r = await anon.get('/shop/' + createdProduct.slug);
      checkPage('New product is live on storefront', r, 200, [TEST_PRODUCT_NAME, 'New arrival']);
      r = await anon.get('/api/search?q=' + encodeURIComponent('Smoke Test Blazer'));
      check('New product findable via search API', r.status === 200 && r.text.includes(createdProduct.slug), r.text.slice(0, 120));

      // d) Update (price change, preserve image via imageUrls textarea)
      const editFields = {
        ...productFields,
        price: '3900',
        shortDescription: 'Updated smoke-test blazer.',
        imageUrls: createdProduct.images.join('\n'),
      };
      delete editFields.isNewArrival; // unchecked
      r = await admin.raw('/admin/products/' + createdProduct._id.toString() + '?_csrf=' + encodeURIComponent(admin.csrf), { method: 'POST', headers: { Accept: 'text/html', Referer: BASE + '/admin/products/' + createdProduct._id.toString() + '/edit' }, body: buildProductForm(editFields, false) });
      const updatedProduct = await Product.findById(createdProduct._id).lean();
      check('Update product (price, flags, images preserved)', r.status === 302 && updatedProduct.price === 3900 && updatedProduct.shortDescription === 'Updated smoke-test blazer.' && updatedProduct.isNewArrival === false && updatedProduct.images.length === 1 && updatedProduct.images[0] === createdProduct.images[0], `status=${r.status} loc=${r.location}`);

      // e) Bad file type is rejected gracefully
      const badTypeFd = buildProductForm({ ...productFields, name: 'Bad Type ' + stamp }, false);
      badTypeFd.append('images', new Blob(['not an image'], { type: 'text/plain' }), 'evil.txt');
      r = await admin.raw('/admin/products?_csrf=' + encodeURIComponent(admin.csrf), { method: 'POST', headers: { Accept: 'text/html', Referer: BASE + '/admin/products/new' }, body: badTypeFd });
      check('Non-image upload rejected gracefully (no 500)', r.status < 500, `status=${r.status} loc=${r.location}`);
      const badTypeProduct = await Product.findOne({ name: 'Bad Type ' + stamp });
      if (badTypeProduct) {
        badTypeProduct.images.forEach((u) => created.files.push(u));
      }

      // f) Delete product
      r = await admin.postForm('/admin/products/' + createdProduct._id.toString() + '/delete', {}, { referer: '/admin/products' });
      check('Delete product', r.status === 302 && !(await Product.findById(createdProduct._id)), `status=${r.status}`);
      r = await anon.get('/shop/' + createdProduct.slug);
      check('Deleted product page → 404', r.status === 404, `status=${r.status}`);
    }

    // ---- Admin: coupons ----
    r = await admin.postForm('/admin/coupons', { code: TEST_COUPON.toLowerCase(), type: 'percentage', value: '15', minOrder: '2000', maxDiscount: '400', usageLimit: '5', isActive: 'on', description: 'Smoke coupon' }, { referer: '/admin/coupons' });
    let cp = await Coupon.findOne({ code: TEST_COUPON });
    created.couponId = cp ? cp._id : null;
    check('Create coupon (uppercased)', r.status === 302 && !!cp && cp.value === 15 && cp.minOrder === 2000 && cp.maxDiscount === 400 && cp.type === 'percentage', `status=${r.status} loc=${r.location}`);
    r = await admin.postForm('/admin/coupons/' + (cp ? cp._id.toString() : '') + '/toggle', {}, { referer: '/admin/coupons' });
    cp = await Coupon.findById(created.couponId).lean();
    check('Toggle coupon active flag', r.status === 302 && cp && cp.isActive === false, `status=${r.status}`);
    // Use it in a cart to verify behaviour flows through
    await cart.page('/shop');
    await cart.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 1 });
    j = await cart.postJSON('/cart/coupon', { code: TEST_COUPON });
    check('Inactive coupon rejected at cart', j.status === 400 && /no longer active/i.test((j.json && j.json.message) || ''), `status=${j.status} ${j.text.slice(0, 120)}`);
    await admin.postForm('/admin/coupons/' + created.couponId.toString() + '/toggle', {}, { referer: '/admin/coupons' });
    j = await cart.postJSON('/cart/coupon', { code: TEST_COUPON });
    check('Re-activated coupon applies', j.status === 200 && j.json && j.json.ok === true && j.json.cart.coupon.code === TEST_COUPON && j.json.cart.discount === Math.min(400, Math.round((j.json.cart.itemsPrice * 15) / 100)), `status=${j.status} ${j.text.slice(0, 140)}`);
    await cart.postJSON('/cart/coupon/remove', {});
    await cart.postJSON('/cart/remove', { productId: p1._id.toString(), size: p1Size.size, color: p1Color });
    r = await admin.postForm('/admin/coupons/' + created.couponId.toString() + '/delete', {}, { referer: '/admin/coupons' });
    check('Delete coupon', r.status === 302 && !(await Coupon.findById(created.couponId)), `status=${r.status}`);
    created.couponId = null;

    // ---- Admin: orders status ----
    r = await admin.postForm('/admin/orders/' + codOrder._id.toString() + '/status', { status: 'processing', note: 'Packed by smoke test' }, { referer: '/admin/orders/' + codOrder._id });
    let ord = await Order.findById(codOrder._id).lean();
    check('Admin updates order status → processing', r.status === 302 && ord.status === 'processing' && ord.statusHistory.some((h) => h.status === 'processing'), `status=${r.status} ord=${ord.status}`);

    const stockBeforeCancel = await stockOf(p1._id, p1Size.size);
    r = await admin.postForm('/admin/orders/' + codOrder._id.toString() + '/status', { status: 'cancelled', note: 'Smoke cancel' }, { referer: '/admin/orders/' + codOrder._id });
    ord = await Order.findById(codOrder._id).lean();
    check('Admin cancels COD order → cancelled + restocked', r.status === 302 && ord.status === 'cancelled' && (await stockOf(p1._id, p1Size.size)) === stockBeforeCancel + 1 && (await stockOf(p2._id, p2Size.size)) === stockP2Before, `status=${r.status} ord=${ord.status} stock=${await stockOf(p1._id, p1Size.size)}`);
    r = await admin.postForm('/admin/orders/' + codOrder._id.toString() + '/status', { status: 'shipped' }, { referer: '/admin/orders/' + codOrder._id });
    check('Cancelled order cannot be reopened', r.status === 302 && (await Order.findById(codOrder._id).lean()).status === 'cancelled', `status=${r.status}`);
    r = await admin.postForm('/admin/orders/' + codOrder._id.toString() + '/status', { status: 'bogus' }, { referer: '/admin/orders/' + codOrder._id });
    check('Invalid order status ignored', r.status === 302 && (await Order.findById(codOrder._id).lean()).status === 'cancelled', `status=${r.status}`);

    // unpaid prepaid order cannot be shipped: create one quickly via a guest cart, then test
    const prepaidCart = new Client('prepaid');
    await prepaidCart.page('/shop');
    await prepaidCart.postJSON('/cart/add', { productId: p1._id.toString(), size: p1Size.size, color: p1Color, qty: 1 });
    j = await prepaidCart.postJSON('/checkout/place', { ...orderBase, paymentMethod: 'razorpay' });
    const unpaidNumber = j.json && j.json.orderNumber;
    const unpaidOrder = unpaidNumber ? await Order.findOne({ orderNumber: unpaidNumber }) : null;
    if (unpaidOrder) {
      r = await admin.postForm('/admin/orders/' + unpaidOrder._id.toString() + '/status', { status: 'shipped' }, { referer: '/admin/orders/' + unpaidOrder._id });
      check('Unpaid prepaid order cannot be marked shipped', r.status === 302 && (await Order.findById(unpaidOrder._id).lean()).status === 'pending', `status=${r.status}`);
      await Order.deleteOne({ _id: unpaidOrder._id });
    } else {
      check('Unpaid prepaid order fixture created', false, `status=${j.status} ${j.text.slice(0, 120)}`);
    }

    // ---- Admin: users block / unblock ----
    r = await admin.postForm('/admin/users/' + created.userId.toString() + '/block', {}, { referer: '/admin/users' });
    let blockedUser = await User.findById(created.userId).lean();
    check('Block customer account', r.status === 302 && blockedUser.isBlocked === true, `status=${r.status}`);
    const blockedClient = new Client('blocked');
    r = await blockedClient.login(TEST_EMAIL, 'Smoke@9999');
    check('Blocked user cannot sign in', r.status === 302 && r.location === '/login', `status=${r.status} loc=${r.location}`);
    r = await admin.postForm('/admin/users/' + created.userId.toString() + '/block', {}, { referer: '/admin/users' });
    blockedUser = await User.findById(created.userId).lean();
    check('Unblock customer account', r.status === 302 && blockedUser.isBlocked === false, `status=${r.status}`);

    const adminUser = await User.findOne({ email: 'admin@rifayi.com' }).lean();
    r = await admin.postForm('/admin/users/' + adminUser._id.toString() + '/block', {}, { referer: '/admin/users' });
    check('Admin account cannot be blocked', r.status === 302 && (await User.findById(adminUser._id).lean()).isBlocked === false, `status=${r.status}`);

    // Admin product upload route CSRF with header works too (smoke the header path on a throwaway invalid request)
    const hdrFd = buildProductForm({ ...productFields, name: 'Header CSRF ' + stamp, description: 'too short' }, false);
    r = await admin.raw('/admin/products', { method: 'POST', headers: { Accept: 'text/html', Referer: BASE + '/admin/products/new', 'x-csrf-token': admin.csrf }, body: hdrFd });
    check('Multipart with x-csrf-token header passes CSRF gate (then fails validation)', r.status === 302 && /\/admin\/products\/new$/.test(r.location) && !(await Product.exists({ name: 'Header CSRF ' + stamp })), `status=${r.status} loc=${r.location}`);

    // Delete test category now that it has no products
    r = await admin.postForm('/admin/categories/' + created.categoryId.toString() + '/delete', {}, { referer: '/admin/categories' });
    check('Delete empty test category', r.status === 302 && !(await Category.findById(created.categoryId)), `status=${r.status}`);
    created.categoryId = null;

    await admin.page('/admin');
    r = await admin.postForm('/logout', {}, { referer: '/' });
    check('Admin logout', r.status === 302 && r.location === '/', `status=${r.status} loc=${r.location}`);
  } finally {
    /* ---------------- Cleanup ---------------- */
    try {
      if (created.reviewId) await Review.deleteOne({ _id: created.reviewId });
      // remove any reviews this test user wrote on other products
      if (created.userId) {
        await Review.deleteMany({ user: created.userId });
        await User.deleteOne({ _id: created.userId });
      }
      if (created.productId) await Product.deleteOne({ _id: created.productId });
      const badProd = await Product.findOne({ name: 'Bad Type ' + stamp });
      if (badProd) {
        badProd.images.forEach((u) => created.files.push(u));
        await Product.deleteOne({ _id: badProd._id });
      }
      await Product.deleteMany({ name: { $in: ['Should Not Exist ' + stamp, 'Invalid ' + stamp, 'Header CSRF ' + stamp] } });
      if (created.categoryId) await Category.deleteOne({ _id: created.categoryId });
      await Category.deleteMany({ name: { $regex: '^Smoke Cat ' + stamp } });
      if (created.couponId) await Coupon.deleteOne({ _id: created.couponId });
      await Coupon.deleteMany({ code: TEST_COUPON });
      await Subscriber.deleteMany({ email: { $regex: '^smoke\\.(news\\.)?' + stamp + '@rifayi\\.test$' } });
      for (const u of created.files) {
        const abs = path.join(ROOT, 'public', u.replace(/^\//, ''));
        if (abs.startsWith(path.join(ROOT, 'public', 'uploads')) && fs.existsSync(abs)) fs.unlinkSync(abs);
      }
    } catch (e) {
      console.error('Cleanup warning:', e.message);
    }
    await mongoose.disconnect();
  }

  console.log(`\n================ Smoke test summary ================`);
  console.log(`Passed: ${results.pass}   Failed: ${results.fail}`);
  if (results.failures.length) {
    console.log('Failures:');
    results.failures.forEach((f) => console.log('  - ' + f));
    process.exitCode = 1;
  } else {
    console.log('All checks passed.');
  }
}

let _bcrypt = null;
async function bcryptCompare(plain, hash) {
  if (!_bcrypt) _bcrypt = require('bcryptjs');
  return _bcrypt.compare(plain, hash);
}

main().catch((err) => {
  console.error('\nSmoke test crashed:', err);
  process.exitCode = 1;
});
