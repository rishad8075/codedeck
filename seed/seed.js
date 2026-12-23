/**
 * RIFAYI seed script
 * Usage: npm run seed
 * Wipes products/categories/users/orders/coupons/reviews/subscribers and re-creates demo data.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const connectDB = require('../config/db');
const Category = require('../models/Category');
const Product = require('../models/Product');
const User = require('../models/User');
const Review = require('../models/Review');
const Coupon = require('../models/Coupon');
const Subscriber = require('../models/Subscriber');
const Order = require('../models/Order');

const IMG = (name) => `/img/products/${name}.jpg`;

const apparelSizes = (stocks = [10, 14, 18, 12, 6]) =>
  ['S', 'M', 'L', 'XL', 'XXL'].map((size, i) => ({ size, stock: stocks[i] }));

const trouserSizes = (stocks = [10, 12, 14, 12, 8]) =>
  ['30', '32', '34', '36', '38'].map((size, i) => ({ size, stock: stocks[i] }));

const oneSize = (stock = 25) => [{ size: 'One Size', stock }];

const C = {
  white: { name: 'White', hex: '#f4f1ea' },
  ivory: { name: 'Ivory', hex: '#efe9db' },
  black: { name: 'Black', hex: '#161616' },
  charcoal: { name: 'Charcoal', hex: '#3a3a3a' },
  navy: { name: 'Navy', hex: '#1f2a44' },
  sky: { name: 'Sky Blue', hex: '#9db9d4' },
  olive: { name: 'Olive', hex: '#5a6247' },
  sand: { name: 'Sand', hex: '#c9b79c' },
  camel: { name: 'Camel', hex: '#b0824f' },
  rust: { name: 'Rust', hex: '#a4522d' },
  brown: { name: 'Brown', hex: '#6b4a32' },
  grey: { name: 'Heather Grey', hex: '#9a9a9a' },
  cream: { name: 'Cream', hex: '#efe6d2' },
  forest: { name: 'Forest', hex: '#2f4a3c' },
  burgundy: { name: 'Burgundy', hex: '#5e1f2a' },
  indigo: { name: 'Indigo', hex: '#2c3e5c' },
};

const CATEGORIES = [
  {
    name: 'Shirts',
    slug: 'shirts',
    tagline: 'Sharp. Effortless.',
    description: 'Oxfords, linens and resort collars cut for clean lines and easy layering.',
    image: IMG('formal-shirt'),
    order: 1,
  },
  {
    name: 'T-Shirts',
    slug: 't-shirts',
    tagline: 'Everyday essentials.',
    description: 'Heavyweight cottons and relaxed silhouettes that hold their shape, wash after wash.',
    image: IMG('white-tee-torso'),
    order: 2,
  },
  {
    name: 'Outerwear',
    slug: 'outerwear',
    tagline: 'Made for the elements.',
    description: 'Overcoats, bombers and leathers designed to be the backbone of your cold-weather wardrobe.',
    image: IMG('overcoat-brown'),
    order: 3,
  },
  {
    name: 'Trousers',
    slug: 'trousers',
    tagline: 'A better foundation.',
    description: 'Tailored wool, pleated wide-legs and selvedge denim with a refined, modern leg.',
    image: IMG('chinos-model'),
    order: 4,
  },
  {
    name: 'Knitwear',
    slug: 'knitwear',
    tagline: 'Quiet luxury, layered.',
    description: 'Merino, cashmere blends and ribbed knits that feel as good as they look.',
    image: IMG('waffle-portrait'),
    order: 5,
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    tagline: 'The finishing details.',
    description: 'Leather, timepieces and winter essentials to complete every look.',
    image: IMG('watch'),
    order: 6,
  },
];

const PRODUCTS = [
  /* ------------------------------- SHIRTS ------------------------------- */
  {
    name: 'Oxford Button-Down Shirt',
    category: 'shirts',
    price: 2499,
    oldPrice: 3299,
    shortDescription: 'A wardrobe cornerstone in long-staple oxford cotton with a neat button-down collar.',
    description:
      'Cut from 100% long-staple oxford cotton, this button-down shirt is garment-washed for softness from the first wear. A clean tailored fit, mother-of-pearl buttons and a split back yoke make it equally at home under a blazer or on its own with dark denim.',
    images: [IMG('white-shirt-hanger'), IMG('formal-shirt')],
    sizes: apparelSizes([12, 16, 18, 10, 6]),
    colors: [C.white, C.sky, C.navy],
    fabric: '100% Long-Staple Oxford Cotton',
    fit: 'Tailored fit',
    care: 'Machine wash cold, tumble dry low. Warm iron if needed.',
    tags: ['shirt', 'oxford', 'formal', 'classic', 'office'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 86,
  },
  {
    name: 'Linen Camp Collar Shirt',
    category: 'shirts',
    price: 2899,
    oldPrice: 3599,
    shortDescription: 'Breathable European flax linen with an easy camp collar for warm days.',
    description:
      'Woven from 100% European flax linen and pre-washed for a lived-in drape, this camp collar shirt is built for heat and holidays. Wear it buttoned, open over a tee, or as a light layer on balmy evenings.',
    images: [IMG('white-shirt-street'), IMG('rack-white-shirts')],
    sizes: apparelSizes([8, 14, 16, 8, 4]),
    colors: [C.ivory, C.sand, C.olive],
    fabric: '100% European Flax Linen',
    fit: 'Relaxed fit',
    care: 'Machine wash cold, line dry in shade.',
    tags: ['shirt', 'linen', 'summer', 'resort', 'camp collar'],
    isFeatured: true,
    isNewArrival: true,
    numSold: 64,
  },
  {
    name: 'Striped Poplin Shirt',
    category: 'shirts',
    price: 2699,
    oldPrice: 0,
    shortDescription: 'Crisp cotton poplin with a fine woven stripe and a structured spread collar.',
    description:
      'A crisp poplin shirt with a subtle woven stripe, cut close through the body and finished with a spread collar and single-button cuffs. Understated enough for the office, polished enough for dinner.',
    images: [IMG('blue-shirt-model'), IMG('folded-shirts')],
    sizes: apparelSizes([10, 12, 12, 8, 4]),
    colors: [C.sky, C.charcoal],
    fabric: '100% Cotton Poplin',
    fit: 'Slim fit',
    care: 'Machine wash cold, hang dry, cool iron.',
    tags: ['shirt', 'striped', 'office', 'formal'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 41,
  },
  {
    name: 'Cuban Collar Resort Shirt',
    category: 'shirts',
    price: 2999,
    oldPrice: 3999,
    shortDescription: 'An open-neck resort shirt in a soft viscose-linen blend with a relaxed drape.',
    description:
      'Designed for long lunches and late sunsets, the Cuban collar shirt comes in a fluid viscose-linen blend with a boxy, breezy cut. Wear it with linen trousers and loafers and let the fabric do the talking.',
    images: [IMG('rack-green-shirts'), IMG('blue-shirt-model')],
    sizes: apparelSizes([6, 10, 14, 8, 4]),
    colors: [C.forest, C.rust, C.ivory],
    fabric: '55% Viscose, 45% Linen',
    fit: 'Relaxed fit',
    care: 'Hand wash or gentle cycle, line dry.',
    tags: ['shirt', 'resort', 'summer', 'cuban collar'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 52,
  },
  {
    name: 'Brushed Flannel Overshirt',
    category: 'shirts',
    price: 4299,
    oldPrice: 5499,
    shortDescription: 'A mid-weight brushed flannel overshirt that layers perfectly over tees and knits.',
    description:
      'Brushed on both sides for a soft, suede-like hand, this overshirt sits between a shirt and a jacket. Two chest pockets, a boxy cut and corozo buttons make it a dependable third piece all autumn and winter.',
    images: [IMG('denim-shirt-hanger'), IMG('rack-white-shirts')],
    sizes: apparelSizes([8, 10, 12, 8, 4]),
    colors: [C.rust, C.charcoal, C.olive],
    fabric: '80% Cotton, 20% Recycled Wool Flannel',
    fit: 'Relaxed overshirt fit',
    care: 'Machine wash cold, dry flat.',
    tags: ['overshirt', 'flannel', 'layer', 'winter'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 37,
  },

  /* ------------------------------ T-SHIRTS ------------------------------ */
  {
    name: 'Heavyweight Cotton Tee',
    category: 't-shirts',
    price: 1299,
    oldPrice: 1699,
    shortDescription: 'Our signature 240 GSM tee — structured, opaque and made to outlast trends.',
    description:
      'The tee we built the brand on. Knitted from 240 GSM combed cotton with a ribbed collar that resists stretching, a slightly boxy body and a clean, dropped shoulder. It holds its shape through hundreds of washes.',
    images: [IMG('white-tee-torso'), IMG('tees-folded')],
    sizes: apparelSizes([20, 24, 22, 14, 8]),
    colors: [C.white, C.black, C.sand, C.olive],
    fabric: '100% Combed Cotton, 240 GSM',
    fit: 'Regular fit',
    care: 'Machine wash cold inside out, tumble dry low.',
    tags: ['t-shirt', 'tee', 'essential', 'heavyweight', 'bestseller'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 142,
  },
  {
    name: 'Relaxed Crew Neck Tee',
    category: 't-shirts',
    price: 1499,
    oldPrice: 0,
    shortDescription: 'A relaxed, dropped-shoulder tee in garment-dyed cotton for a soft, faded finish.',
    description:
      'Garment-dyed in small batches for a rich, lived-in colour, this relaxed crew neck has a wider body, dropped shoulders and a ribbed neckline. The cotton is pre-shrunk so the fit you buy is the fit you keep.',
    images: [IMG('black-tee-model'), IMG('black-tee-hanger')],
    sizes: apparelSizes([14, 18, 20, 12, 6]),
    colors: [C.black, C.cream, C.navy],
    fabric: '100% Garment-Dyed Cotton, 220 GSM',
    fit: 'Relaxed fit',
    care: 'Machine wash cold with like colours.',
    tags: ['t-shirt', 'tee', 'relaxed', 'garment dyed'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 78,
  },
  {
    name: 'Pima Cotton Polo',
    category: 't-shirts',
    price: 1899,
    oldPrice: 2499,
    shortDescription: 'A refined polo in long-staple pima cotton with a ribbed collar and two-button placket.',
    description:
      'Knit from long-staple pima cotton with a subtle liquid sheen, this polo has a ribbed collar that sits flat and a two-button placket. It reads sharp with chinos and relaxed with shorts.',
    images: [IMG('white-tee-ginger'), IMG('sweatshirt-model')],
    sizes: apparelSizes([10, 14, 16, 10, 6]),
    colors: [C.navy, C.white, C.burgundy],
    fabric: '100% Pima Cotton Piqué',
    fit: 'Regular fit',
    care: 'Machine wash cold, dry flat.',
    tags: ['polo', 'pima', 'smart casual'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 66,
  },
  {
    name: 'Waffle Knit Henley',
    category: 't-shirts',
    price: 1999,
    oldPrice: 0,
    shortDescription: 'A textured waffle-knit henley with a three-button placket — a layering staple.',
    description:
      'Soft waffle-knit cotton gives this henley texture and warmth without weight. The three-button placket and ribbed cuffs nod to heritage workwear, while the modern cut keeps it clean under a jacket.',
    images: [IMG('waffle-portrait'), IMG('sweatshirt-model')],
    sizes: apparelSizes([8, 12, 14, 8, 4]),
    colors: [C.charcoal, C.cream, C.rust],
    fabric: '100% Waffle-Knit Cotton',
    fit: 'Slim fit',
    care: 'Machine wash cold, tumble dry low.',
    tags: ['henley', 'waffle', 'layer', 'winter'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 48,
  },
  {
    name: 'Oversized Graphic Tee',
    category: 't-shirts',
    price: 1599,
    oldPrice: 0,
    shortDescription: 'Boxy, heavy cotton tee with a hand-drawn RIFAYI emblem screen-printed at the chest.',
    description:
      'A statement piece cut oversized from 240 GSM cotton, with a puff-print emblem drawn in our studio. Dropped shoulders, wide sleeves and a raw-feel finish that gets better with every wash.',
    images: [IMG('graphic-tee-model'), IMG('black-tee-logo')],
    sizes: apparelSizes([10, 14, 12, 10, 6]),
    colors: [C.black, C.grey],
    fabric: '100% Cotton, 240 GSM',
    fit: 'Oversized fit',
    care: 'Wash inside out, do not iron the print.',
    tags: ['t-shirt', 'graphic', 'oversized', 'street'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 59,
  },
  {
    name: 'Long-Sleeve Essential Tee',
    category: 't-shirts',
    price: 1699,
    oldPrice: 0,
    shortDescription: 'A streamlined long-sleeve tee in soft, breathable cotton with ribbed cuffs.',
    description:
      'The long-sleeve brother to our heavyweight tee, knitted from breathable 200 GSM cotton with ribbed cuffs and a clean crew neck. Layer it under an overshirt or wear it solo with tailored trousers.',
    images: [IMG('long-sleeve-white'), IMG('white-tee-torso')],
    sizes: apparelSizes([10, 14, 14, 8, 4]),
    colors: [C.white, C.black, C.sand],
    fabric: '100% Combed Cotton, 200 GSM',
    fit: 'Regular fit',
    care: 'Machine wash cold, tumble dry low.',
    tags: ['long sleeve', 'tee', 'essential', 'layer'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 44,
  },

  /* ------------------------------ OUTERWEAR ----------------------------- */
  {
    name: 'Wool Blend Overcoat',
    category: 'outerwear',
    price: 8999,
    oldPrice: 11999,
    shortDescription: 'A single-breasted overcoat in a warm wool blend with a clean, elongating line.',
    description:
      'Tailored from a dense wool blend with a hint of stretch, this overcoat falls just below the knee with notch lapels, a three-button front and two welt pockets. Wear it over tailoring or a hoodie — it elevates everything.',
    images: [IMG('overcoat-brown'), IMG('overcoat-brown-detail')],
    sizes: apparelSizes([6, 8, 10, 6, 3]),
    colors: [C.camel, C.charcoal, C.navy],
    fabric: '70% Wool, 30% Polyester Blend',
    fit: 'Regular fit, below-knee length',
    care: 'Dry clean only.',
    tags: ['coat', 'overcoat', 'wool', 'winter', 'premium'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 31,
  },
  {
    name: 'Suede Bomber Jacket',
    category: 'outerwear',
    price: 9499,
    oldPrice: 12499,
    shortDescription: 'Buttery goat suede bomber with ribbed trims and a timeless café-racer silhouette.',
    description:
      'Cut from supple goat suede with a soft satin lining, this bomber takes its cues from vintage flight jackets. Ribbed collar, cuffs and hem, antique-brass zips and a clean, slightly cropped fit that sits right at the hip.',
    images: [IMG('bomber-rust'), IMG('lookbook-jacket')],
    sizes: apparelSizes([5, 8, 9, 6, 2]),
    colors: [C.camel, C.olive, C.black],
    fabric: '100% Goat Suede, Satin Lining',
    fit: 'Regular fit',
    care: 'Professional leather clean only.',
    tags: ['jacket', 'bomber', 'suede', 'premium', 'winter'],
    isFeatured: true,
    isNewArrival: true,
    numSold: 22,
  },
  {
    name: 'Classic Denim Trucker Jacket',
    category: 'outerwear',
    price: 4999,
    oldPrice: 6499,
    shortDescription: 'A rigid selvedge-denim trucker jacket that fades beautifully with wear.',
    description:
      'Based on the original trucker jacket, cut from rigid cotton denim with a standard collar, buttoned chest pockets and adjustable waist tabs. It starts stiff and breaks in to your shape — the way denim should.',
    images: [IMG('denim-jacket-hanger'), IMG('denim-street-model')],
    sizes: apparelSizes([8, 10, 12, 8, 4]),
    colors: [C.indigo, C.black],
    fabric: '100% Cotton Denim, 12.5 oz',
    fit: 'Regular fit',
    care: 'Wash sparingly, cold, inside out.',
    tags: ['jacket', 'denim', 'trucker', 'everyday'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 57,
  },
  {
    name: 'Quilted Puffer Jacket',
    category: 'outerwear',
    price: 6999,
    oldPrice: 8999,
    shortDescription: 'A lightweight, water-repellent puffer with recycled fill and a packable design.',
    description:
      'Warm without the bulk: recycled synthetic fill, a water-repellent ripstop shell and clean horizontal quilting. It packs into its own pocket, so it travels as easily as it layers.',
    images: [IMG('puffer-red'), IMG('hoodie-back')],
    sizes: apparelSizes([8, 10, 10, 8, 4]),
    colors: [C.black, C.olive, C.rust],
    fabric: 'Recycled Ripstop Shell, Recycled Fill',
    fit: 'Regular fit',
    care: 'Machine wash cold, tumble dry low.',
    tags: ['puffer', 'jacket', 'winter', 'lightweight'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 34,
  },
  {
    name: 'Biker Leather Jacket',
    category: 'outerwear',
    price: 10999,
    oldPrice: 13999,
    shortDescription: 'Full-grain leather biker jacket with asymmetric zip and quilted shoulders.',
    description:
      'Made from full-grain cowhide that softens with age, this biker jacket features an asymmetric front zip, zip cuffs, and quilted shoulder panels. A forever piece that only looks better worn in.',
    images: [IMG('leather-jacket-model'), IMG('leather-jacket-sunglasses')],
    sizes: apparelSizes([4, 7, 8, 5, 2]),
    colors: [C.black, C.brown],
    fabric: '100% Full-Grain Cowhide Leather',
    fit: 'Slim fit',
    care: 'Professional leather clean only.',
    tags: ['leather', 'jacket', 'biker', 'premium'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 19,
  },
  {
    name: 'Tan Trench Coat',
    category: 'outerwear',
    price: 7499,
    oldPrice: 9499,
    shortDescription: 'A modern take on the trench in cotton gabardine with a double-breasted front.',
    description:
      'Cut from water-resistant cotton gabardine, this trench keeps the essentials — double-breasted front, storm flap, belted waist — and streamlines the rest for a cleaner, contemporary line.',
    images: [IMG('trench-tan-street'), IMG('trench-tan-field')],
    sizes: apparelSizes([5, 8, 9, 6, 3]),
    colors: [C.sand, C.camel],
    fabric: '100% Cotton Gabardine',
    fit: 'Regular fit, mid-length',
    care: 'Dry clean recommended.',
    tags: ['trench', 'coat', 'outerwear', 'classic'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 26,
  },

  /* ------------------------------- TROUSERS ----------------------------- */
  {
    name: 'Tailored Wool Trousers',
    category: 'trousers',
    price: 3499,
    oldPrice: 4499,
    shortDescription: 'Smart wool-blend trousers with a pressed crease and a clean, tapered leg.',
    description:
      'Half-lined to the knee for comfort, these tailored trousers are cut from a crease-resistant wool blend with a mid-rise waist, slant pockets and a gentle taper. Pair them with the matching blazer or a simple knit.',
    images: [IMG('suit-model'), IMG('flatlay-outfit')],
    sizes: trouserSizes([8, 10, 12, 10, 6]),
    colors: [C.charcoal, C.navy, C.camel],
    fabric: '65% Wool, 33% Polyester, 2% Elastane',
    fit: 'Tapered fit, mid-rise',
    care: 'Dry clean recommended.',
    tags: ['trousers', 'wool', 'tailored', 'formal', 'office'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 45,
  },
  {
    name: 'Slim Fit Chinos',
    category: 'trousers',
    price: 2299,
    oldPrice: 0,
    shortDescription: 'Stretch-cotton chinos with a slim leg — the hardest-working trousers you own.',
    description:
      'Garment-dyed for deep, even colour and woven with a touch of stretch, these chinos sit comfortably all day. A slim (not skinny) leg and clean finish take them from desk to dinner without a second thought.',
    images: [IMG('chinos-model'), IMG('flatlay-outfit')],
    sizes: trouserSizes([14, 18, 20, 14, 8]),
    colors: [C.sand, C.navy, C.olive, C.black],
    fabric: '97% Cotton, 3% Elastane Twill',
    fit: 'Slim fit, mid-rise',
    care: 'Machine wash cold, tumble dry low.',
    tags: ['chinos', 'trousers', 'everyday', 'bestseller'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 92,
  },
  {
    name: 'Pleated Wide-Leg Trousers',
    category: 'trousers',
    price: 2999,
    oldPrice: 3799,
    shortDescription: 'Relaxed, double-pleated trousers with a wide leg and a fluid break.',
    description:
      'Inspired by classic tailoring but cut for now: double front pleats, a high waist with extended waistband and a wide, fluid leg. Drapey enough to move with you, structured enough to hold the line.',
    images: [IMG('flatlay-outfit'), IMG('suit-city')],
    sizes: trouserSizes([8, 10, 12, 8, 4]),
    colors: [C.charcoal, C.cream, C.olive],
    fabric: '60% Lyocell, 40% Cotton',
    fit: 'Wide-leg fit, high-rise',
    care: 'Dry clean or gentle cold wash.',
    tags: ['trousers', 'pleated', 'wide leg', 'relaxed'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 29,
  },
  {
    name: 'Selvedge Denim Jeans',
    category: 'trousers',
    price: 3999,
    oldPrice: 4999,
    shortDescription: 'Japanese selvedge denim in a true straight leg with a raw indigo finish.',
    description:
      'Woven on vintage shuttle looms, this 13.5 oz Japanese selvedge denim is rigid and rich in indigo. A true straight leg with a mid-rise and button fly, it will fade to a map of your years in them.',
    images: [IMG('jeans-folded'), IMG('jeans-stack')],
    sizes: trouserSizes([8, 12, 12, 10, 6]),
    colors: [C.indigo, C.black],
    fabric: '100% Japanese Selvedge Cotton, 13.5 oz',
    fit: 'Straight fit, mid-rise',
    care: 'Wash cold, inside out, occasionally.',
    tags: ['jeans', 'denim', 'selvedge', 'straight'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 71,
  },
  {
    name: 'Relaxed Linen Trousers',
    category: 'trousers',
    price: 2599,
    oldPrice: 0,
    shortDescription: 'Easy drawstring trousers in slubby linen-cotton for effortless warm-weather dressing.',
    description:
      'A relaxed, tapered trouser in a textured linen-cotton blend with a woven drawstring waist and side pockets. Light, breathable and made for barefoot evenings and long weekends.',
    images: [IMG('chinos-model'), IMG('lookbook-hat')],
    sizes: trouserSizes([8, 10, 12, 8, 4]),
    colors: [C.sand, C.white, C.olive],
    fabric: '55% Linen, 45% Cotton',
    fit: 'Relaxed fit',
    care: 'Machine wash cold, line dry.',
    tags: ['trousers', 'linen', 'relaxed', 'summer'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 33,
  },

  /* ------------------------------- KNITWEAR ----------------------------- */
  {
    name: 'Merino Wool Crewneck',
    category: 'knitwear',
    price: 3999,
    oldPrice: 4999,
    shortDescription: 'Fine-gauge extra-fine merino crewneck that layers without bulk.',
    description:
      'Spun from extra-fine merino wool, this crewneck is soft enough to wear against skin and fine enough to layer under a jacket. Ribbed collar, cuffs and hem hold their shape season after season.',
    images: [IMG('waffle-portrait'), IMG('rack-sweaters')],
    sizes: apparelSizes([8, 12, 14, 8, 4]),
    colors: [C.charcoal, C.cream, C.forest],
    fabric: '100% Extra-Fine Merino Wool',
    fit: 'Regular fit',
    care: 'Hand wash cold, dry flat.',
    tags: ['sweater', 'merino', 'knitwear', 'layer'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 54,
  },
  {
    name: 'Cable Knit Cardigan',
    category: 'knitwear',
    price: 4499,
    oldPrice: 0,
    shortDescription: 'A chunky cable-knit cardigan with horn buttons and ribbed shawl collar.',
    description:
      'Heirloom texture, modern cut. This cable-knit cardigan is spun from a lambswool blend with a ribbed shawl collar, horn-effect buttons and patch pockets. Layer it over a tee or under an overcoat.',
    images: [IMG('rack-sweaters'), IMG('rack-dark')],
    sizes: apparelSizes([6, 8, 10, 6, 3]),
    colors: [C.cream, C.brown, C.grey],
    fabric: '70% Lambswool, 30% Acrylic',
    fit: 'Relaxed fit',
    care: 'Hand wash cold, dry flat.',
    tags: ['cardigan', 'cable knit', 'knitwear', 'winter'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 27,
  },
  {
    name: 'Half-Zip Ribbed Sweater',
    category: 'knitwear',
    price: 3799,
    oldPrice: 4599,
    shortDescription: 'A ribbed half-zip sweater in cotton-wool blend with a mock neck.',
    description:
      'The half-zip is the most versatile knit you can own — zip it up for a polished mock neck or open it over a collared shirt. Ribbed throughout in a breathable cotton-wool blend with a metal zip.',
    images: [IMG('sweatshirt-model'), IMG('rack-sweaters')],
    sizes: apparelSizes([8, 10, 12, 8, 4]),
    colors: [C.navy, C.olive, C.charcoal],
    fabric: '60% Cotton, 40% Wool',
    fit: 'Regular fit',
    care: 'Hand wash cold, dry flat.',
    tags: ['sweater', 'half zip', 'knitwear', 'smart casual'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 36,
  },
  {
    name: 'Cashmere Blend Rollneck',
    category: 'knitwear',
    price: 5999,
    oldPrice: 7499,
    shortDescription: 'A plush cashmere-blend rollneck with a generous, comfortable collar.',
    description:
      'Our most luxurious knit: a cashmere-wool blend with a soft hand and a full rollneck that sits comfortably without tightness. The relaxed body tucks neatly into tailoring or wears loose with denim.',
    images: [IMG('rollneck-beanie'), IMG('rack-dark')],
    sizes: apparelSizes([5, 7, 8, 5, 2]),
    colors: [C.charcoal, C.camel, C.black],
    fabric: '30% Cashmere, 70% Merino Wool',
    fit: 'Relaxed fit',
    care: 'Hand wash cold or dry clean, dry flat.',
    tags: ['rollneck', 'turtleneck', 'cashmere', 'premium', 'winter'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 38,
  },

  /* ------------------------------ ACCESSORIES --------------------------- */
  {
    name: 'Full-Grain Leather Belt',
    category: 'accessories',
    price: 1499,
    oldPrice: 0,
    shortDescription: 'A 35 mm full-grain leather belt with a solid brass buckle, made to age well.',
    description:
      'Cut from a single piece of vegetable-tanned full-grain leather and finished with a solid brass buckle. It will darken and soften into a patina that’s uniquely yours.',
    images: [IMG('belt'), IMG('flatlay-outfit')],
    sizes: oneSize(40),
    colors: [C.brown, C.black],
    fabric: 'Vegetable-Tanned Full-Grain Leather, Brass',
    fit: '35 mm width',
    care: 'Wipe with a damp cloth, condition twice a year.',
    tags: ['belt', 'leather', 'accessory'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 63,
  },
  {
    name: 'Minimalist Chronograph Watch',
    category: 'accessories',
    price: 5499,
    oldPrice: 6999,
    shortDescription: 'A clean 40 mm chronograph with sapphire-coated glass and a quick-release leather strap.',
    description:
      'Understated and precise: a 40 mm brushed steel case, a clean chronograph dial with no clutter and a quick-release Italian leather strap. Water resistant to 5 ATM and powered by a reliable Japanese quartz movement.',
    images: [IMG('watch'), IMG('blazer-portrait')],
    sizes: oneSize(18),
    colors: [{ name: 'Silver / Black', hex: '#4a4a4a' }, { name: 'Gold / Brown', hex: '#b0824f' }],
    fabric: '316L Stainless Steel, Sapphire-Coated Glass',
    fit: '40 mm case, 20 mm strap',
    care: 'Wipe with a soft cloth. Avoid water beyond 5 ATM.',
    tags: ['watch', 'chronograph', 'accessory', 'gift', 'premium'],
    isFeatured: true,
    isNewArrival: false,
    numSold: 47,
  },
  {
    name: 'Everyday Leather-Trim Backpack',
    category: 'accessories',
    price: 4999,
    oldPrice: 6499,
    shortDescription: 'A water-resistant commuter backpack with a padded 16" laptop sleeve and leather trims.',
    description:
      'Built for the daily commute: a structured, water-resistant body, dedicated padded sleeve for up to a 16-inch laptop, hidden back pocket for valuables and vegetable-tanned leather trims that age gracefully.',
    images: [IMG('backpack'), IMG('lookbook-hat')],
    sizes: oneSize(22),
    colors: [C.navy, C.black],
    fabric: 'Waxed Canvas, Full-Grain Leather Trims',
    fit: '20 L capacity, fits 16" laptop',
    care: 'Spot clean with a damp cloth.',
    tags: ['backpack', 'bag', 'accessory', 'commute'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 39,
  },
  {
    name: 'Wool Baseball Cap',
    category: 'accessories',
    price: 1299,
    oldPrice: 0,
    shortDescription: 'A six-panel wool-blend cap with a curved brim and brass adjuster.',
    description:
      'Six structured panels, a curved peak and an antique brass adjuster at the back. Made from a warm wool blend that works through winter and looks just as good in summer.',
    images: [IMG('cap-grey'), IMG('cap-model')],
    sizes: oneSize(45),
    colors: [C.charcoal, C.cream, C.olive],
    fabric: '60% Wool, 40% Polyester',
    fit: 'One size, adjustable',
    care: 'Spot clean only.',
    tags: ['cap', 'hat', 'accessory', 'wool'],
    isFeatured: false,
    isNewArrival: false,
    numSold: 58,
  },
  {
    name: 'Low-Top Court Sneakers',
    category: 'accessories',
    price: 4499,
    oldPrice: 5999,
    shortDescription: 'Clean, minimal court sneakers in full-grain leather with a cushioned insole.',
    description:
      'A stripped-back court silhouette in soft full-grain leather, finished with tonal stitching, a durable rubber cupsole and a memory-foam insole. Dressed up or down, they go with everything.',
    images: [IMG('sneakers-white'), IMG('sneaker-white')],
    sizes: [{ size: 'UK 6', stock: 6 }, { size: 'UK 7', stock: 8 }, { size: 'UK 8', stock: 10 }, { size: 'UK 9', stock: 8 }, { size: 'UK 10', stock: 5 }],
    colors: [C.white, C.sand],
    fabric: 'Full-Grain Leather Upper, Rubber Sole',
    fit: 'True to size',
    care: 'Wipe clean with a damp cloth.',
    tags: ['sneakers', 'shoes', 'footwear', 'leather'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 49,
  },
  {
    name: 'Ribbed Merino Beanie',
    category: 'accessories',
    price: 999,
    oldPrice: 0,
    shortDescription: 'A snug ribbed beanie in soft merino wool with a folded cuff.',
    description:
      'Knitted from a soft merino-blend yarn with plenty of stretch and a deep folded cuff for extra warmth over the ears. The kind of beanie you reach for every cold morning.',
    images: [IMG('rollneck-beanie'), IMG('cap-grey')],
    sizes: oneSize(60),
    colors: [C.rust, C.charcoal, C.cream],
    fabric: '50% Merino Wool, 50% Acrylic',
    fit: 'One size, folded cuff',
    care: 'Hand wash cold, dry flat.',
    tags: ['beanie', 'hat', 'winter', 'accessory'],
    isFeatured: false,
    isNewArrival: true,
    numSold: 72,
  },
];

const USERS = [
  {
    name: 'RIFAYI Admin',
    email: 'admin@rifayi.com',
    password: 'Admin@123',
    phone: '9876500001',
    role: 'admin',
  },
  {
    name: 'Demo Customer',
    email: 'demo@rifayi.com',
    password: 'demo1234',
    phone: '9876500002',
    role: 'user',
    addresses: [
      {
        label: 'Home',
        fullName: 'Demo Customer',
        phone: '9876500002',
        line1: '12B, Palm Grove Apartments',
        line2: 'Linking Road, Bandra West',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Aarav Mehta',
    email: 'aarav@example.com',
    password: 'demo1234',
    phone: '9820011223',
    role: 'user',
  },
  {
    name: 'Rohan Kapoor',
    email: 'rohan@example.com',
    password: 'demo1234',
    phone: '9930044556',
    role: 'user',
  },
  {
    name: 'Kabir Singh',
    email: 'kabir@example.com',
    password: 'demo1234',
    phone: '9811122334',
    role: 'user',
  },
];

const REVIEWS = [
  { product: 'Heavyweight Cotton Tee', user: 'Aarav Mehta', rating: 5, title: 'Feels premium', comment: 'Finally a tee that isn’t see-through. The fabric is thick, the collar hasn’t stretched after a dozen washes, and the fit is spot on. Already ordered two more in black.' },
  { product: 'Heavyweight Cotton Tee', user: 'Rohan Kapoor', rating: 5, title: 'Daily driver', comment: 'I live in these. Great weight, true to size and the colours stay rich. RIFAYI has become my go-to for basics.' },
  { product: 'Oxford Button-Down Shirt', user: 'Kabir Singh', rating: 5, title: 'Tailoring without the tailor', comment: 'Wore it to a client meeting and got two compliments. The oxford cotton is soft but holds a crisp collar all day.' },
  { product: 'Oxford Button-Down Shirt', user: 'Demo Customer', rating: 4, title: 'Very good, slightly slim', comment: 'Beautiful shirt and great buttons. I went true to size and it’s neat — if you’re between sizes, size up for a more relaxed look.' },
  { product: 'Wool Blend Overcoat', user: 'Aarav Mehta', rating: 5, title: 'Looks far more expensive', comment: 'The weight and drape are excellent. It falls below the knee and layers over a hoodie without pulling. Worth every rupee.' },
  { product: 'Suede Bomber Jacket', user: 'Rohan Kapoor', rating: 5, title: 'The suede is unreal', comment: 'Buttery soft and the rust colour is even better in person. It’s a statement jacket that still works with jeans and a plain tee.' },
  { product: 'Slim Fit Chinos', user: 'Kabir Singh', rating: 4, title: 'My new work uniform', comment: 'Comfortable stretch, doesn’t bag at the knees, and the khaki goes with everything. Would love more colours.' },
  { product: 'Slim Fit Chinos', user: 'Demo Customer', rating: 5, title: 'Great fit', comment: 'Slim but not tight, and the fabric has a nice weight. Delivered in three days.' },
  { product: 'Merino Wool Crewneck', user: 'Aarav Mehta', rating: 5, title: 'No itch at all', comment: 'Often merino makes me itchy but this is genuinely soft against the skin. Perfect under a blazer.' },
  { product: 'Cashmere Blend Rollneck', user: 'Kabir Singh', rating: 5, title: 'Winter essential', comment: 'So warm and soft. The rollneck is comfortable and doesn’t feel tight. Looks very premium with the wool overcoat.' },
  { product: 'Selvedge Denim Jeans', user: 'Rohan Kapoor', rating: 5, title: 'Proper selvedge', comment: 'Stiff at first, as it should be. Two months in and the fades are already starting. Classic straight leg is timeless.' },
  { product: 'Linen Camp Collar Shirt', user: 'Demo Customer', rating: 5, title: 'Holiday-ready', comment: 'Took it to Goa and it was perfect. Breezy, dries fast and the ivory colour looks expensive.' },
  { product: 'Suede Bomber Jacket', user: 'Kabir Singh', rating: 4, title: 'Sized up, love it', comment: 'Runs slightly trim through the chest. I went up one size and it’s perfect. Quality is fantastic for the price.' },
  { product: 'Minimalist Chronograph Watch', user: 'Aarav Mehta', rating: 5, title: 'Gift-worthy packaging', comment: 'Bought as a gift for my brother and the presentation was excellent. The watch itself looks clean and wears light on the wrist.' },
  { product: 'Low-Top Court Sneakers', user: 'Rohan Kapoor', rating: 4, title: 'Clean and comfy', comment: 'Goes with chinos and jeans. Took a day to break in but now feels great. Leather is easy to wipe clean.' },
  { product: 'Cable Knit Cardigan', user: 'Demo Customer', rating: 5, title: 'Layering dream', comment: 'Chunky, warm, and the shawl collar sits nicely. I get asked where it’s from every time I wear it.' },
];

const COUPONS = [
  { code: 'WELCOME10', description: '10% off your first order (max ₹500)', type: 'percentage', value: 10, minOrder: 1499, maxDiscount: 500, usageLimit: 0, isActive: true },
  { code: 'RIFAYI500', description: '₹500 off orders above ₹3,999', type: 'flat', value: 500, minOrder: 3999, maxDiscount: 0, usageLimit: 200, isActive: true },
  { code: 'FESTIVE20', description: '20% off orders above ₹4,999 (max ₹1,500)', type: 'percentage', value: 20, minOrder: 4999, maxDiscount: 1500, usageLimit: 100, expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), isActive: true },
];

const SUBSCRIBERS = [
  'style@example.com',
  'arjun.nair@example.com',
  'meera@example.com',
  'dev.patel@example.com',
  'ishaan@example.com',
];

async function seed() {
  await connectDB();

  console.log('Clearing existing data…');
  await Promise.all([
    Category.deleteMany({}),
    Product.deleteMany({}),
    User.deleteMany({}),
    Review.deleteMany({}),
    Coupon.deleteMany({}),
    Subscriber.deleteMany({}),
    Order.deleteMany({}),
    mongoose.connection.collection('sessions').deleteMany({}).catch(() => {}),
  ]);

  /* Categories */
  const categories = await Category.insertMany(CATEGORIES);
  const catBySlug = {};
  categories.forEach((c) => {
    catBySlug[c.slug] = c;
  });
  console.log(`✔ ${categories.length} categories`);

  /* Products */
  const now = Date.now();
  const productDocs = PRODUCTS.map((p, i) => {
    const { category, ...rest } = p;
    // Stagger createdAt so "newest first" ordering is stable and meaningful
    const createdAt = new Date(now - i * 36 * 60 * 60 * 1000);
    return {
      ...rest,
      slug: require('../utils/slugify').slugify(p.name),
      category: catBySlug[category]._id,
      brand: 'RIFAYI',
      ratingsAvg: 0,
      ratingsCount: 0,
      createdAt,
      updatedAt: createdAt,
    };
  });
  const products = await Product.insertMany(productDocs);
  const productByName = {};
  products.forEach((p) => {
    productByName[p.name] = p;
  });
  console.log(`✔ ${products.length} products`);

  /* Users */
  const usersToInsert = [];
  for (const u of USERS) {
    const { password, ...rest } = u;
    usersToInsert.push({
      ...rest,
      password: await bcrypt.hash(password, 10),
      wishlist: [],
    });
  }
  const users = await User.insertMany(usersToInsert);
  const userByName = {};
  users.forEach((u) => {
    userByName[u.name] = u;
  });
  console.log(`✔ ${users.length} users`);
  console.log('   Admin login  : admin@rifayi.com / Admin@123');
  console.log('   Demo login   : demo@rifayi.com / demo1234');

  /* Reviews */
  const reviewDocs = REVIEWS.map((r, i) => ({
    product: productByName[r.product]._id,
    user: userByName[r.user]._id,
    name: userByName[r.user].name,
    rating: r.rating,
    title: r.title,
    comment: r.comment,
    isApproved: true,
    createdAt: new Date(now - (i + 1) * 20 * 60 * 60 * 1000),
  }));
  await Review.insertMany(reviewDocs);
  // Recalculate ratings for every product
  for (const p of products) {
    await Review.recalcProduct(p._id);
  }
  console.log(`✔ ${reviewDocs.length} reviews`);

  /* Demo user wishlist */
  const demoUser = userByName['Demo Customer'];
  demoUser.wishlist = [productByName['Wool Blend Overcoat']._id, productByName['Suede Bomber Jacket']._id, productByName['Minimalist Chronograph Watch']._id];
  await demoUser.save();

  /* Coupons */
  await Coupon.insertMany(COUPONS.map((c) => ({ ...c, usedCount: 0 })));
  console.log(`✔ ${COUPONS.length} coupons (WELCOME10, RIFAYI500, FESTIVE20)`);

  /* Subscribers */
  await Subscriber.insertMany(SUBSCRIBERS.map((email) => ({ email, source: 'seed' })));
  console.log(`✔ ${SUBSCRIBERS.length} newsletter subscribers`);

  /* Sample orders for the demo user & dashboard */
  const addr = {
    fullName: 'Demo Customer',
    phone: '9876500002',
    email: 'demo@rifayi.com',
    line1: '12B, Palm Grove Apartments',
    line2: 'Linking Road, Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400050',
    country: 'India',
  };
  const makeItem = (name, size, color, qty = 1) => {
    const p = productByName[name];
    return {
      product: p._id,
      name: p.name,
      slug: p.slug,
      image: p.images[0],
      size,
      color,
      price: p.price,
      qty,
    };
  };
  const buildOrder = ({ daysAgo, items, status, history, isPaid, method = 'razorpay' }) => {
    const itemsPrice = items.reduce((s, i) => s + i.price * i.qty, 0);
    const shipping = itemsPrice >= 2999 ? 0 : 99;
    const created = new Date(now - daysAgo * 24 * 60 * 60 * 1000);
    return {
      orderNumber: Order.generateOrderNumber(),
      user: demoUser._id,
      items,
      shippingAddress: addr,
      paymentMethod: method,
      payment: {
        status: method === 'cod' ? (status === 'delivered' ? 'paid' : 'cod') : isPaid ? 'paid' : 'pending',
        razorpayPaymentId: isPaid ? `pay_demo_${Math.random().toString(36).slice(2, 12)}` : '',
        paidAt: isPaid ? created : undefined,
      },
      itemsPrice,
      discount: 0,
      shipping,
      total: itemsPrice + shipping,
      status,
      statusHistory: history.map((h, idx) => ({
        status: h.status,
        note: h.note || '',
        at: new Date(created.getTime() + idx * 12 * 60 * 60 * 1000),
      })),
      isPaid,
      paidAt: isPaid ? created : undefined,
      deliveredAt: status === 'delivered' ? new Date(created.getTime() + 3 * 24 * 60 * 60 * 1000) : undefined,
      createdAt: created,
      updatedAt: created,
    };
  };

  const sampleOrders = [
    buildOrder({
      daysAgo: 5,
      status: 'delivered',
      isPaid: true,
      items: [makeItem('Heavyweight Cotton Tee', 'L', 'White', 2), makeItem('Slim Fit Chinos', '32', 'Sand', 1)],
      history: [{ status: 'pending' }, { status: 'confirmed', note: 'Payment verified via Razorpay' }, { status: 'shipped' }, { status: 'delivered' }],
    }),
    buildOrder({
      daysAgo: 3,
      status: 'shipped',
      isPaid: true,
      items: [makeItem('Oxford Button-Down Shirt', 'M', 'White', 1), makeItem('Full-Grain Leather Belt', 'One Size', 'Brown', 1)],
      history: [{ status: 'pending' }, { status: 'confirmed' }, { status: 'processing' }, { status: 'shipped', note: 'Handed to courier' }],
    }),
    buildOrder({
      daysAgo: 1,
      status: 'delivered',
      method: 'cod',
      isPaid: true,
      items: [makeItem('Merino Wool Crewneck', 'M', 'Charcoal', 1)],
      history: [{ status: 'pending' }, { status: 'confirmed' }, { status: 'shipped' }, { status: 'delivered' }],
    }),
  ];
  await Order.insertMany(sampleOrders);
  console.log(`✔ ${sampleOrders.length} sample orders`);

  console.log('\n🎉 Seed complete. Start the app with: npm start\n');
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
