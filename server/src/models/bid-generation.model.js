import mongoose from 'mongoose';

export const BID_STATUSES = [
  'draft',
  'generating',
  'generated',
  'under_review',
  'approved',
  'ready_for_export',
  'generation_failed',
  'needs_information',
  'rejected',
];

export const BID_ACTIVE_STATUSES = ['draft', 'generating'];

const missingItemSchema = new mongoose.Schema(
  {
    sectionKey: { type: String, default: '', maxlength: 60 },
    sectionTitle: { type: String, default: '', maxlength: 200 },
    item: { type: String, default: '', maxlength: 500 },
    placeholder: { type: String, default: '', maxlength: 80 },
  },
  { _id: false }
);

/**
 * One bid-generation session for a tender.
 *
 * `version` is the bid revision number; every meaningful save writes a
 * BidVersion snapshot so history and comparison stay reproducible.
 */
const bidGenerationSchema = new mongoose.Schema(
  {
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requestedByAdmin: { type: Boolean, default: false },
    companyProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CompanyProfile',
      default: null,
      index: true,
    },
    companySnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    complianceAssessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ComplianceAssessment',
      default: null,
    },
    riskAssessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenderRiskAssessment',
      default: null,
    },

    status: { type: String, enum: BID_STATUSES, default: 'draft', index: true },
    progress: { type: String, default: 'draft', maxlength: 200 },
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
    version: { type: Number, default: 1, min: 1 },
    generationMode: { type: String, enum: ['rules', 'hybrid'], default: 'rules' },

    summary: { type: mongoose.Schema.Types.Mixed, default: {} },
    readiness: { type: mongoose.Schema.Types.Mixed, default: {} },
    complianceSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    riskSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    missingInformation: { type: [missingItemSchema], default: [] },
    llm: { type: mongoose.Schema.Types.Mixed, default: {} },
    stats: { type: mongoose.Schema.Types.Mixed, default: {} },
    financialProposal: { type: mongoose.Schema.Types.Mixed, default: null },

    sectionCount: { type: Number, default: 0, min: 0 },
    requirementsMapped: { type: Number, default: 0, min: 0 },

    attempts: { type: Number, default: 0, min: 0 },
    durationMs: { type: Number, default: 0, min: 0 },
    errorMessage: { type: String, default: '', maxlength: 1000 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },

    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '', maxlength: 2000 },
    reviewHistory: {
      type: [
        new mongoose.Schema(
          {
            action: { type: String, required: true, maxlength: 60 },
            actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
            actorEmail: { type: String, default: '', maxlength: 200 },
            note: { type: String, default: '', maxlength: 2000 },
            at: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },

    exportCount: { type: Number, default: 0, min: 0 },
    lastExportedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bidGenerationSchema.index({ tenderId: 1, createdAt: -1 });
bidGenerationSchema.index({ owner: 1, status: 1, updatedAt: -1 });
bidGenerationSchema.index({ status: 1, updatedAt: -1 });
bidGenerationSchema.index({ tenderId: 1, version: -1 });

bidGenerationSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    owner: this.owner ? String(this.owner) : null,
    requestedByAdmin: Boolean(this.requestedByAdmin),
    companyProfileId: this.companyProfileId ? String(this.companyProfileId) : null,
    companySnapshot: this.companySnapshot || {},
    complianceAssessmentId: this.complianceAssessmentId
      ? String(this.complianceAssessmentId)
      : null,
    riskAssessmentId: this.riskAssessmentId ? String(this.riskAssessmentId) : null,
    status: this.status,
    progress: this.progress || '',
    progressPercent: this.progressPercent || 0,
    version: this.version || 1,
    generationMode: this.generationMode || 'rules',
    summary: this.summary || {},
    readiness: this.readiness || {},
    complianceSnapshot: this.complianceSnapshot || {},
    riskSnapshot: this.riskSnapshot || {},
    missingInformation: (this.missingInformation || []).map((row) => ({
      sectionKey: row.sectionKey,
      sectionTitle: row.sectionTitle,
      item: row.item,
      placeholder: row.placeholder,
    })),
    llm: this.llm || {},
    stats: this.stats || {},
    financialProposal: this.financialProposal || null,
    sectionCount: this.sectionCount || 0,
    requirementsMapped: this.requirementsMapped || 0,
    attempts: this.attempts || 0,
    durationMs: this.durationMs || 0,
    errorMessage: this.errorMessage || '',
    startedAt: this.startedAt,
    completedAt: this.completedAt,
    reviewedBy: this.reviewedBy ? String(this.reviewedBy) : null,
    reviewedAt: this.reviewedAt,
    approvedBy: this.approvedBy ? String(this.approvedBy) : null,
    approvedAt: this.approvedAt,
    reviewNote: this.reviewNote || '',
    reviewHistory: (this.reviewHistory || []).map((row) => ({
      action: row.action,
      actorEmail: row.actorEmail,
      note: row.note,
      at: row.at,
    })),
    exportCount: this.exportCount || 0,
    lastExportedAt: this.lastExportedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const BidGeneration = mongoose.model('BidGeneration', bidGenerationSchema);
