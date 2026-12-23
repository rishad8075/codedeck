const { formatINR, ORDER_STATUSES } = require('../utils/format');
const { parseCookies, getCartSummary } = require('../utils/cart');
const Category = require('../models/Category');

function withQuery(base, q, overrides = {}) {
  const params = new URLSearchParams();
  Object.entries({ ...(q || {}), ...overrides }).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    params.set(k, v);
  });
  const s = params.toString();
  return base + (s ? `?${s}` : '');
}

/**
 * Injects helpers, theme, flash messages and cart summary into every render.
 */
async function locals(req, res, next) {
  const cookies = parseCookies(req);
  const cookieTheme = cookies.rifayi_theme === 'dark' ? 'dark' : 'light';

  res.locals.formatINR = formatINR;
  res.locals.withQuery = withQuery;
  res.locals.ORDER_STATUSES = ORDER_STATUSES;
  res.locals.devResetLink = (req.session && req.session.devResetLink) || '';
  if (req.session && req.session.devResetLink) delete req.session.devResetLink;
  res.locals.storeName = process.env.STORE_NAME || 'RIFAYI';
  res.locals.currentPath = req.originalUrl;
  res.locals.theme = cookieTheme;
  res.locals.freeShippingThreshold = Number(process.env.FREE_SHIPPING_THRESHOLD || 2999);
  res.locals.shippingFlatRate = Number(process.env.SHIPPING_FLAT_RATE || 99);
  res.locals.razorpayEnabled = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  res.locals.razorpayKeyId = process.env.RAZORPAY_KEY_ID || '';
  res.locals.currentYear = new Date().getFullYear();

  res.locals.success = req.flash ? req.flash('success') : [];
  res.locals.error = req.flash ? req.flash('error') : [];
  res.locals.info = req.flash ? req.flash('info') : [];

  // one-time old input (after failed validation)
  res.locals.old = (req.session && req.session.oldInput) || {};
  if (req.session && req.session.oldInput) delete req.session.oldInput;

  res.locals.cartCount = 0;
  res.locals.cart = null;
  try {
    const summary = await getCartSummary(req);
    res.locals.cart = summary;
    res.locals.cartCount = summary.count;
  } catch (e) {
    // Never break rendering because of cart issues
  }

  res.locals.navCategories = [];
  try {
    res.locals.navCategories = await Category.find({ isActive: true }).sort({ order: 1 }).lean();
  } catch (e) {
    /* ignore */
  }

  res.locals.query = req.query || {};
  res.locals.layout = 'layouts/main';
  next();
}

module.exports = locals;
