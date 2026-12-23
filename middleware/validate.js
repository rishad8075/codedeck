const { validationResult } = require('express-validator');

/**
 * Validates a request with express-validator.
 * On failure: JSON routes get 422 JSON, page routes flash the first error and redirect back.
 */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array();
  const first = errors[0].msg;

  const wantsJSON =
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json')) ||
    req.path.startsWith('/checkout/') ||
    req.path.startsWith('/cart/') ||
    req.path.startsWith('/newsletter') ||
    req.path.startsWith('/wishlist/');

  if (wantsJSON) {
    return res.status(422).json({ ok: false, message: first, errors });
  }

  req.flash('error', first);
  if (req.session) {
    const old = { ...req.body };
    delete old.password;
    delete old.confirmPassword;
    delete old._csrf;
    req.session.oldInput = old;
  }
  return res.redirect(req.get('referer') || '/');
}

module.exports = { validate };
