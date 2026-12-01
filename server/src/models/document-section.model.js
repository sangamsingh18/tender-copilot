import mongoose from 'mongoose';

export const SECTION_TYPES = [
  'executive_summary',
  'scope_of_work',
  'eligibility_criteria',
  'technical_specifications',
  'financial_requirements',
  'submission_requirements',
  'important_deadlines',
  'terms_and_conditions',
  'penalty_clauses',
  'payment_terms',
  'warranty_requirements',
  'evaluation_criteria',
  'annexes',
  'other',
];

const documentSectionSchema = new mongoose.Schema(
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
    key: { type: String, required: true },
    title: { type: String, required: true, maxlength: 300 },
    type: { type: String, enum: SECTION_TYPES, default: 'other', index: true },
    startPage: { type: Number, required: true, min: 1 },
    endPage: { type: Number, required: true, min: 1 },
    charCount: { type: Number, default: 0, min: 0 },
    confidence: { type: Number, default: 0, min: 0, max: 1 },
    method: { type: String, default: 'rule-based-heading' },
  },
  { timestamps: true }
);

documentSectionSchema.index({ documentId: 1, extractionVersion: 1, startPage: 1 });
documentSectionSchema.index({ tenderId: 1, type: 1 });

export const DocumentSection = mongoose.model('DocumentSection', documentSectionSchema);
