const router = require('express').Router();
const { body } = require('express-validator');
const { requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const { verifyCsrfEarly } = require('../middleware/csrf');
const admin = require('../controllers/adminController');

router.use(requireAdmin);

/* Dashboard */
router.get('/', admin.dashboard);

/* Products */
router.get('/products', admin.products);
router.get('/products/new', admin.productNew);
router.get('/products/:id/edit', admin.productEdit);

const productValidators = [
  body('name').trim().isLength({ min: 2, max: 140 }).withMessage('Product name is required (2–140 characters).'),
  body('description').trim().isLength({ min: 20 }).withMessage('Description should be at least 20 characters.'),
  body('category').notEmpty().withMessage('Please choose a category.').isMongoId().withMessage('Please choose a valid category.'),
  body('price').isFloat({ min: 1 }).withMessage('Price must be greater than zero.'),
  body('oldPrice').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Compare-at price is invalid.'),
];

router.post(
  '/products',
  verifyCsrfEarly,
  upload.array('images', 6),
  productValidators,
  validate,
  admin.productCreate
);
router.post(
  '/products/:id',
  verifyCsrfEarly,
  upload.array('images', 6),
  productValidators,
  validate,
  admin.productUpdate
);
router.post('/products/:id/delete', admin.productDelete);

/* Categories */
router.get('/categories', admin.categories);
router.post(
  '/categories',
  [body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Category name is required.')],
  validate,
  admin.categoryCreate
);
router.post(
  '/categories/:id',
  [body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Category name is required.')],
  validate,
  admin.categoryUpdate
);
router.post('/categories/:id/delete', admin.categoryDelete);

/* Orders */
router.get('/orders', admin.orders);
router.get('/orders/:id', admin.orderDetail);
router.post('/orders/:id/status', admin.orderStatus);

/* Users */
router.get('/users', admin.users);
router.post('/users/:id/block', admin.userToggleBlock);

/* Coupons */
router.get('/coupons', admin.coupons);
router.post(
  '/coupons',
  [
    body('code').trim().isLength({ min: 3, max: 24 }).withMessage('Coupon code must be 3–24 characters.'),
    body('value').isFloat({ min: 1 }).withMessage('Coupon value must be greater than zero.'),
  ],
  validate,
  admin.couponCreate
);
router.post('/coupons/:id/toggle', admin.couponToggle);
router.post('/coupons/:id/delete', admin.couponDelete);

/* Newsletter */
router.get('/subscribers', admin.subscribers);

module.exports = router;
