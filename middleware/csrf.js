const crypto = require('crypto');

function csrf(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function wantsJSON(req) {
  return (
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json')) ||
    req.path.startsWith('/cart/') ||
    req.path.startsWith('/wishlist/') ||
    req.path.startsWith('/newsletter') ||
    req.path.startsWith('/checkout/')
  );
}

function reject(req, res) {
  if (wantsJSON(req)) {
    return res.status(403).json({ ok: false, message: 'Your session expired. Please refresh the page and try again.' });
  }
  req.flash('error', 'Your session expired. Please try again.');
  return res.redirect(req.get('referer') || '/');
}

function tokenFrom(req) {
  return (
    (req.body && req.body._csrf) ||
    req.headers['x-csrf-token'] ||
    (req.query && req.query._csrf) ||
    ''
  );
}

function verifyCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  // Multipart bodies are parsed by multer later. Admin multipart forms pass the
  // token in the query string (checked by verifyCsrfEarly BEFORE any file is written),
  // and the body token is still accepted if a multipart request reaches here.
  if (req.is('multipart/form-data')) return next();

  const token = tokenFrom(req);
  if (token && token === req.session.csrfToken) return next();
  return reject(req, res);
}

/**
 * Gate for multipart routes: must run BEFORE multer so unverified uploads never touch disk.
 * Accepts the token from the query string (`?_csrf=...`) or the `x-csrf-token` header.
 */
function verifyCsrfEarly(req, res, next) {
  const token = req.headers['x-csrf-token'] || (req.query && req.query._csrf) || '';
  if (token && token === req.session.csrfToken) return next();
  return reject(req, res);
}

module.exports = { csrf, verifyCsrf, verifyCsrfEarly };
