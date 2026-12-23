const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/wishlistController');

router.get('/wishlist', requireAuth, ctrl.getWishlist);
router.post('/wishlist/toggle/:productId', requireAuth, ctrl.toggle);

module.exports = router;
