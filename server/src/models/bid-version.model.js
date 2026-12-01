import mongoose from 'mongoose';

/**
 * Immutable snapshot of a bid at a meaningful save. Approved versions are never
 * overwritten; restoring an old version writes a new version instead.
 */
const bidVersionSchema = new mongoose.Schema(
  {
    generationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BidGeneration',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    version: { type: Number, required: true, min: 1 },
    status: { type: String, default: 'generated', maxlength: 40 },
    reason: { type: String, default: 'generated', maxlength: 80 },
    companySnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    sections: { type: [mongoose.Schema.Types.Mixed], default: [] },
    financialProposal: { type: mongoose.Schema.Types.Mixed, default: null },
    summary: { type: mongoose.Schema.Types.Mixed, default: {} },
    readiness: { type: mongoose.Schema.Types.Mixed, default: {} },
    complianceSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    generationMode: { type: String, default: 'rules', maxlength: 20 },
    llm: { type: mongoose.Schema.Types.Mixed, default: {} },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdByEmail: { type: String, default: '', maxlength: 200 },
  },
  { timestamps: true }
);

bidVersionSchema.index({ generationId: 1, version: -1 }, { unique: true });
bidVersionSchema.index({ tenderId: 1, createdAt: -1 });

bidVersionSchema.methods.toPublicJSON = function toPublicJSON({ includeSections = false } = {}) {
  const base = {
    id: this._id.toString(),
    generationId: this.generationId?.toString?.() ?? String(this.generationId),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    version: this.version,
    status: this.status,
    reason: this.reason,
    summary: this.summary || {},
    readiness: this.readiness || {},
    financialProposal: this.financialProposal || null,
    generationMode: this.generationMode || 'rules',
    approvedAt: this.approvedAt,
    createdByEmail: this.createdByEmail || '',
    createdAt: this.createdAt,
    sectionCount: (this.sections || []).length,
  };
  if (includeSections) {
    base.companySnapshot = this.companySnapshot || {};
    base.complianceSnapshot = this.complianceSnapshot || {};
    base.llm = this.llm || {};
    base.sections = (this.sections || []).map((row) => ({
      key: row.key,
      title: row.title,
      order: row.order,
      content: row.content || '',
      generatedContent: row.generatedContent || '',
      manuallyEdited: Boolean(row.manuallyEdited),
      contentSource: row.contentSource || 'ai',
      completeness: row.completeness || 0,
      verificationStatus: row.verificationStatus || 'unverified',
      reviewStatus: row.reviewStatus || 'pending',
      missingInformation: row.missingInformation || [],
      evidence: row.evidence || [],
      generatedBy: row.generatedBy || 'rules',
    }));
  }
  return base;
};

export const BidVersion = mongoose.model('BidVersion', bidVersionSchema);
