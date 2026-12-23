const Coupon = require('../models/Coupon');

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k) out[k] = decodeURIComponent(v);
    }
  });
  return out;
}

function ensureCart(req) {
  if (!req.session.cart || !Array.isArray(req.session.cart.items)) {
    req.session.cart = { items: [], coupon: null };
  }
  if (req.session.cart.coupon === undefined) req.session.cart.coupon = null;
  return req.session.cart;
}

/**
 * Adds a product to the session cart. Throws on stock issues.
 */
function addToCart(req, product, { size, color, qty = 1 } = {}) {
  const cart = ensureCart(req);
  const sizes = product.sizes || [];
  const sizeEntry = sizes.find((s) => s.size === size) || null;
  if (!sizeEntry) throw new Error('Please select a valid size.');
  if (sizeEntry.stock < 1) throw new Error(`Size ${sizeEntry.size} is out of stock.`);

  const colors = product.colors || [];
  const colorEntry = colors.find((c) => c.name === color) || colors[0] || null;
  const chosenColor = colorEntry ? colorEntry.name : '';

  const requested = Math.max(1, parseInt(qty, 10) || 1);
  const existing = cart.items.find(
    (i) => i.productId === String(product._id) && i.size === sizeEntry.size && i.color === chosenColor
  );

  if (existing) {
    const nextQty = Math.min(existing.qty + requested, sizeEntry.stock);
    if (nextQty === existing.qty) throw new Error(`Only ${sizeEntry.stock} left in size ${sizeEntry.size}.`);
    existing.qty = nextQty;
    existing.price = product.price;
    existing.name = product.name;
    existing.image = product.primaryImage;
  } else {
    cart.items.push({
      productId: String(product._id),
      name: product.name,
      slug: product.slug,
      image: product.primaryImage,
      price: product.price,
      size: sizeEntry.size,
      color: chosenColor,
      qty: Math.min(requested, sizeEntry.stock),
    });
  }
  return cart;
}

function cartCount(req) {
  if (!req.session || !req.session.cart || !Array.isArray(req.session.cart.items)) return 0;
  return req.session.cart.items.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
}

async function getCartSummary(req) {
  const cart = ensureCart(req);
  const items = cart.items.map((i) => ({ ...i }));
  const itemsPrice = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const count = items.reduce((sum, i) => sum + i.qty, 0);

  let discount = 0;
  let coupon = null;
  let couponMessage = '';

  if (cart.coupon && cart.coupon.code) {
    const dbCoupon = await Coupon.findOne({ code: cart.coupon.code });
    if (!dbCoupon) {
      cart.coupon = null;
    } else {
      const validity = dbCoupon.isValid(itemsPrice);
      if (validity.ok) {
        discount = dbCoupon.calcDiscount(itemsPrice);
        coupon = {
          code: dbCoupon.code,
          type: dbCoupon.type,
          value: dbCoupon.value,
          description: dbCoupon.description,
        };
      } else {
        couponMessage = validity.message;
        cart.coupon = null;
      }
    }
  }

  const threshold = Number(process.env.FREE_SHIPPING_THRESHOLD || 2999);
  const flatRate = Number(process.env.SHIPPING_FLAT_RATE || 99);
  const shipping = itemsPrice === 0 ? 0 : itemsPrice - discount >= threshold ? 0 : flatRate;
  const total = Math.max(0, itemsPrice - discount) + shipping;

  return {
    items,
    count,
    itemsPrice,
    discount,
    coupon,
    couponMessage,
    shipping,
    total,
    freeShippingThreshold: threshold,
    remainingForFree: Math.max(0, threshold - itemsPrice),
    freeShippingProgress: Math.min(100, Math.round((itemsPrice / threshold) * 100)),
  };
}

module.exports = { parseCookies, ensureCart, addToCart, cartCount, getCartSummary };
