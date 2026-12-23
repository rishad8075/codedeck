const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

exports.getLogin = (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('pages/auth/login', { title: 'Sign in — RIFAYI', pageClass: 'page-auth' });
};

exports.getRegister = (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('pages/auth/register', { title: 'Create account — RIFAYI', pageClass: 'page-auth' });
};

exports.register = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    const exists = await User.findOne({ email });
    if (exists) {
      req.flash('error', 'An account with this email already exists. Try signing in instead.');
      return res.redirect('/register');
    }

    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashed });

    req.session.userId = user._id;
    req.flash('success', `Welcome to RIFAYI, ${user.name.split(' ')[0]} — your wardrobe awaits.`);
    const redirectTo = req.session.returnTo || '/';
    delete req.session.returnTo;
    res.redirect(redirectTo);
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      req.flash('error', 'No account found with that email.');
      return res.redirect('/login');
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      req.flash('error', 'Incorrect password. Please try again.');
      return res.redirect('/login');
    }
    if (user.isBlocked) {
      req.flash('error', 'Your account has been suspended. Please contact support.');
      return res.redirect('/login');
    }

    const cart = req.session.cart;
    const returnTo = req.session.returnTo;
    req.session.regenerate((err) => {
      if (err) return next(err);
      if (cart) req.session.cart = cart;
      req.session.userId = user._id;
      req.flash('success', `Welcome back, ${user.name.split(' ')[0]}.`);
      res.redirect(returnTo || (user.role === 'admin' ? '/admin' : '/'));
    });
  } catch (err) {
    next(err);
  }
};

exports.logout = (req, res) => {
  if (!req.session) return res.redirect('/');
  req.session.destroy(() => {
    res.clearCookie('rifayi.sid');
    res.redirect('/');
  });
};

exports.getForgot = (req, res) => {
  res.render('pages/auth/forgot', { title: 'Forgot password — RIFAYI', pageClass: 'page-auth' });
};

exports.postForgot = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const user = await User.findOne({ email });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.resetToken = crypto.createHash('sha256').update(rawToken).digest('hex');
      user.resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      if (process.env.NODE_ENV !== 'production') {
        req.session.devResetLink = `/reset-password/${rawToken}`;
      }
      // In production you would email this link (e.g. via Nodemailer / Resend).
    }
    req.flash('info', 'If an account exists for that email, a password reset link has been sent.');
    res.redirect('/login');
  } catch (err) {
    next(err);
  }
};

async function findUserByResetToken(token) {
  const hashed = crypto.createHash('sha256').update(String(token)).digest('hex');
  return User.findOne({
    resetToken: hashed,
    resetTokenExpiry: { $gt: new Date() },
  }).select('+resetToken +resetTokenExpiry');
}

exports.getReset = async (req, res, next) => {
  try {
    const user = await findUserByResetToken(req.params.token);
    if (!user) {
      req.flash('error', 'That password reset link is invalid or has expired.');
      return res.redirect('/forgot-password');
    }
    res.render('pages/auth/reset-password', {
      title: 'Choose a new password — RIFAYI',
      pageClass: 'page-auth',
      token: req.params.token,
      email: user.email,
    });
  } catch (err) {
    next(err);
  }
};

exports.postReset = async (req, res, next) => {
  try {
    const user = await findUserByResetToken(req.params.token);
    if (!user) {
      req.flash('error', 'That password reset link is invalid or has expired.');
      return res.redirect('/forgot-password');
    }
    user.password = await bcrypt.hash(String(req.body.password || ''), 12);
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();
    req.flash('success', 'Password updated. You can now sign in with your new password.');
    res.redirect('/login');
  } catch (err) {
    next(err);
  }
};
