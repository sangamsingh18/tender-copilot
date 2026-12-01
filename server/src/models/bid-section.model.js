import mongoose from 'mongoose';

export const SECTION_VERIFICATION = [
  'verified',
  'partially_verified',
  'unverified',
  'missing_information',
];
export const SECTION_REVIEW_STATUSES = ['pending', 'approved', 'rejected', 'changes_requested'];

const evidenceSchema = new mongoose.Schema(
  {
    ref: { type: String, default: '', maxlength: 12 },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
    documentName: { type: String, default: '', maxlength: 300 },
    page: { type: Number, default: 0, min: 0 },
    text: { type: String, default: '', maxlength: 2000 },
    source: {
      type: String,
      enum: ['tender', 'company-document', 'company-profile', 'compliance', 'risk'],
      default: 'tender',
    },
    label: { type: String, default: '', maxlength: 300 },
  },
  { _id: false }
);

const reviewEventSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, maxlength: 60 },
    note: { type: String, default: '', maxlength: 2000 },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorEmail: { type: String, default: '', maxlength: 200 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * One generated bid section. `generatedContent` is the immutable machine draft;
 * `content` is the current text and may carry a human edit. This keeps AI text
 * distinguishable from a manual rewrite for the audit trail.
 */
const bidSectionSchema = new mongoose.Schema(
  {
    generationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BidGeneration',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    key: { type: String, required: true, maxlength: 60 },
    title: { type: String, required: true, maxlength: 200 },
    order: { type: Number, default: 0, min: 0 },
    group: { type: String, default: '', maxlength: 80 },

    generatedContent: { type: String, default: '', maxlength: 60000 },
    content: { type: String, default: '', maxlength: 60000 },
    manuallyEdited: { type: Boolean, default: false, index: true },
    contentSource: { type: String, enum: ['ai', 'manual'], default: 'ai' },
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    editedAt: { type: Date, default: null },
    editCount: { type: Number, default: 0, min: 0 },

    evidence: { type: [evidenceSchema], default: [] },
    claims: { type: [mongoose.Schema.Types.Mixed], default: [] },
    unsupportedClaims: { type: [mongoose.Schema.Types.Mixed], default: [] },
    missingInformation: { type: [String], default: [] },
    placeholders: { type: [String], default: [] },
    completeness: { type: Number, default: 0, min: 0, max: 100 },
    completenessLevel: { type: String, default: 'incomplete', maxlength: 20 },
    verificationStatus: { type: String, enum: SECTION_VERIFICATION, default: 'unverified', index: true },
    generatedBy: { type: String, enum: ['rules', 'llm'], default: 'rules' },

    reviewStatus: { type: String, enum: SECTION_REVIEW_STATUSES, default: 'pending', index: true },
    reviewerNote: { type: String, default: '', maxlength: 2000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewHistory: { type: [reviewEventSchema], default: [] },
    evidenceVerified: { type: Boolean, default: false },
    evidenceVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    evidenceVerifiedAt: { type: Date, default: null },

    wordCount: { type: Number, default: 0, min: 0 },
    charCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

bidSectionSchema.index({ generationId: 1, order: 1 });
bidSectionSchema.index({ generationId: 1, key: 1 }, { unique: true });
bidSectionSchema.index({ tenderId: 1, reviewStatus: 1 });

bidSectionSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    generationId: this.generationId?.toString?.() ?? String(this.generationId),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    key: this.key,
    title: this.title,
    order: this.order,
    group: this.group || '',
    generatedContent: this.generatedContent || '',
    content: this.content || '',
    manuallyEdited: Boolean(this.manuallyEdited),
    contentSource: this.contentSource || 'ai',
    editedAt: this.editedAt,
    editCount: this.editCount || 0,
    evidence: (this.evidence || []).map((row) => ({
      ref: row.ref || '',
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName || '',
      page: row.page || 0,
      text: row.text || '',
      source: row.source || 'tender',
      label: row.label || '',
    })),
    claims: this.claims || [],
    unsupportedClaims: this.unsupportedClaims || [],
    missingInformation: this.missingInformation || [],
    placeholders: this.placeholders || [],
    completeness: this.completeness || 0,
    completenessLevel: this.completenessLevel || 'incomplete',
    verificationStatus: this.verificationStatus || 'unverified',
    generatedBy: this.generatedBy || 'rules',
    reviewStatus: this.reviewStatus || 'pending',
    reviewerNote: this.reviewerNote || '',
    reviewedBy: this.reviewedBy ? String(this.reviewedBy) : null,
    reviewedAt: this.reviewedAt,
    reviewHistory: (this.reviewHistory || []).map((row) => ({
      action: row.action,
      note: row.note,
      actorEmail: row.actorEmail,
      at: row.at,
    })),
    evidenceVerified: Boolean(this.evidenceVerified),
    evidenceVerifiedAt: this.evidenceVerifiedAt,
    wordCount: this.wordCount || 0,
    charCount: this.charCount || 0,
    updatedAt: this.updatedAt,
  };
};

export const BidSection = mongoose.model('BidSection', bidSectionSchema);
