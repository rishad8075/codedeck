const crypto = require('crypto');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { ensureCart } = require('../utils/cart');
const { getRazorpay, isConfigured } = require('../config/razorpay');

function money(n) {
  return '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/** Re-reads every cart line from the DB so prices / stock can never be tampered with client-side. */
async function buildVerifiedItems(rawItems) {
  const verified = [];
  for (const item of rawItems) {
    let product;
    try {
      product = await Product.findOne({ _id: item.productId, isActive: true });
    } catch (e) {
      product = null;
    }
    if (!product) {
      return { error: `“${item.name}” is no longer available. Please remove it from your bag.` };
    }
    const sizeEntry = product.sizes.find((s) => s.size === item.size);
    if (!sizeEntry) {
      return { error: `Size ${item.size} for “${product.name}” is no longer available. Please update your bag.` };
    }
    if (sizeEntry.stock < item.qty) {
      return {
        error: `Only ${sizeEntry.stock} left of “${product.name}” in size ${item.size}. Please update your bag.`,
      };
    }
    verified.push({
      product: product._id,
      name: product.name,
      slug: product.slug,
      image: product.primaryImage,
      size: sizeEntry.size,
      color: item.color || '',
      price: product.price,
      qty: item.qty,
    });
  }
  return { items: verified };
}

async function reduceStockAndSales(items) {
  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product) continue;
    const sizeEntry = product.sizes.find((s) => s.size === item.size);
    if (sizeEntry) sizeEntry.stock = Math.max(0, sizeEntry.stock - item.qty);
    product.numSold = (product.numSold || 0) + item.qty;
    await product.save();
  }
}

async function finalizeOrder(req, order) {
  await reduceStockAndSales(order.items);
  if (order.couponCode) {
    await Coupon.updateOne({ code: order.couponCode }, { $inc: { usedCount: 1 } });
  }
  // Clear the cart
  req.session.cart = { items: [], coupon: null };
  // Remember recent orders for guests
  const recent = Array.isArray(req.session.recentOrders) ? req.session.recentOrders : [];
  if (!recent.includes(order.orderNumber)) recent.push(order.orderNumber);
  req.session.recentOrders = recent.slice(-10);
}

function canViewOrder(req, order) {
  if (req.user && req.user.role === 'admin') return true;
  if (req.user && order.user && String(order.user) === String(req.user._id)) return true;
  const recent = (req.session && req.session.recentOrders) || [];
  return recent.includes(order.orderNumber);
}

exports.getCheckout = async (req, res, next) => {
  try {
    if (!req.session.cart || !req.session.cart.items.length) {
      req.flash('info', 'Your bag is empty — let’s find something you’ll love.');
      return res.redirect('/shop');
    }
    const user = req.user;
    const defaultAddress = user
      ? user.addresses.find((a) => a.isDefault) || user.addresses[0] || null
      : null;
    res.render('pages/checkout', {
      title: 'Secure Checkout — RIFAYI',
      pageClass: 'page-checkout',
      defaultAddress,
      addresses: user ? user.addresses : [],
    });
  } catch (err) {
    next(err);
  }
};

exports.placeOrder = async (req, res, next) => {
  try {
    const cart = ensureCart(req);
    if (!cart.items.length) {
      return res.status(400).json({ ok: false, message: 'Your bag is empty.' });
    }

    const checked = await buildVerifiedItems(cart.items);
    if (checked.error) return res.status(409).json({ ok: false, message: checked.error });
    const items = checked.items;

    const itemsPrice = items.reduce((s, i) => s + i.price * i.qty, 0);

    let discount = 0;
    let couponDoc = null;
    if (cart.coupon && cart.coupon.code) {
      couponDoc = await Coupon.findOne({ code: cart.coupon.code });
      if (couponDoc) {
        const validity = couponDoc.isValid(itemsPrice);
        if (validity.ok) discount = couponDoc.calcDiscount(itemsPrice);
        else couponDoc = null;
      }
    }

    const threshold = Number(process.env.FREE_SHIPPING_THRESHOLD || 2999);
    const flat = Number(process.env.SHIPPING_FLAT_RATE || 99);
    const shipping = itemsPrice - discount >= threshold ? 0 : flat;
    const total = Math.max(0, itemsPrice - discount) + shipping;

    const b = req.body;
    const method = b.paymentMethod === 'cod' ? 'cod' : 'razorpay';
    const email = (req.user && req.user.email) || b.email || '';

    const order = new Order({
      orderNumber: Order.generateOrderNumber(),
      user: req.user ? req.user._id : undefined,
      guestEmail: req.user ? '' : email,
      items,
      shippingAddress: {
        fullName: b.fullName,
        phone: b.phone,
        email,
        line1: b.line1,
        line2: b.line2 || '',
        city: b.city,
        state: b.state,
        pincode: b.pincode,
        country: 'India',
      },
      paymentMethod: method,
      itemsPrice,
      discount,
      shipping,
      total,
      couponCode: couponDoc ? couponDoc.code : '',
      statusHistory: [{ status: 'pending', note: 'Order placed' }],
    });

    // Optionally save the address to the signed-in user's address book
    if (req.user && b.saveAddress === 'on' && req.user.addresses.length < 6) {
      const exists = req.user.addresses.some(
        (a) => a.line1 === b.line1 && a.city === b.city && a.pincode === b.pincode
      );
      if (!exists) {
        req.user.addresses.push({
          label: req.user.addresses.length === 0 ? 'Home' : 'Saved',
          fullName: b.fullName,
          phone: b.phone,
          line1: b.line1,
          line2: b.line2 || '',
          city: b.city,
          state: b.state,
          pincode: b.pincode,
          isDefault: req.user.addresses.length === 0,
        });
        await req.user.save();
      }
    }

    // ---- Cash on Delivery (kept as a fallback option) ----
    if (method === 'cod') {
      order.payment.status = 'cod';
      order.status = 'confirmed';
      order.statusHistory.push({ status: 'confirmed', note: 'Order confirmed — Cash on Delivery' });
      await order.save();
      await finalizeOrder(req, order);
      return res.json({ ok: true, mode: 'cod', redirect: `/order/${order.orderNumber}/success` });
    }

    // ---- Razorpay (test / live) ----
    if (isConfigured()) {
      try {
        const rzp = getRazorpay();
        const rzpOrder = await rzp.orders.create({
          amount: Math.round(total * 100),
          currency: 'INR',
          receipt: order.orderNumber,
          notes: { orderNumber: order.orderNumber, customer: b.fullName },
        });
        order.payment.razorpayOrderId = rzpOrder.id;
        await order.save();

        return res.json({
          ok: true,
          mode: 'razorpay',
          key: process.env.RAZORPAY_KEY_ID,
          razorpayOrderId: rzpOrder.id,
          amount: rzpOrder.amount,
          currency: 'INR',
          orderNumber: order.orderNumber,
          name: process.env.STORE_NAME || 'RIFAYI',
          description: `Order ${order.orderNumber}`,
          prefill: { name: b.fullName, email, contact: b.phone },
          theme: { color: '#b8894a' },
          verifyUrl: '/checkout/verify',
        });
      } catch (err) {
        console.error('Razorpay order creation failed:', err && (err.error || err.message || err));
        return res.status(502).json({
          ok: false,
          message: 'The payment gateway is unavailable right now. Please try again or choose Cash on Delivery.',
        });
      }
    }

    // ---- Demo mode (no Razorpay keys configured) ----
    await order.save();
    return res.json({
      ok: true,
      mode: 'demo',
      demo: true,
      key: '',
      razorpayOrderId: '',
      amount: Math.round(total * 100),
      currency: 'INR',
      orderNumber: order.orderNumber,
      name: process.env.STORE_NAME || 'RIFAYI',
      description: `Order ${order.orderNumber}`,
      prefill: { name: b.fullName, email, contact: b.phone },
      theme: { color: '#b8894a' },
      verifyUrl: '/checkout/verify',
    });
  } catch (err) {
    next(err);
  }
};

exports.verifyPayment = async (req, res, next) => {
  try {
    const { orderNumber, razorpay_payment_id, razorpay_order_id, razorpay_signature, demo } = req.body;
    const order = await Order.findOne({ orderNumber });
    if (!order) return res.status(404).json({ ok: false, message: 'Order not found.' });

    // Idempotent: already paid/confirmed
    if (order.payment.status === 'paid') {
      return res.json({ ok: true, redirect: `/order/${order.orderNumber}/success` });
    }

    if (demo) {
      if (isConfigured()) {
        return res.status(400).json({ ok: false, message: 'Demo payments are disabled because Razorpay keys are configured.' });
      }
      order.payment.status = 'paid';
      order.payment.razorpayPaymentId =
        razorpay_payment_id && String(razorpay_payment_id).startsWith('pay_demo_')
          ? razorpay_payment_id
          : 'pay_demo_' + crypto.randomBytes(6).toString('hex');
      order.payment.paidAt = new Date();
      order.isPaid = true;
      order.paidAt = new Date();
      order.status = 'confirmed';
      order.statusHistory.push({ status: 'confirmed', note: 'Payment received (demo mode)' });
      await order.save();
      await finalizeOrder(req, order);
      return res.json({ ok: true, redirect: `/order/${order.orderNumber}/success` });
    }

    if (!isConfigured()) {
      return res.status(400).json({ ok: false, message: 'Razorpay is not configured on this server.' });
    }
    if (!razorpay_order_id || razorpay_order_id !== order.payment.razorpayOrderId) {
      return res.status(400).json({ ok: false, message: 'This payment does not match the order.' });
    }

    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const gotBuf = Buffer.from(String(razorpay_signature || ''), 'utf8');
    const valid = expectedBuf.length === gotBuf.length && crypto.timingSafeEqual(expectedBuf, gotBuf);

    if (!valid) {
      order.payment.status = 'failed';
      await order.save();
      return res.status(400).json({
        ok: false,
        message: 'Payment verification failed. If money was deducted, it will be refunded automatically.',
      });
    }

    order.payment.status = 'paid';
    order.payment.razorpayPaymentId = razorpay_payment_id;
    order.payment.razorpaySignature = razorpay_signature;
    order.payment.paidAt = new Date();
    order.isPaid = true;
    order.paidAt = new Date();
    order.status = 'confirmed';
    order.statusHistory.push({ status: 'confirmed', note: 'Payment verified via Razorpay' });
    await order.save();
    await finalizeOrder(req, order);

    return res.json({ ok: true, redirect: `/order/${order.orderNumber}/success` });
  } catch (err) {
    next(err);
  }
};

exports.orderSuccess = async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber });
    if (!order || !canViewOrder(req, order)) {
      res.status(404);
      return res.render('pages/404', { title: 'Order not found' });
    }
    res.render('pages/order-detail', {
      title: `Order ${order.orderNumber} Confirmed — RIFAYI`,
      pageClass: 'page-order',
      order,
      isSuccess: true,
    });
  } catch (err) {
    next(err);
  }
};

exports.orderDetail = async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber });
    if (!order || !canViewOrder(req, order)) {
      res.status(404);
      return res.render('pages/404', { title: 'Order not found' });
    }
    res.render('pages/order-detail', {
      title: `Order ${order.orderNumber} — RIFAYI`,
      pageClass: 'page-order',
      order,
      isSuccess: false,
    });
  } catch (err) {
    next(err);
  }
};

exports.money = money;
