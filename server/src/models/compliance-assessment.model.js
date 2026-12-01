import mongoose from 'mongoose';

export const COMPLIANCE_ASSESSMENT_STATUSES = ['queued', 'running', 'completed', 'failed'];
export const COMPLIANCE_EVALUATION_MODES = ['rules', 'hybrid'];
export const ELIGIBILITY_STATUSES = ['eligible', 'not_eligible', 'incomplete_evidence'];

export const COMPLIANCE_STATUSES = [
  'compliant',
  'partially_compliant',
  'non_compliant',
  'needs_review',
  'not_verifiable',
];

export const COMPLIANCE_CATEGORY_KEYS = [
  'technical',
  'financial',
  'legal',
  'company_eligibility',
  'experience',
  'certifications',
  'manpower',
  'equipment',
  'documentation',
  'submission',
  'delivery',
  'other',
];

const categoryScoreSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, default: '' },
    group: { type: String, default: 'Other' },
    weight: { type: Number, default: 0, min: 0, max: 1 },
    total: { type: Number, default: 0, min: 0 },
    mandatory: { type: Number, default: 0, min: 0 },
    blocking: { type: Number, default: 0, min: 0 },
    score: { type: Number, default: 0, min: 0, max: 100 },
    level: { type: String, default: 'low' },
  },
  { _id: false }
);

const eligibilityReasonSchema = new mongoose.Schema(
  {
    requirementId: { type: String, default: '' },
    title: { type: String, default: '', maxlength: 400 },
    status: { type: String, default: '' },
    statusLabel: { type: String, default: '' },
    reason: { type: String, default: '', maxlength: 500 },
  },
  { _id: false }
);

const eligibilitySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ELIGIBILITY_STATUSES, default: 'incomplete_evidence' },
    label: { type: String, default: 'Eligibility not yet verifiable' },
    eligible: { type: Boolean, default: false },
    blockingCount: { type: Number, default: 0, min: 0 },
    reasons: { type: [eligibilityReasonSchema], default: [] },
  },
  { _id: false }
);

const totalSchema = new mongoose.Schema(
  {
    total: { type: Number, default: 0, min: 0 },
    compliant: { type: Number, default: 0, min: 0 },
    partiallyCompliant: { type: Number, default: 0, min: 0 },
    nonCompliant: { type: Number, default: 0, min: 0 },
    needsReview: { type: Number, default: 0, min: 0 },
    notVerifiable: { type: Number, default: 0, min: 0 },
    mandatory: { type: Number, default: 0, min: 0 },
    optional: { type: Number, default: 0, min: 0 },
    missingEvidence: { type: Number, default: 0, min: 0 },
    reviewed: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const documentRefSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    documentName: { type: String, default: '' },
    pageCount: { type: Number, default: 0 },
    extractionVersion: { type: Number, default: 0 },
  },
  { _id: false }
);

/**
 * One compliance assessment run. Versions are retained per tender so a bid team
 * can compare evaluations after the bidder profile or documents change.
 */
const complianceAssessmentSchema = new mongoose.Schema(
  {
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requestedByAdmin: { type: Boolean, default: false },
    assessmentStatus: {
      type: String,
      enum: COMPLIANCE_ASSESSMENT_STATUSES,
      default: 'queued',
      index: true,
    },
    progress: { type: String, default: 'queued', maxlength: 200 },
    analysisVersion: { type: Number, required: true, min: 1 },
    evaluationMode: { type: String, enum: COMPLIANCE_EVALUATION_MODES, default: 'rules' },

    overallCompliance: { type: Number, default: 0, min: 0, max: 100, index: true },
    overallLabel: { type: String, default: 'Low compliance' },
    mandatoryCompliance: { type: Number, default: 0, min: 0, max: 100 },
    optionalCompliance: { type: Number, default: 0, min: 0, max: 100 },
    eligibility: { type: eligibilitySchema, default: () => ({}) },
    totals: { type: totalSchema, default: () => ({}) },
    categoryScores: { type: [categoryScoreSchema], default: [] },
    executiveSummary: { type: String, default: '', maxlength: 6000 },
    recommendedActions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    conflicts: { type: [mongoose.Schema.Types.Mixed], default: [] },
    scoring: { type: mongoose.Schema.Types.Mixed, default: {} },
    llm: { type: mongoose.Schema.Types.Mixed, default: {} },
    statistics: { type: mongoose.Schema.Types.Mixed, default: {} },
    documents: { type: [documentRefSchema], default: [] },
    documentIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },

    attempts: { type: Number, default: 0, min: 0 },
    durationMs: { type: Number, default: 0, min: 0 },
    errorMessage: { type: String, default: '', maxlength: 1000 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

complianceAssessmentSchema.index({ tenderId: 1, analysisVersion: -1 }, { unique: true });
complianceAssessmentSchema.index({ tenderId: 1, createdAt: -1 });
complianceAssessmentSchema.index({ owner: 1, createdAt: -1 });
complianceAssessmentSchema.index({ assessmentStatus: 1, updatedAt: -1 });
complianceAssessmentSchema.index({ overallCompliance: -1 });

complianceAssessmentSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    owner:
      this.owner && this.owner._id
        ? { id: this.owner._id.toString(), email: this.owner.email || '', displayName: this.owner.displayName || '' }
        : String(this.owner),
    requestedBy: this.requestedBy ? String(this.requestedBy) : null,
    requestedByAdmin: Boolean(this.requestedByAdmin),
    assessmentStatus: this.assessmentStatus,
    progress: this.progress || '',
    analysisVersion: this.analysisVersion,
    evaluationMode: this.evaluationMode,
    overallCompliance: this.overallCompliance || 0,
    overallLabel: this.overallLabel || '',
    mandatoryCompliance: this.mandatoryCompliance || 0,
    optionalCompliance: this.optionalCompliance || 0,
    eligibility: {
      status: this.eligibility?.status || 'incomplete_evidence',
      label: this.eligibility?.label || '',
      eligible: Boolean(this.eligibility?.eligible),
      blockingCount: this.eligibility?.blockingCount || 0,
      reasons: (this.eligibility?.reasons || []).map((row) => ({
        requirementId: row.requirementId,
        title: row.title,
        status: row.status,
        statusLabel: row.statusLabel,
        reason: row.reason,
      })),
    },
    totals: {
      total: this.totals?.total || 0,
      compliant: this.totals?.compliant || 0,
      partiallyCompliant: this.totals?.partiallyCompliant || 0,
      nonCompliant: this.totals?.nonCompliant || 0,
      needsReview: this.totals?.needsReview || 0,
      notVerifiable: this.totals?.notVerifiable || 0,
      mandatory: this.totals?.mandatory || 0,
      optional: this.totals?.optional || 0,
      missingEvidence: this.totals?.missingEvidence || 0,
      reviewed: this.totals?.reviewed || 0,
    },
    categoryScores: (this.categoryScores || []).map((row) => ({
      key: row.key,
      label: row.label,
      group: row.group,
      weight: row.weight,
      total: row.total,
      mandatory: row.mandatory,
      blocking: row.blocking,
      score: row.score,
      level: row.level,
    })),
    executiveSummary: this.executiveSummary || '',
    recommendedActions: this.recommendedActions || [],
    conflicts: this.conflicts || [],
    scoring: this.scoring || {},
    llm: this.llm || {},
    statistics: this.statistics || {},
    documents: (this.documents || []).map((row) => ({
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName,
      pageCount: row.pageCount,
      extractionVersion: row.extractionVersion,
    })),
    attempts: this.attempts || 0,
    durationMs: this.durationMs || 0,
    errorMessage: this.errorMessage || '',
    startedAt: this.startedAt,
    completedAt: this.completedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const ComplianceAssessment = mongoose.model(
  'ComplianceAssessment',
  complianceAssessmentSchema
);
