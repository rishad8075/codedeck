const Order = require('../models/Order');
const Product = require('../models/Product');
const Category = require('../models/Category');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const Subscriber = require('../models/Subscriber');
const { slugify } = require('../utils/slugify');
const { ORDER_STATUSES } = require('../utils/format');

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function asArray(v) {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function parseSizes(body) {
  const names = asArray(body.sizeName);
  const stocks = asArray(body.sizeStock);
  return names
    .map((n, i) => ({ size: String(n).trim(), stock: Math.max(0, parseInt(stocks[i], 10) || 0) }))
    .filter((s) => s.size);
}

function parseColors(body) {
  const names = asArray(body.colorName);
  const hexes = asArray(body.colorHex);
  return names
    .map((n, i) => ({
      name: String(n).trim().slice(0, 30),
      hex: /^#[0-9a-fA-F]{6}$/.test(hexes[i] || '') ? hexes[i] : '#1a1a1a',
    }))
    .filter((c) => c.name);
}

async function uniqueProductSlug(name, excludeId) {
  const base = slugify(name) || 'product';
  let slug = base;
  let i = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const query = { slug };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Product.exists(query);
    if (!exists) return slug;
    i += 1;
    slug = `${base}-${i}`;
  }
}

function readProductForm(req) {
  const b = req.body || {};
  const urlImages = String(b.imageUrls || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const uploaded = (req.files || []).map((f) => `/uploads/${f.filename}`);
  return {
    name: String(b.name || '').trim(),
    shortDescription: String(b.shortDescription || '').trim().slice(0, 220),
    description: String(b.description || '').trim(),
    category: b.category || undefined,
    price: Number(b.price) || 0,
    oldPrice: Number(b.oldPrice) || 0,
    images: [...urlImages, ...uploaded],
    sizes: parseSizes(b),
    colors: parseColors(b),
    fabric: String(b.fabric || '').trim(),
    fit: String(b.fit || '').trim(),
    care: String(b.care || '').trim(),
    tags: String(b.tags || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12),
    isFeatured: b.isFeatured === 'on',
    isNewArrival: b.isNewArrival === 'on',
    isActive: b.isActive === 'on',
  };
}

function renderForm(res, { product, categories, isEdit, formError }) {
  return res.render('pages/admin/product-form', {
    layout: 'layouts/admin',
    adminPage: 'products',
    title: isEdit ? `Edit ${product.name} — Admin` : 'New product — Admin',
    product,
    categories,
    isEdit,
    formError: formError || '',
  });
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

exports.dashboard = async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start7 = new Date(today);
    start7.setDate(start7.getDate() - 6);

    const [totalOrders, revenueAgg, totalProducts, totalUsers, pendingOrders, recentOrders, allProducts, topProducts, statusAgg, weeklyAgg] =
      await Promise.all([
        Order.countDocuments({ status: { $ne: 'cancelled' } }),
        Order.aggregate([
          { $match: { status: { $ne: 'cancelled' } } },
          { $group: { _id: null, revenue: { $sum: '$total' }, avg: { $avg: '$total' }, collected: { $sum: { $cond: [{ $eq: ['$isPaid', true] }, '$total', 0] } } } },
        ]),
        Product.countDocuments({ isActive: true }),
        User.countDocuments({ role: 'user' }),
        Order.countDocuments({ status: 'pending' }),
        Order.find().sort({ createdAt: -1 }).limit(6).populate('user', 'name email').lean(),
        Product.find({ isActive: true }).select('name images sizes price isActive').lean(),
        Product.find({ isActive: true }).sort({ numSold: -1 }).limit(5).lean(),
        Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Order.aggregate([
          { $match: { status: { $ne: 'cancelled' }, createdAt: { $gte: start7 } } },
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, total: { $sum: '$total' }, orders: { $sum: 1 } } },
        ]),
      ]);

    const stockOf = (p) => (p.sizes || []).reduce((s, x) => s + (Number(x.stock) || 0), 0);
    const lowStock = allProducts
      .map((p) => ({ _id: p._id, name: p.name, image: (p.images && p.images[0]) || '', price: p.price, stock: stockOf(p) }))
      .filter((p) => p.stock <= 10)
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 6);
    const outOfStock = allProducts.filter((p) => stockOf(p) === 0).length;

    const statusCounts = {};
    statusAgg.forEach((s) => {
      statusCounts[s._id] = s.count;
    });

    const weeklyMap = {};
    weeklyAgg.forEach((w) => {
      weeklyMap[w._id] = w;
    });
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(start7);
      d.setDate(start7.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        date: key,
        total: weeklyMap[key] ? weeklyMap[key].total : 0,
        orders: weeklyMap[key] ? weeklyMap[key].orders : 0,
      });
    }
    const maxDay = Math.max(1, ...days.map((d) => d.total));
    days.forEach((d) => {
      d.height = Math.max(4, Math.round((d.total / maxDay) * 100));
    });

    const revenue = revenueAgg[0] ? revenueAgg[0].revenue : 0;
    const avgOrder = revenueAgg[0] ? Math.round(revenueAgg[0].avg) : 0;
    const collected = revenueAgg[0] ? revenueAgg[0].collected : 0;

    res.render('pages/admin/dashboard', {
      layout: 'layouts/admin',
      adminPage: 'dashboard',
      title: 'Dashboard — Admin',
      stats: {
        revenue,
        collected,
        avgOrder,
        totalOrders,
        totalProducts,
        totalUsers,
        pendingOrders,
        outOfStock,
      },
      recentOrders,
      lowStock,
      topProducts,
      statusCounts,
      days,
    });
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

exports.products = async (req, res, next) => {
  try {
    const { q = '', category = '', status = '' } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 10;
    const filter = {};
    if (q) {
      const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { tags: rx }];
    }
    if (category) filter.category = category;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (status === 'low') filter['sizes.stock'] = { $lte: 3 };

    const [products, total, categories] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean({ virtuals: true }),
      Product.countDocuments(filter),
      Category.find().sort({ order: 1 }).lean(),
    ]);
    const pages = Math.max(1, Math.ceil(total / limit));

    res.render('pages/admin/products', {
      layout: 'layouts/admin',
      adminPage: 'products',
      title: 'Products — Admin',
      products,
      categories,
      total,
      page,
      pages,
      filters: { q, category, status },
    });
  } catch (err) {
    next(err);
  }
};

exports.productNew = async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ order: 1 }).lean();
    renderForm(res, {
      product: {
        name: '',
        shortDescription: '',
        description: '',
        category: '',
        price: '',
        oldPrice: '',
        images: [],
        sizes: [{ size: 'S', stock: 10 }, { size: 'M', stock: 10 }, { size: 'L', stock: 10 }],
        colors: [{ name: 'Black', hex: '#1a1a1a' }],
        fabric: '',
        fit: '',
        care: '',
        tags: [],
        isFeatured: false,
        isNewArrival: true,
        isActive: true,
      },
      categories,
      isEdit: false,
    });
  } catch (err) {
    next(err);
  }
};

exports.productCreate = async (req, res, next) => {
  try {
    if (req.fileValidationError) {
      req.flash('error', req.fileValidationError);
      return res.redirect('/admin/products/new');
    }
    const data = readProductForm(req);
    data.slug = await uniqueProductSlug(data.name);
    if (!data.images.length) data.images = ['/img/products/white-shirt-hanger.jpg'];
    const product = await Product.create(data);
    req.flash('success', `“${product.name}” created.`);
    res.redirect('/admin/products');
  } catch (err) {
    if (err.name === 'ValidationError') {
      req.flash('error', Object.values(err.errors)[0].message);
      return res.redirect('/admin/products/new');
    }
    next(err);
  }
};

exports.productEdit = async (req, res, next) => {
  try {
    const [product, categories] = await Promise.all([
      Product.findById(req.params.id).lean(),
      Category.find().sort({ order: 1 }).lean(),
    ]);
    if (!product) {
      req.flash('error', 'Product not found.');
      return res.redirect('/admin/products');
    }
    renderForm(res, { product, categories, isEdit: true });
  } catch (err) {
    next(err);
  }
};

exports.productUpdate = async (req, res, next) => {
  try {
    if (req.fileValidationError) {
      req.flash('error', req.fileValidationError);
      return res.redirect(`/admin/products/${req.params.id}/edit`);
    }
    const product = await Product.findById(req.params.id);
    if (!product) {
      req.flash('error', 'Product not found.');
      return res.redirect('/admin/products');
    }
    const data = readProductForm(req);
    if (data.name !== product.name) data.slug = await uniqueProductSlug(data.name, product._id);
    if (!data.images.length) data.images = product.images.length ? product.images : ['/img/products/white-shirt-hanger.jpg'];
    Object.assign(product, data);
    await product.save();
    req.flash('success', `“${product.name}” updated.`);
    res.redirect('/admin/products');
  } catch (err) {
    if (err.name === 'ValidationError') {
      req.flash('error', Object.values(err.errors)[0].message);
      return res.redirect(`/admin/products/${req.params.id}/edit`);
    }
    next(err);
  }
};

exports.productDelete = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (product) {
      await User.updateMany({ wishlist: product._id }, { $pull: { wishlist: product._id } });
      req.flash('success', `“${product.name}” deleted.`);
    } else {
      req.flash('error', 'Product not found.');
    }
    res.redirect('/admin/products');
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

exports.categories = async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ order: 1 }).lean();
    const counts = await Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]);
    const countMap = {};
    counts.forEach((c) => {
      countMap[String(c._id)] = c.count;
    });
    const editCategory = req.query.edit ? await Category.findById(req.query.edit).lean() : null;
    res.render('pages/admin/categories', {
      layout: 'layouts/admin',
      adminPage: 'categories',
      title: 'Categories — Admin',
      categories: categories.map((c) => ({ ...c, productCount: countMap[String(c._id)] || 0 })),
      countMap,
      editCategory,
    });
  } catch (err) {
    next(err);
  }
};

exports.categoryCreate = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    let slug = slugify(name);
    let i = 1;
    while (await Category.exists({ slug })) {
      i += 1;
      slug = `${slugify(name)}-${i}`;
    }
    await Category.create({
      name,
      slug,
      tagline: String(req.body.tagline || '').trim(),
      description: String(req.body.description || '').trim(),
      image: String(req.body.image || '').trim(),
      order: Number(req.body.order) || 0,
      isActive: req.body.isActive === 'on',
    });
    req.flash('success', `Category “${name}” created.`);
    res.redirect('/admin/categories');
  } catch (err) {
    if (err.name === 'ValidationError' || err.code === 11000) {
      req.flash('error', 'Please provide a valid, unique category name.');
      return res.redirect('/admin/categories');
    }
    next(err);
  }
};

exports.categoryUpdate = async (req, res, next) => {
  try {
    await Category.findByIdAndUpdate(req.params.id, {
      name: String(req.body.name || '').trim(),
      tagline: String(req.body.tagline || '').trim(),
      description: String(req.body.description || '').trim(),
      image: String(req.body.image || '').trim(),
      order: Number(req.body.order) || 0,
      isActive: req.body.isActive === 'on',
    });
    req.flash('success', 'Category updated.');
    res.redirect('/admin/categories');
  } catch (err) {
    next(err);
  }
};

exports.categoryDelete = async (req, res, next) => {
  try {
    const count = await Product.countDocuments({ category: req.params.id });
    if (count > 0) {
      req.flash('error', `This category still has ${count} product(s). Move or delete them first.`);
      return res.redirect('/admin/categories');
    }
    await Category.findByIdAndDelete(req.params.id);
    req.flash('success', 'Category deleted.');
    res.redirect('/admin/categories');
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

exports.orders = async (req, res, next) => {
  try {
    const { status = '', q = '' } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 10;
    const filter = {};
    if (status && ORDER_STATUSES.includes(status)) filter.status = status;
    if (q) {
      const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ orderNumber: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.email': rx }, { guestEmail: rx }];
    }
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name email').lean(),
      Order.countDocuments(filter),
    ]);
    const pages = Math.max(1, Math.ceil(total / limit));
    res.render('pages/admin/orders', {
      layout: 'layouts/admin',
      adminPage: 'orders',
      title: 'Orders — Admin',
      orders,
      total,
      page,
      pages,
      filters: { status, q },
    });
  } catch (err) {
    next(err);
  }
};

exports.orderDetail = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email').lean();
    if (!order) {
      req.flash('error', 'Order not found.');
      return res.redirect('/admin/orders');
    }
    res.render('pages/admin/order-detail', {
      layout: 'layouts/admin',
      adminPage: 'orders',
      title: `Order ${order.orderNumber} — Admin`,
      order,
    });
  } catch (err) {
    next(err);
  }
};

exports.orderStatus = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      req.flash('error', 'Order not found.');
      return res.redirect('/admin/orders');
    }
    const newStatus = req.body.status;
    if (!ORDER_STATUSES.includes(newStatus)) {
      req.flash('error', 'Invalid order status.');
      return res.redirect(`/admin/orders/${order._id}`);
    }
    if (order.status === newStatus) {
      req.flash('info', 'Status unchanged.');
      return res.redirect(`/admin/orders/${order._id}`);
    }
    if (order.status === 'cancelled') {
      req.flash('error', 'Cancelled orders cannot be reopened.');
      return res.redirect(`/admin/orders/${order._id}`);
    }

    const previous = order.status;

    if (newStatus === 'cancelled') {
      // Restock items
      for (const item of order.items) {
        const product = await Product.findById(item.product);
        if (!product) continue;
        const sizeEntry = product.sizes.find((s) => s.size === item.size);
        if (sizeEntry) sizeEntry.stock += item.qty;
        product.numSold = Math.max(0, (product.numSold || 0) - item.qty);
        await product.save();
      }
      order.cancelledAt = new Date();
      if (order.isPaid) order.payment.status = 'refunded';
    }

    if (newStatus === 'delivered') {
      order.deliveredAt = new Date();
      if (order.paymentMethod === 'cod' && !order.isPaid) {
        order.isPaid = true;
        order.paidAt = new Date();
        order.payment.status = 'paid';
        order.payment.paidAt = new Date();
        order.payment.razorpayPaymentId = order.payment.razorpayPaymentId || 'COD-COLLECTED';
      }
    }

    if (newStatus === 'shipped' && order.paymentMethod === 'razorpay' && !order.isPaid) {
      req.flash('error', 'This prepaid order has not been paid yet — cannot mark as shipped.');
      return res.redirect(`/admin/orders/${order._id}`);
    }

    order.status = newStatus;
    order.statusHistory.push({
      status: newStatus,
      note: String(req.body.note || '').trim().slice(0, 200) || `Status changed from ${previous} to ${newStatus}`,
    });
    await order.save();
    req.flash('success', `Order ${order.orderNumber} marked as ${newStatus}.`);
    res.redirect(`/admin/orders/${order._id}`);
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

exports.users = async (req, res, next) => {
  try {
    const { q = '' } = req.query;
    const filter = {};
    if (q) {
      const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    const orderCounts = await Order.aggregate([{ $group: { _id: '$user', count: { $sum: 1 }, spent: { $sum: '$total' } } }]);
    const statsMap = {};
    orderCounts.forEach((o) => {
      if (o._id) statsMap[String(o._id)] = o;
    });
    res.render('pages/admin/users', {
      layout: 'layouts/admin',
      adminPage: 'users',
      title: 'Customers — Admin',
      users: users.map((u) => ({
        ...u,
        ordersCount: statsMap[String(u._id)] ? statsMap[String(u._id)].count : 0,
        spent: statsMap[String(u._id)] ? statsMap[String(u._id)].spent : 0,
      })),
      q,
    });
  } catch (err) {
    next(err);
  }
};

exports.userToggleBlock = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/admin/users');
    }
    if (user.role === 'admin') {
      req.flash('error', 'Admin accounts cannot be blocked.');
      return res.redirect('/admin/users');
    }
    user.isBlocked = !user.isBlocked;
    await user.save();
    req.flash('success', `${user.name} has been ${user.isBlocked ? 'blocked' : 'unblocked'}.`);
    res.redirect('/admin/users');
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ */
/* Coupons                                                             */
/* ------------------------------------------------------------------ */

exports.coupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
    res.render('pages/admin/coupons', {
      layout: 'layouts/admin',
      adminPage: 'coupons',
      title: 'Coupons — Admin',
      coupons,
    });
  } catch (err) {
    next(err);
  }
};

exports.couponCreate = async (req, res, next) => {
  try {
    const code = String(req.body.code || '').trim().toUpperCase();
    const value = Number(req.body.value) || 0;
    if (!code || value <= 0) {
      req.flash('error', 'Coupon code and a value greater than zero are required.');
      return res.redirect('/admin/coupons');
    }
    if (req.body.type === 'percentage' && value > 90) {
      req.flash('error', 'Percentage discount cannot exceed 90%.');
      return res.redirect('/admin/coupons');
    }
    await Coupon.create({
      code,
      description: String(req.body.description || '').trim(),
      type: req.body.type === 'flat' ? 'flat' : 'percentage',
      value,
      minOrder: Number(req.body.minOrder) || 0,
      maxDiscount: Number(req.body.maxDiscount) || 0,
      expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : undefined,
      usageLimit: Number(req.body.usageLimit) || 0,
      isActive: req.body.isActive === 'on',
    });
    req.flash('success', `Coupon ${code} created.`);
    res.redirect('/admin/coupons');
  } catch (err) {
    if (err.code === 11000) {
      req.flash('error', 'A coupon with that code already exists.');
      return res.redirect('/admin/coupons');
    }
    next(err);
  }
};

exports.couponToggle = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (coupon) {
      coupon.isActive = !coupon.isActive;
      await coupon.save();
      req.flash('success', `Coupon ${coupon.code} ${coupon.isActive ? 'activated' : 'deactivated'}.`);
    }
    res.redirect('/admin/coupons');
  } catch (err) {
    next(err);
  }
};

exports.couponDelete = async (req, res, next) => {
  try {
    await Coupon.findByIdAndDelete(req.params.id);
    req.flash('success', 'Coupon deleted.');
    res.redirect('/admin/coupons');
  } catch (err) {
    next(err);
  }
};

/* ------------------------------------------------------------------ */
/* Subscribers                                                         */
/* ------------------------------------------------------------------ */

exports.subscribers = async (req, res, next) => {
  try {
    const subscribers = await Subscriber.find().sort({ createdAt: -1 }).lean();
    res.render('pages/admin/subscribers', {
      layout: 'layouts/admin',
      adminPage: 'subscribers',
      title: 'Newsletter — Admin',
      subscribers,
    });
  } catch (err) {
    next(err);
  }
};
