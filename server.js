require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const flash = require('connect-flash');
const methodOverride = require('method-override');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const expressLayouts = require('express-ejs-layouts');

const connectDB = require('./config/db');
const locals = require('./middleware/locals');
const { attachUser } = require('./middleware/auth');
const { csrf, verifyCsrf } = require('./middleware/csrf');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/rifayi';
const IS_PROD = process.env.NODE_ENV === 'production';

/* ---------- View engine ---------- */
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layouts/main');
app.set('layout extractScripts', false);
app.set('layout extractStyles', false);
app.disable('x-powered-by');

/* ---------- Security & parsing ---------- */
app.use(
  helmet({
    contentSecurityPolicy: false, // CDN scripts/styles (Bootstrap, GSAP, Swiper, Razorpay) are used
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(express.static(path.join(__dirname, 'public'), { maxAge: IS_PROD ? '7d' : 0 }));

app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(methodOverride('_method'));

if (!IS_PROD) app.use(morgan('dev'));

/* ---------- Sessions ---------- */
app.use(
  session({
    name: 'rifayi.sid',
    secret: process.env.SESSION_SECRET || 'rifayi-dev-secret-change-me',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: MONGO_URI,
      collectionName: 'sessions',
      ttl: 14 * 24 * 60 * 60,
      autoRemove: 'native',
    }),
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: IS_PROD,
      maxAge: 14 * 24 * 60 * 60 * 1000,
    },
  })
);
app.use(flash());

/* ---------- CSRF ---------- */
app.use(csrf);
app.use(verifyCsrf);

/* ---------- Auth / locals ---------- */
app.use(attachUser);
app.use(locals);

/* ---------- Rate limiting for auth forms ---------- */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many attempts. Please wait a few minutes and try again.',
});
app.use(['/login', '/register', '/forgot-password', '/reset-password'], (req, res, next) => {
  if (req.method === 'POST') return authLimiter(req, res, next);
  next();
});

/* ---------- Routes ---------- */
app.use('/', require('./routes/pages'));
app.use('/', require('./routes/auth'));
app.use('/', require('./routes/cart'));
app.use('/', require('./routes/checkout'));
app.use('/', require('./routes/profile'));
app.use('/', require('./routes/wishlist'));
app.use('/', require('./routes/newsletter'));
app.use('/admin', require('./routes/admin'));

/* ---------- Errors ---------- */
app.use(notFound);
app.use(errorHandler);

/* ---------- Start ---------- */
async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`\n  RIFAYI is running → http://localhost:${PORT}`);
    console.log(`  Admin panel       → http://localhost:${PORT}/admin\n`);
  });
}

if (require.main === module) {
  start();
}

module.exports = app;
