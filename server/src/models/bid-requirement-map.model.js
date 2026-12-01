import mongoose from 'mongoose';

const evidenceSchema = new mongoose.Schema(
  {
    ref: { type: String, default: '', maxlength: 12 },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
    documentName: { type: String, default: '', maxlength: 300 },
    page: { type: Number, default: 0, min: 0 },
    text: { type: String, default: '', maxlength: 2000 },
    source: { type: String, default: 'tender', maxlength: 30 },
    label: { type: String, default: '', maxlength: 300 },
  },
  { _id: false }
);

/** Requirement -> generated response mapping for one bid generation. */
const bidRequirementMapSchema = new mongoose.Schema(
  {
    generationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BidGeneration',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    complianceRequirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ComplianceRequirement',
      default: null,
      index: true,
    },
    dedupeKey: { type: String, default: '', maxlength: 320 },
    requirementId: { type: String, default: '', maxlength: 40 },
    order: { type: Number, default: 0, min: 0 },
    title: { type: String, default: '', maxlength: 400 },
    category: { type: String, default: 'other', maxlength: 60 },
    categoryLabel: { type: String, default: '', maxlength: 120 },
    priority: { type: String, default: 'mandatory', maxlength: 20 },
    mandatory: { type: Boolean, default: true },
    sourceDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
    sourceDocumentName: { type: String, default: '', maxlength: 300 },
    sourcePage: { type: Number, default: 1, min: 1 },
    sourceText: { type: String, default: '', maxlength: 4000 },
    sectionKey: { type: String, default: '', maxlength: 60, index: true },
    response: { type: String, default: '', maxlength: 6000 },
    evidence: { type: [evidenceSchema], default: [] },
    completeness: { type: Number, default: 0, min: 0, max: 100 },
    verificationStatus: {
      type: String,
      enum: ['verified', 'partially_verified', 'unverified', 'missing_information'],
      default: 'unverified',
      index: true,
    },
    missingInformation: { type: [String], default: [] },
    recommendedAction: { type: String, default: '', maxlength: 1000 },
  },
  { timestamps: true }
);

bidRequirementMapSchema.index({ generationId: 1, order: 1 });
bidRequirementMapSchema.index({ generationId: 1, dedupeKey: 1 });
bidRequirementMapSchema.index({ generationId: 1, verificationStatus: 1 });

bidRequirementMapSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    generationId: this.generationId?.toString?.() ?? String(this.generationId),
    requirementId: this.requirementId || '',
    complianceRequirementId: this.complianceRequirementId
      ? String(this.complianceRequirementId)
      : '',
    dedupeKey: this.dedupeKey || '',
    order: this.order || 0,
    title: this.title || '',
    category: this.category || 'other',
    categoryLabel: this.categoryLabel || '',
    priority: this.priority || 'mandatory',
    mandatory: Boolean(this.mandatory),
    sourceDocumentId: this.sourceDocumentId ? String(this.sourceDocumentId) : '',
    sourceDocumentName: this.sourceDocumentName || '',
    sourcePage: this.sourcePage || 1,
    sourceText: this.sourceText || '',
    sectionKey: this.sectionKey || '',
    response: this.response || '',
    evidence: (this.evidence || []).map((row) => ({
      ref: row.ref || '',
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName || '',
      page: row.page || 0,
      text: row.text || '',
      source: row.source || 'tender',
      label: row.label || '',
    })),
    completeness: this.completeness || 0,
    verificationStatus: this.verificationStatus || 'unverified',
    missingInformation: this.missingInformation || [],
    recommendedAction: this.recommendedAction || '',
  };
};

export const BidRequirementMap = mongoose.model('BidRequirementMap', bidRequirementMapSchema);
