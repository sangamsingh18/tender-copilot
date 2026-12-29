import { billingCollection } from '../services/payment/payment.config.js';
import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    plan: { type: String, required: true, trim: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'INR' },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String, default: '', index: true, sparse: true },
    pendingKey: { type: String, unique: true, sparse: true },
    razorpaySubscriptionId: String,
    method: String,
    invoiceId: String,
    refundState: String,
    refundId: String,
    refundedAmount: { type: Number, default: 0 },
    status: { type: String, enum: ['created', 'pending', 'authorized', 'captured', 'failed', 'cancelled', 'refunded'], default: 'created', index: true },
    failureReason: { type: String, default: '' },
    capturedAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ owner: 1, createdAt: -1 });

paymentSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    plan: this.plan,
    billingCycle: this.billingCycle,
    amount: this.amount,
    currency: this.currency,
    razorpayOrderId: this.razorpayOrderId,
    razorpayPaymentId: this.razorpayPaymentId,
    status: this.status,
    method: this.method,
    invoiceId: this.invoiceId,
    receipt: this.metadata?.receipt,
    refundState: this.refundState,
    refundedAmount: this.refundedAmount,
    failureReason: this.failureReason,
    capturedAt: this.capturedAt,
    createdAt: this.createdAt,
  };
};

export const Payment = mongoose.model('Payment', paymentSchema, billingCollection('payments'));
export default Payment;
