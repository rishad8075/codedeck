const mongoose = require('mongoose');
const { slugify } = require('../utils/slugify');

const sizeSchema = new mongoose.Schema(
  {
    size: { type: String, required: true },
    stock: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const colorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    hex: { type: String, default: '#1a1a1a' },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    shortDescription: { type: String, default: '', maxlength: 220 },
    description: { type: String, required: true },
    brand: { type: String, default: 'RIFAYI' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    oldPrice: { type: Number, default: 0, min: 0 },
    images: { type: [String], default: [] },
    sizes: { type: [sizeSchema], default: [] },
    colors: { type: [colorSchema], default: [] },
    fabric: { type: String, default: '' },
    fit: { type: String, default: '' },
    care: { type: String, default: '' },
    tags: { type: [String], default: [], index: true },
    isFeatured: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    ratingsAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingsCount: { type: Number, default: 0 },
    numSold: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.index({ name: 'text', tags: 'text', shortDescription: 'text', description: 'text' });

productSchema.virtual('discountPercent').get(function () {
  if (!this.oldPrice || this.oldPrice <= this.price) return 0;
  return Math.round(((this.oldPrice - this.price) / this.oldPrice) * 100);
});

productSchema.virtual('stock').get(function () {
  return (this.sizes || []).reduce((sum, s) => sum + (Number(s.stock) || 0), 0);
});

productSchema.virtual('inStock').get(function () {
  return this.stock > 0;
});

productSchema.virtual('primaryImage').get(function () {
  return (this.images && this.images[0]) || '/img/placeholder.svg';
});

productSchema.pre('validate', function (next) {
  if (!this.slug && this.name) this.slug = slugify(this.name);
  next();
});

module.exports = mongoose.model('Product', productSchema);
