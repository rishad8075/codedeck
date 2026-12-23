const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const ctrl = require('../controllers/newsletterController');

router.post(
  '/newsletter',
  [body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail()],
  validate,
  ctrl.subscribe
);

module.exports = router;
