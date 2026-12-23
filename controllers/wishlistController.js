const Product = require('../models/Product');

function wantsJSON(req) {
  return req.xhr || req.is('application/json') || (req.headers.accept || '').includes('application/json');
}

exports.getWishlist = async (req, res, next) => {
  try {
    await req.user.populate({ path: 'wishlist', match: { isActive: true } });
    res.render('pages/wishlist', {
      title: 'Your Wishlist — RIFAYI',
      pageClass: 'page-wishlist',
      products: req.user.wishlist,
    });
  } catch (err) {
    next(err);
  }
};

exports.toggle = async (req, res, next) => {
  try {
    const productId = req.params.productId;
    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) {
      if (wantsJSON(req)) return res.status(404).json({ ok: false, message: 'Product not found.' });
      req.flash('error', 'Product not found.');
      return res.redirect(req.get('referer') || '/shop');
    }
    const idx = req.user.wishlist.findIndex((id) => String(id) === String(product._id));
    let added;
    if (idx > -1) {
      req.user.wishlist.splice(idx, 1);
      added = false;
    } else {
      req.user.wishlist.push(product._id);
      added = true;
    }
    await req.user.save();
    const message = added ? `${product.name} saved to your wishlist.` : `${product.name} removed from your wishlist.`;
    if (wantsJSON(req)) {
      return res.json({ ok: true, added, count: req.user.wishlist.length, message });
    }
    req.flash(added ? 'success' : 'info', message);
    res.redirect(req.get('referer') || '/wishlist');
  } catch (err) {
    if (err.name === 'CastError') {
      if (wantsJSON(req)) return res.status(404).json({ ok: false, message: 'Product not found.' });
      return res.redirect('/shop');
    }
    next(err);
  }
};
