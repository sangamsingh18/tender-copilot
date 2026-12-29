import { billingCollection } from '../services/payment/payment.config.js';
import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    razorpaySubscriptionId: String,
    nextChargeAt: Date,
    plan: { type: String, required: true, trim: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], required: true },
    status: { type: String, enum: ['created','authenticated','active','pending','halted','paused','cancelled','completed','expired'], default: 'created', index: true },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: { type: Date, default: null },
    lastPaymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    razorpayPaymentId: { type: String, default: '' },
  },
  { timestamps: true }
);

subscriptionSchema.methods.toPublicJSON = function toPublicJSON() {
  const awaitingCapture = this.razorpaySubscriptionId && this.status === 'active' && !this.lastPaymentId;
  return {
    id: this._id.toString(),
    closed: ['cancelled','expired','completed'].includes(this.status),
    recurring: Boolean(this.razorpaySubscriptionId),
    nextChargeAt: this.status === 'active' && !awaitingCapture ? this.nextChargeAt : null,
    plan: this.plan,
    billingCycle: this.billingCycle,
    status: awaitingCapture ? 'pending' : this.status === 'active' && this.currentPeriodEnd && this.currentPeriodEnd <= new Date() ? 'expired' : this.status,
    currentPeriodStart: this.currentPeriodStart,
    currentPeriodEnd: this.currentPeriodEnd,
    updatedAt: this.updatedAt,
  };
};

export const Subscription = mongoose.model('Subscription', subscriptionSchema, billingCollection('subscriptions'));
export default Subscription;
