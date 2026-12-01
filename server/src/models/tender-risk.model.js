import mongoose from 'mongoose';

export const RISK_CATEGORIES = [
  'financial',
  'legal',
  'technical',
  'compliance',
  'timeline',
  'penalty',
  'documentation',
];

export const RISK_SEVERITIES = ['critical', 'high', 'medium', 'low'];
export const RISK_REVIEW_STATUSES = ['pending', 'confirmed', 'dismissed', 'needs_review'];

const evidenceSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    documentName: { type: String, default: '' },
    page: { type: Number, default: 1, min: 1 },
    pageStart: { type: Number, default: 1, min: 1 },
    pageEnd: { type: Number, default: 1, min: 1 },
    sectionTitle: { type: String, default: '' },
    sectionType: { type: String, default: 'other' },
    chunkId: { type: String, default: '' },
    text: { type: String, default: '', maxlength: 4000 },
  },
  { _id: false }
);

/**
 * One evidence-backed risk finding.
 *
 * `dedupeKey` is unique per assessment so re-running detection cannot count the
 * same clause twice. `sourceText` is the literal sentence from the document and
 * `sourcePage` is resolved against the stored page text, not guessed.
 */
const tenderRiskSchema = new mongoose.Schema(
  {
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenderRiskAssessment',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ruleKey: { type: String, default: '', maxlength: 120 },
    dedupeKey: { type: String, required: true, maxlength: 300 },
    title: { type: String, required: true, maxlength: 300 },
    description: { type: String, required: true, maxlength: 4000 },
    category: { type: String, enum: RISK_CATEGORIES, required: true, index: true },
    severity: { type: String, enum: RISK_SEVERITIES, required: true, index: true },
    riskScore: { type: Number, required: true, min: 0, max: 100 },
    whyItMatters: { type: String, default: '', maxlength: 2000 },
    impact: { type: String, default: '', maxlength: 2000 },
    mitigation: { type: String, default: '', maxlength: 2000 },
    sourceText: { type: String, required: true, maxlength: 4000 },
    sourceDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    sourceDocumentName: { type: String, default: '', maxlength: 300 },
    sourcePage: { type: Number, required: true, min: 1 },
    sourceChunkId: { type: String, default: '' },
    sectionTitle: { type: String, default: '', maxlength: 300 },
    evidence: { type: [evidenceSchema], default: [] },
    confidence: { type: Number, default: 0, min: 0, max: 1 },
    aiReasoning: { type: String, default: '', maxlength: 3000 },
    source: { type: String, enum: ['rules', 'llm'], default: 'rules' },
    reviewStatus: {
      type: String,
      enum: RISK_REVIEW_STATUSES,
      default: 'pending',
      index: true,
    },
    reviewNote: { type: String, default: '', maxlength: 2000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

tenderRiskSchema.index({ assessmentId: 1, dedupeKey: 1 }, { unique: true });
tenderRiskSchema.index({ assessmentId: 1, riskScore: -1 });
tenderRiskSchema.index({ assessmentId: 1, category: 1, severity: 1 });
tenderRiskSchema.index({ tenderId: 1, severity: 1 });
tenderRiskSchema.index({ owner: 1, reviewStatus: 1 });

tenderRiskSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    assessmentId: this.assessmentId?.toString?.() ?? String(this.assessmentId),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    ruleKey: this.ruleKey || '',
    dedupeKey: this.dedupeKey,
    title: this.title,
    description: this.description,
    category: this.category,
    severity: this.severity,
    riskScore: this.riskScore,
    whyItMatters: this.whyItMatters || '',
    impact: this.impact || '',
    mitigation: this.mitigation || '',
    sourceText: this.sourceText,
    sourceDocumentId: this.sourceDocumentId ? String(this.sourceDocumentId) : '',
    sourceDocumentName: this.sourceDocumentName || '',
    sourcePage: this.sourcePage,
    sourceChunkId: this.sourceChunkId || '',
    sectionTitle: this.sectionTitle || '',
    evidence: (this.evidence || []).map((row) => ({
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName || '',
      page: row.page,
      pageStart: row.pageStart,
      pageEnd: row.pageEnd,
      sectionTitle: row.sectionTitle || '',
      text: row.text || '',
    })),
    confidence: this.confidence || 0,
    aiReasoning: this.aiReasoning || '',
    source: this.source || 'rules',
    reviewStatus: this.reviewStatus,
    reviewNote: this.reviewNote || '',
    reviewedBy: this.reviewedBy ? String(this.reviewedBy) : null,
    reviewedAt: this.reviewedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const TenderRisk = mongoose.model('TenderRisk', tenderRiskSchema);
