const router = require('express').Router();
const { body } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/profileController');

router.use('/profile', requireAuth);

router.get('/profile', ctrl.getProfile);
router.post(
  '/profile',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Please enter your full name.'),
    body('phone').optional({ values: 'falsy' }).trim().matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit mobile number.'),
  ],
  validate,
  ctrl.updateProfile
);

router.post(
  '/profile/password',
  [
    body('currentPassword').notEmpty().withMessage('Please enter your current password.'),
    body('newPassword').isLength({ min: 6, max: 72 }).withMessage('New password must be at least 6 characters.'),
    body('confirmPassword').custom((value, { req }) => {
      if (value !== req.body.newPassword) throw new Error('New passwords do not match.');
      return true;
    }),
  ],
  validate,
  ctrl.updatePassword
);

const addressValidators = [
  body('fullName').trim().isLength({ min: 2, max: 80 }).withMessage('Please enter the recipient’s full name.'),
  body('phone').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit mobile number.'),
  body('line1').trim().isLength({ min: 5, max: 160 }).withMessage('Please enter the street address.'),
  body('line2').optional({ values: 'falsy' }).trim().isLength({ max: 160 }),
  body('city').trim().isLength({ min: 2, max: 60 }).withMessage('Please enter the city.'),
  body('state').trim().isLength({ min: 2, max: 60 }).withMessage('Please enter the state.'),
  body('pincode').trim().matches(/^\d{6}$/).withMessage('Enter a valid 6-digit PIN code.'),
];

router.post('/profile/addresses', addressValidators, validate, ctrl.addAddress);
router.post('/profile/addresses/:id/delete', ctrl.deleteAddress);
router.post('/profile/addresses/:id/default', ctrl.defaultAddress);

module.exports = router;
