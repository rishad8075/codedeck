const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { ensureCart, addToCart, getCartSummary } = require('../utils/cart');

function wantsJSON(req) {
  return (
    req.xhr ||
    req.is('application/json') ||
    (req.headers.accept || '').includes('application/json') ||
    req.query.format === 'json'
  );
}

function serialize(summary) {
  return {
    count: summary.count,
    itemsPrice: summary.itemsPrice,
    discount: summary.discount,
    shipping: summary.shipping,
    total: summary.total,
    coupon: summary.coupon,
    couponMessage: summary.couponMessage || '',
    remainingForFree: summary.remainingForFree,
    freeShippingProgress: summary.freeShippingProgress,
    freeShippingThreshold: summary.freeShippingThreshold,
    items: summary.items.map((i) => ({ ...i, lineTotal: i.price * i.qty })),
  };
}

function money(n) {
  return '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

exports.getCart = async (req, res, next) => {
  try {
    res.render('pages/cart', {
      title: 'Your Bag — RIFAYI',
      pageClass: 'page-cart',
    });
  } catch (err) {
    next(err);
  }
};

exports.add = async (req, res, next) => {
  try {
    const { productId, size, color, qty } = req.body;
    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) {
      if (wantsJSON(req)) return res.status(404).json({ ok: false, message: 'This product is no longer available.' });
      req.flash('error', 'This product is no longer available.');
      return res.redirect(req.get('referer') || '/shop');
    }
    addToCart(req, product, { size, color: color || '', qty });
    const summary = await getCartSummary(req);
    const message = `${product.name} added to your bag.`;

    if (wantsJSON(req)) return res.json({ ok: true, message, cart: serialize(summary) });
    req.flash('success', message);
    res.redirect(req.get('referer') || '/shop');
  } catch (err) {
    const isCast = err.name === 'CastError';
    const friendly = isCast || /select a valid size|out of stock|Only \d+ left/i.test(err.message || '');
    const friendlyMessage = isCast ? 'This product is no longer available.' : err.message;
    if (friendly) {
      if (wantsJSON(req)) return res.status(400).json({ ok: false, message: friendlyMessage });
      req.flash('error', friendlyMessage);
      return res.redirect(req.get('referer') || '/shop');
    }
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const { productId, size, color, qty } = req.body;
    const cart = ensureCart(req);
    const idx = cart.items.findIndex(
      (i) => i.productId === String(productId) && i.size === String(size) && i.color === String(color || '')
    );
    if (idx === -1) {
      if (wantsJSON(req)) return res.status(404).json({ ok: false, message: 'Item is no longer in your bag.' });
      return res.redirect('/cart');
    }
    const nextQty = parseInt(qty, 10);
    let message = '';

    if (!nextQty || nextQty <= 0) {
      cart.items.splice(idx, 1);
      message = 'Item removed from your bag.';
    } else {
      const product = await Product.findById(productId);
      if (!product) {
        cart.items.splice(idx, 1);
        message = 'Item is no longer available and was removed.';
      } else {
        const sizeEntry = product.sizes.find((s) => s.size === cart.items[idx].size);
        const maxStock = sizeEntry ? sizeEntry.stock : 0;
        if (maxStock <= 0) {
          cart.items.splice(idx, 1);
          message = 'This size just sold out and was removed from your bag.';
        } else {
          const clamped = Math.min(nextQty, maxStock);
          if (clamped !== nextQty) message = `Only ${maxStock} left in size ${cart.items[idx].size}.`;
          cart.items[idx].qty = clamped;
          cart.items[idx].price = product.price;
        }
      }
    }

    const summary = await getCartSummary(req);
    if (wantsJSON(req)) return res.json({ ok: true, message, cart: serialize(summary) });
    if (message) req.flash('info', message);
    res.redirect(req.get('referer') || '/cart');
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const { productId, size, color } = req.body;
    const cart = ensureCart(req);
    const before = cart.items.length;
    cart.items = cart.items.filter(
      (i) => !(i.productId === String(productId) && i.size === String(size) && i.color === String(color || ''))
    );
    const summary = await getCartSummary(req);
    const message = cart.items.length < before ? 'Item removed from your bag.' : '';
    if (wantsJSON(req)) return res.json({ ok: true, message, cart: serialize(summary) });
    if (message) req.flash('info', message);
    res.redirect(req.get('referer') || '/cart');
  } catch (err) {
    next(err);
  }
};

exports.applyCoupon = async (req, res, next) => {
  try {
    const code = String(req.body.code || '').trim().toUpperCase();
    const fail = (msg) => {
      if (wantsJSON(req)) return res.status(400).json({ ok: false, message: msg });
      req.flash('error', msg);
      return res.redirect(req.get('referer') || '/cart');
    };
    if (!code) return fail('Please enter a coupon code.');

    const cart = ensureCart(req);
    if (!cart.items.length) return fail('Add something to your bag before applying a coupon.');

    const coupon = await Coupon.findOne({ code });
    if (!coupon) return fail('That coupon code isn’t valid.');

    const summary = await getCartSummary(req);
    const validity = coupon.isValid(summary.itemsPrice);
    if (!validity.ok) return fail(validity.message);

    cart.coupon = { code: coupon.code };
    const updated = await getCartSummary(req);
    const msg = `${coupon.code} applied — you saved ${money(updated.discount)}.`;
    if (wantsJSON(req)) return res.json({ ok: true, message: msg, cart: serialize(updated) });
    req.flash('success', msg);
    res.redirect(req.get('referer') || '/cart');
  } catch (err) {
    next(err);
  }
};

exports.removeCoupon = async (req, res, next) => {
  try {
    const cart = ensureCart(req);
    cart.coupon = null;
    const summary = await getCartSummary(req);
    if (wantsJSON(req)) return res.json({ ok: true, message: 'Coupon removed.', cart: serialize(summary) });
    req.flash('info', 'Coupon removed.');
    res.redirect(req.get('referer') || '/cart');
  } catch (err) {
    next(err);
  }
};
