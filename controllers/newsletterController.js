const Subscriber = require('../models/Subscriber');

function wantsJSON(req) {
  return req.xhr || req.is('application/json') || (req.headers.accept || '').includes('application/json');
}

exports.subscribe = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    await Subscriber.updateOne(
      { email },
      { $set: { email, isActive: true, source: req.body.source || 'homepage' }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true }
    );
    const message = 'Welcome to the club — check your inbox for 10% off your first order.';
    if (wantsJSON(req)) return res.json({ ok: true, message });
    req.flash('success', message);
    res.redirect(req.get('referer') || '/');
  } catch (err) {
    next(err);
  }
};
