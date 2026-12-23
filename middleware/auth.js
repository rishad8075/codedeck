const User = require('../models/User');

async function attachUser(req, res, next) {
  res.locals.currentUser = null;
  req.user = null;
  try {
    if (req.session && req.session.userId) {
      const user = await User.findById(req.session.userId);
      if (user && !user.isBlocked) {
        req.user = user;
        res.locals.currentUser = user;
      } else {
        req.session.userId = null;
      }
    }
  } catch (e) {
    // ignore malformed session ids
    req.session.userId = null;
  }
  next();
}

function requireAuth(req, res, next) {
  if (req.user) return next();
  if (req.session) req.session.returnTo = req.originalUrl;
  req.flash('error', 'Please sign in to continue.');
  return res.redirect('/login');
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  if (!req.user) {
    if (req.session) req.session.returnTo = req.originalUrl;
    req.flash('error', 'Please sign in as an administrator.');
    return res.redirect('/login');
  }
  return res.status(403).render('pages/403', { title: 'Access denied', layout: 'layouts/main' });
}

function guestOnly(req, res, next) {
  if (req.user) return res.redirect('/');
  next();
}

module.exports = { attachUser, requireAuth, requireAdmin, guestOnly };
