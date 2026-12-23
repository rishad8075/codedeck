const Product = require('../models/Product');
const Category = require('../models/Category');
const Review = require('../models/Review');

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL', '30', '32', '34', '36', '38', '40', 'One Size'];
const sortSizes = (arr) =>
  [...arr].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return String(a).localeCompare(String(b));
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

exports.home = async (req, res, next) => {
  try {
    const [categories, catCounts, featured, newArrivals, bestSellers, reviews] = await Promise.all([
      Category.find({ isActive: true }).sort({ order: 1 }).lean(),
      Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
      Product.find({ isActive: true, isFeatured: true })
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
        .limit(8),
      Product.find({ isActive: true, isNewArrival: true })
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
        .limit(6),
      Product.find({ isActive: true })
        .populate('category', 'name slug')
        .sort({ numSold: -1, ratingsAvg: -1 })
        .limit(8),
      Review.find({ isApproved: true, rating: { $gte: 4 } })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('product', 'name slug')
        .lean(),
    ]);

    const countMap = {};
    catCounts.forEach((c) => {
      countMap[String(c._id)] = c.count;
    });
    const categoriesWithCount = categories.map((c) => ({
      ...c,
      productCount: countMap[String(c._id)] || 0,
    }));

    res.render('pages/home', {
      title: 'RIFAYI — Modern Menswear, Tailored for Every Day',
      metaDescription:
        'RIFAYI crafts considered menswear — tailored shirts, outerwear, knitwear and essentials designed to be worn for years, not seasons.',
      pageClass: 'page-home',
      categories: categoriesWithCount,
      featured,
      newArrivals,
      bestSellers,
      reviews,
    });
  } catch (err) {
    next(err);
  }
};

exports.shop = async (req, res, next) => {
  try {
    const { category, size, color, min, max, sort = 'new', q = '', tag } = req.query;
    const limit = 9;
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);

    const categories = await Category.find({ isActive: true }).sort({ order: 1 }).lean();
    const filter = { isActive: true };
    let activeCategory = null;

    if (category && category !== 'all') {
      activeCategory = categories.find((c) => c.slug === category) || null;
      if (activeCategory) filter.category = activeCategory._id;
    }
    if (size) filter.sizes = { $elemMatch: { size: String(size), stock: { $gt: 0 } } };
    if (color) filter.colors = { $elemMatch: { name: String(color) } };
    if (q && String(q).trim()) {
      const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
      filter.$or = [{ name: rx }, { tags: rx }, { shortDescription: rx }, { fabric: rx }];
    }
    if (tag === 'new') filter.isNewArrival = true;
    if (tag === 'sale') filter.$expr = { $gt: ['$oldPrice', '$price'] };

    const priceFilter = {};
    const minN = Number(min);
    const maxN = Number(max);
    if (min !== undefined && min !== '' && !Number.isNaN(minN) && minN > 0) priceFilter.$gte = minN;
    if (max !== undefined && max !== '' && !Number.isNaN(maxN) && maxN > 0) priceFilter.$lte = maxN;
    if (Object.keys(priceFilter).length) filter.price = priceFilter;

    const sortMap = {
      new: { createdAt: -1 },
      'price-asc': { price: 1 },
      'price-desc': { price: -1 },
      popular: { numSold: -1, ratingsAvg: -1 },
      rating: { ratingsAvg: -1 },
    };
    const sortKey = Object.prototype.hasOwnProperty.call(sortMap, sort) ? sort : 'new';

    const [products, total, rawSizes, colorList, priceAgg] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name slug')
        .sort(sortMap[sortKey])
        .skip((pageNum - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
      Product.distinct('sizes.size', { isActive: true }),
      Product.aggregate([
        { $match: { isActive: true } },
        { $unwind: '$colors' },
        { $group: { _id: '$colors.name', hex: { $first: '$colors.hex' } } },
        { $sort: { _id: 1 } },
      ]),
      Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } },
      ]),
    ]);

    const priceMax = Math.ceil(((priceAgg[0] && priceAgg[0].max) || 12000) / 500) * 500;
    const priceMin = 0;
    const pages = Math.max(1, Math.ceil(total / limit));

    const baseQs = { ...req.query };
    delete baseQs.ajax;
    const urlFor = (overrides = {}) => {
      const merged = { ...baseQs, ...overrides };
      const params = new URLSearchParams();
      Object.entries(merged).forEach(([k, v]) => {
        if (v === undefined || v === null || v === '' || v === 'all') return;
        if (k === 'sort' && v === 'new') return;
        if (k === 'page' && String(v) === '1') return;
        params.set(k, v);
      });
      const s = params.toString();
      return '/shop' + (s ? `?${s}` : '');
    };

    const activeFilters = [];
    if (activeCategory) activeFilters.push({ label: activeCategory.name, removeUrl: urlFor({ category: undefined, page: undefined }) });
    if (size) activeFilters.push({ label: `Size: ${size}`, removeUrl: urlFor({ size: undefined, page: undefined }) });
    if (color) activeFilters.push({ label: `Colour: ${color}`, removeUrl: urlFor({ color: undefined, page: undefined }) });
    if (q) activeFilters.push({ label: `“${q}”`, removeUrl: urlFor({ q: undefined, page: undefined }) });
    if (filter.price) {
      const label =
        priceFilter.$gte && priceFilter.$lte
          ? `₹${priceFilter.$gte.toLocaleString('en-IN')} – ₹${priceFilter.$lte.toLocaleString('en-IN')}`
          : priceFilter.$lte
          ? `Under ₹${priceFilter.$lte.toLocaleString('en-IN')}`
          : `Above ₹${priceFilter.$gte.toLocaleString('en-IN')}`;
      activeFilters.push({ label, removeUrl: urlFor({ min: undefined, max: undefined, page: undefined }) });
    }
    if (tag === 'new') activeFilters.push({ label: 'New Arrivals', removeUrl: urlFor({ tag: undefined, page: undefined }) });
    if (tag === 'sale') activeFilters.push({ label: 'On Sale', removeUrl: urlFor({ tag: undefined, page: undefined }) });

    const heading = activeCategory ? activeCategory.name : tag === 'new' ? 'New Arrivals' : tag === 'sale' ? 'On Sale' : q ? `Search: “${q}”` : 'The Collection';
    const subheading = activeCategory
      ? activeCategory.description || activeCategory.tagline || 'Considered pieces for the modern wardrobe.'
      : 'Tailored essentials, elevated outerwear and everyday staples — made to last beyond the season.';

    const data = {
      title: `${heading} — RIFAYI`,
      metaDescription: subheading,
      pageClass: 'page-shop',
      heading,
      subheading,
      activeCategory,
      categories,
      products,
      total,
      pageNum,
      pages,
      limit,
      sizes: sortSizes(rawSizes),
      colors: colorList,
      priceMax,
      priceMin,
      filters: {
        category: category || 'all',
        size: size || '',
        color: color || '',
        min: min || '',
        max: max || '',
        sort: sortKey,
        q: q || '',
        tag: tag || '',
      },
      sortOptions: [
        { value: 'new', label: 'Newest first' },
        { value: 'popular', label: 'Most popular' },
        { value: 'price-asc', label: 'Price: low to high' },
        { value: 'price-desc', label: 'Price: high to low' },
        { value: 'rating', label: 'Top rated' },
      ],
      urlFor,
      activeFilters,
    };

    if (req.query.ajax === '1' || req.xhr) {
      return res.render('partials/shop-results', { ...data, layout: false });
    }
    res.render('pages/shop', data);
  } catch (err) {
    next(err);
  }
};

exports.product = async (req, res, next) => {
  try {
    const product = await Product.findOne({ slug: req.params.slug, isActive: true }).populate('category', 'name slug');
    if (!product) {
      res.status(404);
      return res.render('pages/404', { title: 'Product not found', layout: 'layouts/main' });
    }

    const [reviews, related] = await Promise.all([
      Review.find({ product: product._id, isApproved: true }).sort({ createdAt: -1 }).lean(),
      Product.find({ category: product.category._id, isActive: true, _id: { $ne: product._id } })
        .populate('category', 'name slug')
        .sort({ numSold: -1 })
        .limit(4),
    ]);

    const hasReviewed = req.user ? reviews.some((r) => String(r.user) === String(req.user._id)) : false;
    const totalStock = product.sizes.reduce((s, x) => s + x.stock, 0);
    const inWishlist = req.user ? req.user.wishlist.some((id) => String(id) === String(product._id)) : false;

    res.render('pages/product', {
      title: `${product.name} — RIFAYI`,
      metaDescription: product.shortDescription || product.description.slice(0, 155),
      pageClass: 'page-product',
      product,
      reviews,
      related,
      hasReviewed,
      totalStock,
      inWishlist,
    });
  } catch (err) {
    next(err);
  }
};

/** JSON product suggestions for the live search overlay. */
exports.searchApi = async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ ok: true, results: [] });
    const rx = new RegExp(escapeRegex(q), 'i');
    const products = await Product.find({ isActive: true, $or: [{ name: rx }, { tags: rx }, { shortDescription: rx }] })
      .select('name slug price oldPrice images category')
      .populate('category', 'name')
      .sort({ numSold: -1 })
      .limit(6)
      .lean({ virtuals: true });
    res.json({
      ok: true,
      results: products.map((p) => ({
        name: p.name,
        slug: p.slug,
        price: p.price,
        oldPrice: p.oldPrice,
        image: (p.images && p.images[0]) || '',
        category: p.category ? p.category.name : 'RIFAYI',
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.addReview = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product || !product.isActive) {
      req.flash('error', 'Product not found.');
      return res.redirect('/shop');
    }
    const rating = Math.min(5, Math.max(1, parseInt(req.body.rating, 10) || 0));
    if (!rating) {
      req.flash('error', 'Please choose a star rating.');
      return res.redirect(`/shop/${product.slug}#reviews`);
    }
    await Review.findOneAndUpdate(
      { product: product._id, user: req.user._id },
      {
        $set: {
          name: req.user.name,
          rating,
          title: (req.body.title || '').slice(0, 120),
          comment: req.body.comment,
          isApproved: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    );
    await Review.recalcProduct(product._id);
    req.flash('success', 'Thank you — your review has been published.');
    res.redirect(`/shop/${product.slug}#reviews`);
  } catch (err) {
    next(err);
  }
};
