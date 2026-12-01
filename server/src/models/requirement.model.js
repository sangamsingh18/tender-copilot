import mongoose from 'mongoose';

export const REQUIREMENT_CATEGORIES = [
  'Eligibility',
  'Technical',
  'Financial',
  'Legal',
  'Documentation',
  'Delivery',
  'Compliance',
  'General',
];

export const MANDATORY_VALUES = ['mandatory', 'optional', 'unspecified'];

/**
 * A rule-based requirement candidate found in the document text.
 * `needsReview` marks low-confidence classification; nothing here is invented,
 * every record carries the literal source sentence and its page.
 */
const requirementSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', default: null, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    extractionVersion: { type: Number, required: true, default: 1 },
    title: { type: String, required: true, maxlength: 400 },
    description: { type: String, required: true, maxlength: 4000 },
    category: { type: String, enum: REQUIREMENT_CATEGORIES, default: 'General', index: true },
    mandatory: { type: String, enum: MANDATORY_VALUES, default: 'unspecified', index: true },
    needsReview: { type: Boolean, default: true, index: true },
    sourcePage: { type: Number, required: true, min: 1 },
    sourceText: { type: String, required: true, maxlength: 4000 },
    sectionTitle: { type: String, default: '' },
    sectionType: { type: String, default: '' },
    confidence: { type: Number, default: 0, min: 0, max: 1 },
    method: { type: String, default: 'rule-based-modal' },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

requirementSchema.index({ documentId: 1, extractionVersion: 1, sourcePage: 1, order: 1 });
requirementSchema.index({ tenderId: 1, category: 1 });
requirementSchema.index({ owner: 1, needsReview: 1 });

requirementSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    documentId: this.documentId?.toString?.() ?? String(this.documentId),
    tenderId: this.tenderId ? this.tenderId.toString() : null,
    title: this.title,
    description: this.description,
    category: this.category,
    mandatory: this.mandatory,
    needsReview: this.needsReview,
    sourcePage: this.sourcePage,
    sourceText: this.sourceText,
    sectionTitle: this.sectionTitle,
    sectionType: this.sectionType,
    confidence: this.confidence,
    method: this.method,
    createdAt: this.createdAt,
  };
};

export const Requirement = mongoose.model('Requirement', requirementSchema);
