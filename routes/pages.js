const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/pageController');
const contentCtrl = require('../controllers/contentController');

router.get('/', ctrl.home);
router.get('/pages/:slug', contentCtrl.contentPage);
router.get('/shop', ctrl.shop);
router.get('/shop/:slug', ctrl.product);

router.get('/api/search', ctrl.searchApi);
router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  res.redirect('/shop' + (q ? `?q=${encodeURIComponent(q)}` : ''));
});

router.post(
  '/products/:id/reviews',
  requireAuth,
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Please choose a star rating.'),
    body('title').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('Review title is too long.'),
    body('comment')
      .trim()
      .isLength({ min: 10, max: 1200 })
      .withMessage('Your review should be between 10 and 1200 characters.'),
  ],
  validate,
  ctrl.addReview
);

module.exports = router;
