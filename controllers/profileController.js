const bcrypt = require('bcryptjs');
const Order = require('../models/Order');
const User = require('../models/User');

exports.getProfile = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    res.render('pages/profile', {
      title: 'My Account — RIFAYI',
      pageClass: 'page-account',
      orders,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    req.user.name = String(req.body.name || '').trim().slice(0, 80) || req.user.name;
    req.user.phone = String(req.body.phone || '').trim().slice(0, 15);
    await req.user.save();
    req.flash('success', 'Profile updated.');
    res.redirect('/profile');
  } catch (err) {
    next(err);
  }
};

exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    const ok = await bcrypt.compare(String(currentPassword || ''), user.password);
    if (!ok) {
      req.flash('error', 'Your current password is incorrect.');
      return res.redirect('/profile#security');
    }
    user.password = await bcrypt.hash(String(newPassword), 12);
    await user.save();
    req.flash('success', 'Password changed successfully.');
    res.redirect('/profile#security');
  } catch (err) {
    next(err);
  }
};

exports.addAddress = async (req, res, next) => {
  try {
    if (req.user.addresses.length >= 6) {
      req.flash('error', 'You can save up to 6 addresses.');
      return res.redirect('/profile#addresses');
    }
    const makeDefault = req.body.isDefault === 'on' || req.user.addresses.length === 0;
    if (makeDefault) req.user.addresses.forEach((a) => (a.isDefault = false));
    req.user.addresses.push({
      label: (req.body.label || 'Home').trim().slice(0, 20),
      fullName: req.body.fullName,
      phone: req.body.phone,
      line1: req.body.line1,
      line2: req.body.line2 || '',
      city: req.body.city,
      state: req.body.state,
      pincode: req.body.pincode,
      isDefault: makeDefault,
    });
    await req.user.save();
    req.flash('success', 'Address saved.');
    res.redirect('/profile#addresses');
  } catch (err) {
    next(err);
  }
};

exports.deleteAddress = async (req, res, next) => {
  try {
    const addr = req.user.addresses.id(req.params.id);
    if (addr) {
      const wasDefault = addr.isDefault;
      addr.deleteOne();
      if (wasDefault && req.user.addresses.length) req.user.addresses[0].isDefault = true;
      await req.user.save();
      req.flash('info', 'Address removed.');
    }
    res.redirect('/profile#addresses');
  } catch (err) {
    next(err);
  }
};

exports.defaultAddress = async (req, res, next) => {
  try {
    req.user.addresses.forEach((a) => (a.isDefault = String(a._id) === String(req.params.id)));
    await req.user.save();
    req.flash('success', 'Default address updated.');
    res.redirect('/profile#addresses');
  } catch (err) {
    next(err);
  }
};
