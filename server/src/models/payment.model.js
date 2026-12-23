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
    razorpaySignature: { type: String, default: '' },
    status: { type: String, enum: ['created', 'captured', 'failed', 'refunded'], default: 'created', index: true },
    failureReason: { type: String, default: '' },
    capturedAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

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
    failureReason: this.failureReason,
    capturedAt: this.capturedAt,
    createdAt: this.createdAt,
  };
};

export const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
