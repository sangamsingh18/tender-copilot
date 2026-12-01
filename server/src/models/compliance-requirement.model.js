import mongoose from 'mongoose';
import { COMPLIANCE_STATUSES } from './compliance-assessment.model.js';

export const COMPLIANCE_PRIORITIES = ['mandatory', 'important', 'optional'];
export const REVIEWER_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'overridden',
  'evidence_added',
];

const evidenceSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
    documentName: { type: String, default: '', maxlength: 300 },
    page: { type: Number, default: 0, min: 0 },
    text: { type: String, default: '', maxlength: 4000 },
    source: {
      type: String,
      enum: ['tender', 'bidder-profile', 'attachment'],
      default: 'tender',
    },
    label: { type: String, default: '', maxlength: 300 },
  },
  { _id: false }
);

const attachmentSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    documentName: { type: String, default: '', maxlength: 300 },
    page: { type: Number, default: 1, min: 1 },
    text: { type: String, default: '', maxlength: 4000 },
    label: { type: String, default: '', maxlength: 300 },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    addedAt: { type: Date, default: null },
  },
  { _id: false }
);

const reviewEventSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, maxlength: 60 },
    fromStatus: { type: String, default: '' },
    toStatus: { type: String, default: '' },
    note: { type: String, default: '', maxlength: 2000 },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorEmail: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * One row of the compliance matrix.
 *
 * `aiStatus` is the machine evaluation and is never overwritten; `status` is the
 * effective status and may be changed by an authorised reviewer. This keeps AI
 * and human decisions distinguishable for audit purposes.
 */
const complianceRequirementSchema = new mongoose.Schema(
  {
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ComplianceAssessment',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dedupeKey: { type: String, required: true, maxlength: 320 },
    requirementId: { type: String, default: '', maxlength: 40 },
    sequence: { type: Number, default: 0, min: 0 },
    title: { type: String, required: true, maxlength: 400 },
    description: { type: String, default: '', maxlength: 4000 },
    category: { type: String, required: true, index: true },
    categoryLabel: { type: String, default: '' },
    priority: { type: String, enum: COMPLIANCE_PRIORITIES, default: 'mandatory', index: true },
    mandatory: { type: Boolean, default: true, index: true },
    sourceDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
    sourceDocumentName: { type: String, default: '', maxlength: 300 },
    sourcePage: { type: Number, default: 1, min: 1 },
    sectionReference: { type: String, default: '', maxlength: 300 },
    sourceText: { type: String, required: true, maxlength: 4000 },
    evaluationCriteria: { type: String, default: '', maxlength: 2000 },
    requiredEvidence: { type: String, default: '', maxlength: 2000 },
    deadline: { type: String, default: '', maxlength: 200 },

    aiStatus: { type: String, enum: COMPLIANCE_STATUSES, required: true, index: true },
    status: { type: String, enum: COMPLIANCE_STATUSES, required: true, index: true },
    statusLabel: { type: String, default: '' },
    explanation: { type: String, default: '', maxlength: 3000 },
    deterministicExplanation: { type: String, default: '', maxlength: 3000 },
    explanationSource: { type: String, enum: ['rules', 'llm'], default: 'rules' },
    confidence: { type: Number, default: 0, min: 0, max: 1 },
    evidence: { type: [evidenceSchema], default: [] },
    missingEvidence: { type: [String], default: [] },
    recommendedAction: { type: String, default: '', maxlength: 1000 },
    conflict: { type: Boolean, default: false },
    conflictNote: { type: String, default: '', maxlength: 1000 },

    reviewerStatus: {
      type: String,
      enum: REVIEWER_STATUSES,
      default: 'pending',
      index: true,
    },
    reviewerComment: { type: String, default: '', maxlength: 2000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    attachments: { type: [attachmentSchema], default: [] },
    reviewHistory: { type: [reviewEventSchema], default: [] },
    reassessmentRequested: { type: Boolean, default: false },
  },
  { timestamps: true }
);

complianceRequirementSchema.index({ assessmentId: 1, dedupeKey: 1 }, { unique: true });
complianceRequirementSchema.index({ assessmentId: 1, status: 1, priority: 1 });
complianceRequirementSchema.index({ assessmentId: 1, category: 1 });
complianceRequirementSchema.index({ tenderId: 1, status: 1 });
complianceRequirementSchema.index({ owner: 1, reviewerStatus: 1 });

complianceRequirementSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    assessmentId: this.assessmentId?.toString?.() ?? String(this.assessmentId),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    dedupeKey: this.dedupeKey,
    requirementId: this.requirementId || '',
    sequence: this.sequence || 0,
    title: this.title,
    description: this.description || '',
    category: this.category,
    categoryLabel: this.categoryLabel || '',
    priority: this.priority,
    mandatory: Boolean(this.mandatory),
    sourceDocumentId: this.sourceDocumentId ? String(this.sourceDocumentId) : '',
    sourceDocumentName: this.sourceDocumentName || '',
    sourcePage: this.sourcePage,
    sectionReference: this.sectionReference || '',
    sourceText: this.sourceText,
    evaluationCriteria: this.evaluationCriteria || '',
    requiredEvidence: this.requiredEvidence || '',
    deadline: this.deadline || '',
    aiStatus: this.aiStatus,
    status: this.status,
    statusLabel: this.statusLabel || '',
    explanation: this.explanation || '',
    deterministicExplanation: this.deterministicExplanation || '',
    explanationSource: this.explanationSource || 'rules',
    confidence: this.confidence || 0,
    evidence: (this.evidence || []).map((row) => ({
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName || '',
      page: row.page || 0,
      text: row.text || '',
      source: row.source || 'tender',
      label: row.label || '',
    })),
    missingEvidence: this.missingEvidence || [],
    recommendedAction: this.recommendedAction || '',
    conflict: Boolean(this.conflict),
    conflictNote: this.conflictNote || '',
    reviewerStatus: this.reviewerStatus,
    reviewerComment: this.reviewerComment || '',
    reviewedBy: this.reviewedBy ? String(this.reviewedBy) : null,
    reviewedAt: this.reviewedAt,
    attachments: (this.attachments || []).map((row) => ({
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName || '',
      page: row.page,
      text: row.text || '',
      label: row.label || '',
      addedAt: row.addedAt,
    })),
    reviewHistory: (this.reviewHistory || []).map((row) => ({
      action: row.action,
      fromStatus: row.fromStatus,
      toStatus: row.toStatus,
      note: row.note,
      actorEmail: row.actorEmail,
      at: row.at,
    })),
    reassessmentRequested: Boolean(this.reassessmentRequested),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const ComplianceRequirement = mongoose.model(
  'ComplianceRequirement',
  complianceRequirementSchema
);
