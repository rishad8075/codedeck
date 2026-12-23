function notFound(req, res) {
  if (req.path.startsWith('/api') || req.xhr) {
    return res.status(404).json({ ok: false, message: 'Not found' });
  }
  res.status(404).render('pages/404', { title: 'Page not found' });
}

/** Where to send an admin back to when a record id in the URL is malformed. */
function adminFallback(req) {
  const p = req.path || '';
  if (p.includes('/orders')) return '/admin/orders';
  if (p.includes('/products')) return '/admin/products';
  if (p.includes('/categories')) return '/admin/categories';
  if (p.includes('/users')) return '/admin/users';
  if (p.includes('/coupons')) return '/admin/coupons';
  return '/admin';
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const wantsJson =
    req.xhr ||
    req.path.startsWith('/api') ||
    (req.headers.accept || '').includes('application/json') ||
    req.path.startsWith('/cart/') ||
    req.path.startsWith('/checkout/') ||
    req.path.startsWith('/wishlist/') ||
    req.path.startsWith('/newsletter');

  // A malformed ObjectId in a URL is a "not found", not a server error.
  if (err && err.name === 'CastError') {
    if (wantsJson) return res.status(404).json({ ok: false, message: 'Not found' });
    if (req.path.startsWith('/admin')) {
      if (typeof req.flash === 'function') req.flash('error', 'That record could not be found.');
      return res.redirect(adminFallback(req));
    }
    return res.status(404).render('pages/404', { title: 'Page not found' });
  }

  const status = (err && err.status) || 500;
  if (status >= 500) console.error('[error]', req.method, req.originalUrl, '-', err && err.message);

  if (wantsJson) {
    const message = status >= 500 && process.env.NODE_ENV === 'production' ? 'Something went wrong' : (err && err.message) || 'Something went wrong';
    return res.status(status).json({ ok: false, message });
  }
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    req.flash('error', 'Image is too large. Maximum size is 5MB.');
    return res.redirect(req.get('referer') || '/admin/products');
  }
  res.status(status).render('pages/500', {
    title: 'Something went wrong',
    message: process.env.NODE_ENV === 'production' ? 'Something went wrong on our side.' : err && err.message,
  });
}

module.exports = { notFound, errorHandler };
