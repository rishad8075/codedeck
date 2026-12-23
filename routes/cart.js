const router = require('express').Router();
const ctrl = require('../controllers/cartController');

router.get('/cart', ctrl.getCart);
router.post('/cart/add', ctrl.add);
router.post('/cart/update', ctrl.update);
router.post('/cart/remove', ctrl.remove);
router.post('/cart/coupon', ctrl.applyCoupon);
router.post('/cart/coupon/remove', ctrl.removeCoupon);

module.exports = router;
