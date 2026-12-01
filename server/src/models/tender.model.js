import mongoose from 'mongoose';

export const TENDER_STATUSES = [
  'draft',
  'submitted',
  'processing',
  'under_review',
  'won',
  'lost',
  'archived',
];

const tenderSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 300 },
    referenceNumber: { type: String, trim: true, default: '' },
    buyer: { type: String, trim: true, default: '' },
    category: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '', maxlength: 5000 },
    estimatedValue: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true, maxlength: 8 },
    submissionDeadline: { type: Date, default: null },
    status: { type: String, enum: TENDER_STATUSES, default: 'draft', index: true },
    documentsTotal: { type: Number, default: 0, min: 0 },
    documentsProcessed: { type: Number, default: 0, min: 0 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

tenderSchema.index({ owner: 1, createdAt: -1 });

tenderSchema.methods.toPublicJSON = function toPublicJSON() {
  const owner = this.owner;
  const ownerId = owner?._id ?? owner;
  const ownerJson = ownerId
    ? {
        id: String(ownerId),
        ...(owner?.email ? { email: owner.email } : {}),
        ...(owner?.displayName ? { displayName: owner.displayName } : {}),
      }
    : null;
  return {
    id: this._id.toString(),
    title: this.title,
    referenceNumber: this.referenceNumber,
    buyer: this.buyer,
    category: this.category,
    description: this.description,
    estimatedValue: this.estimatedValue,
    currency: this.currency,
    submissionDeadline: this.submissionDeadline,
    status: this.status,
    documentsTotal: this.documentsTotal ?? 0,
    documentsProcessed: this.documentsProcessed,
    owner: ownerJson,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Tender = mongoose.model('Tender', tenderSchema);
