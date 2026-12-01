import mongoose from 'mongoose';

export const RISK_ASSESSMENT_STATUSES = ['queued', 'running', 'completed', 'failed'];
export const RISK_LEVELS = ['low', 'moderate', 'medium', 'high', 'critical'];

const categoryScoreSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, default: '' },
    weight: { type: Number, default: 0, min: 0, max: 1 },
    score: { type: Number, default: 0, min: 0, max: 100 },
    level: { type: String, default: 'low' },
    levelLabel: { type: String, default: '' },
    riskCount: { type: Number, default: 0, min: 0 },
    critical: { type: Number, default: 0, min: 0 },
    high: { type: Number, default: 0, min: 0 },
    medium: { type: Number, default: 0, min: 0 },
    low: { type: Number, default: 0, min: 0 },
    topRisk: { type: String, default: '' },
  },
  { _id: false }
);

const missingInformationSchema = new mongoose.Schema(
  {
    key: { type: String, default: '' },
    category: { type: String, default: 'documentation' },
    title: { type: String, required: true, maxlength: 300 },
    description: { type: String, default: '', maxlength: 2000 },
    suggestion: { type: String, default: '', maxlength: 1000 },
    severity: { type: String, default: 'needs_review' },
    confidence: { type: Number, default: 0, min: 0, max: 1 },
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
 * One assessment run for a tender. Multiple versions are kept so a tender can be
 * re-analysed after documents change and the history compared.
 */
const tenderRiskAssessmentSchema = new mongoose.Schema(
  {
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    // Resource owner: the vector scope as well as the access boundary.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Who triggered the run (an admin analysing another user's tender).
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assessmentStatus: {
      type: String,
      enum: RISK_ASSESSMENT_STATUSES,
      default: 'queued',
      index: true,
    },
    progress: { type: String, default: 'queued', maxlength: 200 },
    analysisVersion: { type: Number, required: true, min: 1 },
    analysisMode: { type: String, enum: ['rules', 'hybrid'], default: 'rules' },

    overallRiskScore: { type: Number, default: 0, min: 0, max: 100 },
    overallRiskLevel: { type: String, enum: RISK_LEVELS, default: 'low', index: true },
    overallRiskLabel: { type: String, default: 'Low Risk' },
    categoryScores: { type: [categoryScoreSchema], default: [] },
    executiveSummary: { type: String, default: '', maxlength: 6000 },
    highPriorityConcerns: { type: [mongoose.Schema.Types.Mixed], default: [] },
    recommendedActions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    missingInformation: { type: [missingInformationSchema], default: [] },

    totalRisks: { type: Number, default: 0, min: 0 },
    criticalRisks: { type: Number, default: 0, min: 0 },
    highRisks: { type: Number, default: 0, min: 0 },
    mediumRisks: { type: Number, default: 0, min: 0 },
    lowRisks: { type: Number, default: 0, min: 0 },
    needsReviewRisks: { type: Number, default: 0, min: 0 },

    scoring: { type: mongoose.Schema.Types.Mixed, default: {} },
    llm: { type: mongoose.Schema.Types.Mixed, default: {} },
    statistics: { type: mongoose.Schema.Types.Mixed, default: {} },
    documents: { type: [documentRefSchema], default: [] },
    documentIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },

    requestedByAdmin: { type: Boolean, default: false },
    attempts: { type: Number, default: 0, min: 0 },
    durationMs: { type: Number, default: 0, min: 0 },
    errorMessage: { type: String, default: '', maxlength: 1000 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

tenderRiskAssessmentSchema.index({ tenderId: 1, analysisVersion: -1 }, { unique: true });
tenderRiskAssessmentSchema.index({ tenderId: 1, createdAt: -1 });
tenderRiskAssessmentSchema.index({ owner: 1, createdAt: -1 });
tenderRiskAssessmentSchema.index({ assessmentStatus: 1, updatedAt: -1 });
tenderRiskAssessmentSchema.index({ overallRiskScore: -1 });

tenderRiskAssessmentSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    owner:
      this.owner && this.owner._id
        ? {
            id: this.owner._id.toString(),
            email: this.owner.email || '',
            displayName: this.owner.displayName || '',
          }
        : String(this.owner),
    requestedBy: this.requestedBy ? String(this.requestedBy) : null,
    assessmentStatus: this.assessmentStatus,
    progress: this.progress || '',
    analysisVersion: this.analysisVersion,
    analysisMode: this.analysisMode,
    overallRiskScore: this.overallRiskScore || 0,
    overallRiskLevel: this.overallRiskLevel || 'low',
    overallRiskLabel: this.overallRiskLabel || 'Low Risk',
    categoryScores: (this.categoryScores || []).map((row) => ({
      key: row.key,
      label: row.label,
      weight: row.weight,
      score: row.score,
      level: row.level,
      levelLabel: row.levelLabel,
      riskCount: row.riskCount,
      critical: row.critical,
      high: row.high,
      medium: row.medium,
      low: row.low,
      topRisk: row.topRisk,
    })),
    executiveSummary: this.executiveSummary || '',
    highPriorityConcerns: this.highPriorityConcerns || [],
    recommendedActions: this.recommendedActions || [],
    missingInformation: (this.missingInformation || []).map((row) => ({
      key: row.key,
      category: row.category,
      title: row.title,
      description: row.description,
      suggestion: row.suggestion,
      severity: row.severity,
      confidence: row.confidence,
    })),
    totalRisks: this.totalRisks || 0,
    criticalRisks: this.criticalRisks || 0,
    highRisks: this.highRisks || 0,
    mediumRisks: this.mediumRisks || 0,
    lowRisks: this.lowRisks || 0,
    needsReviewRisks: this.needsReviewRisks || 0,
    scoring: this.scoring || {},
    llm: this.llm || {},
    statistics: this.statistics || {},
    documents: (this.documents || []).map((row) => ({
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName,
      pageCount: row.pageCount,
      extractionVersion: row.extractionVersion,
    })),
    requestedByAdmin: Boolean(this.requestedByAdmin),
    attempts: this.attempts || 0,
    durationMs: this.durationMs || 0,
    errorMessage: this.errorMessage || '',
    startedAt: this.startedAt,
    completedAt: this.completedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const TenderRiskAssessment = mongoose.model(
  'TenderRiskAssessment',
  tenderRiskAssessmentSchema
);
