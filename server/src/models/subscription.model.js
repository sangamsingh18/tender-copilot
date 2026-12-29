import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    razorpaySubscriptionId: String,
    nextChargeAt: Date,
    plan: { type: String, required: true, trim: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], required: true },
    status: { type: String, enum: ['created','authenticated','active','pending','halted','paused','cancelled','completed','expired'], default: 'active', index: true },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: { type: Date, default: null },
    lastPaymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    razorpayPaymentId: { type: String, default: '' },
  },
  { timestamps: true }
);

subscriptionSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    razorpaySubscriptionId: String,
    nextChargeAt: Date,
    closed: ['cancelled','expired','completed'].includes(this.status),
    recurring: Boolean(this.razorpaySubscriptionId),
    nextChargeAt: this.nextChargeAt,
    plan: this.plan,
    billingCycle: this.billingCycle,
    status: this.status === 'active' && this.currentPeriodEnd && this.currentPeriodEnd <= new Date() ? 'expired' : this.status,
    currentPeriodStart: this.currentPeriodStart,
    currentPeriodEnd: this.currentPeriodEnd,
    updatedAt: this.updatedAt,
  };
};

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
export default Subscription;
