const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['percentage', 'flat'], default: 'percentage' },
    value: { type: Number, required: true, min: 0 },
    minOrder: { type: Number, default: 0 },
    maxDiscount: { type: Number, default: 0 },
    expiresAt: { type: Date },
    usageLimit: { type: Number, default: 0 },
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

couponSchema.methods.calcDiscount = function (itemsPrice) {
  if (itemsPrice < this.minOrder) return 0;
  let d = this.type === 'percentage' ? Math.round((itemsPrice * this.value) / 100) : this.value;
  if (this.maxDiscount > 0) d = Math.min(d, this.maxDiscount);
  return Math.min(d, itemsPrice);
};

couponSchema.methods.isValid = function (itemsPrice) {
  if (!this.isActive) return { ok: false, message: 'This coupon is no longer active.' };
  if (this.expiresAt && this.expiresAt < new Date()) return { ok: false, message: 'This coupon has expired.' };
  if (this.usageLimit > 0 && this.usedCount >= this.usageLimit)
    return { ok: false, message: 'This coupon has reached its usage limit.' };
  if (itemsPrice < this.minOrder)
    return { ok: false, message: `Minimum order value of ₹${this.minOrder.toLocaleString('en-IN')} required.` };
  return { ok: true };
};

module.exports = mongoose.model('Coupon', couponSchema);
