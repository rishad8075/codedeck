const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { guestOnly } = require('../middleware/auth');
const ctrl = require('../controllers/authController');

router.get('/login', guestOnly, ctrl.getLogin);
router.post(
  '/login',
  guestOnly,
  [
    body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail(),
    body('password').notEmpty().withMessage('Please enter your password.'),
  ],
  validate,
  ctrl.login
);

router.get('/register', guestOnly, ctrl.getRegister);
router.post(
  '/register',
  guestOnly,
  [
    body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Please enter your full name (2–60 characters).'),
    body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail(),
    body('password')
      .isLength({ min: 6, max: 72 })
      .withMessage('Password must be at least 6 characters.'),
    body('confirmPassword').custom((value, { req }) => {
      if (value !== req.body.password) throw new Error('Passwords do not match.');
      return true;
    }),
  ],
  validate,
  ctrl.register
);

router.post('/logout', ctrl.logout);

router.get('/forgot-password', guestOnly, ctrl.getForgot);
router.post(
  '/forgot-password',
  guestOnly,
  [body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail()],
  validate,
  ctrl.postForgot
);
router.get('/reset-password/:token', guestOnly, ctrl.getReset);
router.post(
  '/reset-password/:token',
  guestOnly,
  [
    body('password').isLength({ min: 6, max: 72 }).withMessage('Password must be at least 6 characters.'),
    body('confirmPassword').custom((value, { req }) => {
      if (value !== req.body.password) throw new Error('Passwords do not match.');
      return true;
    }),
  ],
  validate,
  ctrl.postReset
);

module.exports = router;
