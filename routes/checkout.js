const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/checkoutController');

const placeValidators = [
  body('fullName').trim().isLength({ min: 2, max: 80 }).withMessage('Please enter your full name.'),
  body('phone')
    .trim()
    .matches(/^[6-9]\d{9}$/)
    .withMessage('Enter a valid 10-digit Indian mobile number.'),
  body('email').trim().isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('line1').trim().isLength({ min: 5, max: 160 }).withMessage('Please enter your street address.'),
  body('line2').optional({ values: 'falsy' }).trim().isLength({ max: 160 }).withMessage('Address line 2 is too long.'),
  body('city').trim().isLength({ min: 2, max: 60 }).withMessage('Please enter your city.'),
  body('state').trim().isLength({ min: 2, max: 60 }).withMessage('Please enter your state.'),
  body('pincode')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Enter a valid 6-digit PIN code.'),
  body('paymentMethod').isIn(['razorpay', 'cod']).withMessage('Please choose a payment method.'),
];

router.get('/checkout', ctrl.getCheckout);
router.post('/checkout/place', placeValidators, validate, ctrl.placeOrder);
router.post(
  '/checkout/verify',
  [
    body('orderNumber').trim().notEmpty().withMessage('Missing order reference.'),
  ],
  validate,
  ctrl.verifyPayment
);
router.get('/order/:orderNumber/success', ctrl.orderSuccess);
router.get('/orders/:orderNumber', ctrl.orderDetail);

module.exports = router;
