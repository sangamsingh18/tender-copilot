import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { BidderProfile } from '../models/bidder-profile.model.js';
import {
  ComplianceAssessment,
  COMPLIANCE_ASSESSMENT_STATUSES,
  COMPLIANCE_CATEGORY_KEYS,
} from '../models/compliance-assessment.model.js';
import {
  ComplianceConfig,
  DEFAULT_COMPLIANCE_WEIGHTS,
} from '../models/compliance-config.model.js';
import {
  ComplianceRequirement,
  COMPLIANCE_PRIORITIES,
  REVIEWER_STATUSES,
} from '../models/compliance-requirement.model.js';
import { DocumentFile } from '../models/document.model.js';
import { DocumentIndex } from '../models/document-index.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { Requirement } from '../models/requirement.model.js';
import { Tender } from '../models/tender.model.js';
import { assertTenderAccess } from './document.service.js';
import { ragService } from './rag.service.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';
import { enumValue, optionalEnum, pagination } from '../utils/validate.js';

const inFlight = new Set();
const COMPLIANCE_STATUSES = [
  'compliant',
  'partially_compliant',
  'non_compliant',
  'needs_review',
  'not_verifiable',
];
const REVIEW_ACTIONS = ['approve', 'reject', 'set_status', 'comment', 'attach_evidence', 'request_reassessment'];
const SORT_FIELDS = {
  sequence: 'sequence',
  priority: 'priority',
  status: 'status',
  category: 'category',
  title: 'title',
  confidence: 'confidence',
  page: 'sourcePage',
};

function isObjectId(value) {
  return mongoose.isValidObjectId(value);
}

function clampNumber(value, low, high) {
  return Math.min(high, Math.max(low, Number(value) || 0));
}

function ownerIdOf(resource) {
  const owner = resource?.owner;
  return String(owner?._id ?? owner ?? '');
}

async function resolveTender(user, tenderId) {
  if (!isObjectId(tenderId)) throw httpError(400, 'Invalid tender id');
  const tender = await Tender.findById(tenderId).populate('owner', 'email displayName');
  if (!tender) throw httpError(404, 'Tender not found');
  const access = await assertTenderAccess(tender, user);
  return { tender, access };
}

async function assertAssessmentAccess(assessment, user) {
  const isOwner = String(assessment.owner) === String(user._id);
  if (!isOwner && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this compliance assessment');
  }
  return { isOwner, isAdmin: user.role === 'admin' && !isOwner };
}

async function indexedDocuments(tenderId) {
  const indexRows = await DocumentIndex.find({
    tenderId,
    status: 'indexed',
    chunkCount: { $gt: 0 },
  })
    .select('documentId documentName')
    .lean();
  if (!indexRows.length) return [];

  const ids = indexRows.map((row) => row.documentId);
  const documents = await DocumentFile.find({
    _id: { $in: ids },
    processingStatus: 'completed',
    extractionVersion: { $gt: 0 },
  })
    .select('originalName pageCount extractionVersion')
    .sort({ uploadedAt: 1 })
    .lean();

  return documents.map((document) => ({
    documentId: document._id,
    documentName: document.originalName,
    pageCount: document.pageCount || 0,
    extractionVersion: document.extractionVersion || 1,
  }));
}

async function loadPages(documents) {
  const pages = [];
  let characters = 0;
  let truncated = false;

  for (const document of documents) {
    if (characters >= env.compliance.maxPageChars) {
      truncated = true;
      break;
    }
    const rows = await DocumentPage.find({
      documentId: document.documentId,
      extractionVersion: document.extractionVersion,
    })
      .sort({ pageNumber: 1 })
      .select('pageNumber text')
      .lean();

    for (const row of rows) {
      const remaining = env.compliance.maxPageChars - characters;
      if (remaining <= 0) {
        truncated = true;
        break;
      }
      const text = String(row.text || '');
      if (!text.trim()) continue;
      const slice = text.length > remaining ? text.slice(0, remaining) : text;
      pages.push({
        documentId: String(document.documentId),
        pageNumber: row.pageNumber,
        text: slice,
      });
      characters += slice.length;
    }
  }
  return { pages, characters, truncated };
}

/** Latest extracted requirement set per document, joined with document names. */
async function loadRequirements(tenderId, documents) {
  const rows = await Requirement.find({ tenderId })
    .select(
      'documentId extractionVersion title description category mandatory sourcePage sourceText sectionTitle confidence'
    )
    .lean();
  if (!rows.length) return [];

  const latestByDocument = new Map();
  for (const row of rows) {
    const key = String(row.documentId);
    const version = Number(row.extractionVersion) || 1;
    if (!latestByDocument.has(key) || version > latestByDocument.get(key)) {
      latestByDocument.set(key, version);
    }
  }
  const names = new Map(documents.map((document) => [String(document.documentId), document.documentName]));

  return rows
    .filter((row) => latestByDocument.get(String(row.documentId)) === (Number(row.extractionVersion) || 1))
    .filter((row) => names.has(String(row.documentId)))
    .map((row) => ({
      id: String(row._id),
      title: row.title,
      description: row.description,
      documentId: String(row.documentId),
      documentName: names.get(String(row.documentId)) || 'Document',
      sourcePage: row.sourcePage,
      sourceText: row.sourceText,
      sectionTitle: row.sectionTitle || '',
      mandatory: row.mandatory || 'unspecified',
      confidence: row.confidence || 0,
    }))
    .slice(0, 500);
}

/**
 * Reviewer evidence attached to a previous assessment is carried forward by
 * requirement fingerprint so a re-assessment does not silently lose it.
 */
async function carryForwardEvidence(tenderId) {
  const previous = await ComplianceAssessment.findOne({
    tenderId,
    assessmentStatus: 'completed',
  }).sort({ analysisVersion: -1 });
  if (!previous) return [];
  const rows = await ComplianceRequirement.find({
    assessmentId: previous._id,
    'attachments.0': { $exists: true },
  })
    .select('dedupeKey attachments')
    .lean();
  return rows.map((row) => ({
    dedupeKey: row.dedupeKey,
    items: (row.attachments || []).slice(0, 5).map((item) => ({
      documentId: item.documentId ? String(item.documentId) : '',
      documentName: item.documentName || '',
      page: item.page || 0,
      text: item.text || '',
      label: item.label || '',
    })),
  }));
}

export async function getComplianceWeights() {
  const config = await ComplianceConfig.findOne({ key: 'global' }).lean();
  const weights = {};
  for (const key of ['mandatory', 'important', 'optional']) {
    const configured = Number(config?.weights?.[key]);
    weights[key] = Number.isFinite(configured) ? configured : DEFAULT_COMPLIANCE_WEIGHTS[key];
  }
  if (Object.values(weights).reduce((sum, value) => sum + value, 0) <= 0) {
    return { ...DEFAULT_COMPLIANCE_WEIGHTS };
  }
  return weights;
}

export async function updateComplianceWeights({ user, weights }) {
  if (!weights || typeof weights !== 'object') {
    throw httpError(400, 'weights must be an object with mandatory, important and optional values');
  }
  const normalised = {};
  for (const key of ['mandatory', 'important', 'optional']) {
    if (weights[key] === undefined) throw httpError(400, `weights.${key} is required`);
    const value = Number(weights[key]);
    if (!Number.isFinite(value) || value < 0 || value > 10) {
      throw httpError(400, `weights.${key} must be a number between 0 and 10`);
    }
    normalised[key] = Math.round(value * 100) / 100;
  }
  if (normalised.mandatory <= 0) {
    throw httpError(400, 'The mandatory requirement weight must be greater than 0');
  }

  const config = await ComplianceConfig.findOneAndUpdate(
    { key: 'global' },
    { $set: { weights: normalised, updatedBy: user._id } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  await logActivity({
    actor: user,
    action: 'compliance.weights_updated',
    entityType: 'compliance-config',
    entityId: config._id,
    description: `Compliance weights updated: ${JSON.stringify(normalised)}`,
  });

  return config.toPublicJSON();
}

export async function getComplianceConfig() {
  const [config, weights] = await Promise.all([
    ComplianceConfig.findOne({ key: 'global' }),
    getComplianceWeights(),
  ]);
  return {
    weights,
    defaults: DEFAULT_COMPLIANCE_WEIGHTS,
    priorities: COMPLIANCE_PRIORITIES,
    updatedAt: config?.updatedAt || null,
    updatedBy: config?.updatedBy ? String(config.updatedBy) : null,
  };
}

// ---------------------------------------------------------------------------
// Bidder profile
// ---------------------------------------------------------------------------

function cleanList(value, fields, max = 40) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw httpError(400, 'Bidder lists must be arrays');
  return value.slice(0, max).map((item) => {
    if (typeof item === 'string') return { [fields[0]]: String(item).slice(0, 200) };
    if (!item || typeof item !== 'object') throw httpError(400, 'Invalid bidder list item');
    const row = {};
    for (const field of fields) {
      if (item[field] === undefined || item[field] === null || item[field] === '') continue;
      row[field] = typeof item[field] === 'number' ? item[field] : String(item[field]).slice(0, 300);
    }
    if (!row[fields[0]]) throw httpError(400, `${fields[0]} is required for every list item`);
    return row;
  });
}

export async function getBidderProfile({ user, tenderId }) {
  const { tender } = await resolveTender(user, tenderId);
  const profile = await BidderProfile.findOne({ tenderId: tender._id });
  return {
    profile: profile ? profile.toPublicJSON() : null,
    tenderId: String(tender._id),
  };
}

export async function updateBidderProfile({ user, tenderId, body }) {
  const { tender } = await resolveTender(user, tenderId);
  const update = {};
  const stringFields = { companyName: 300, registrationNumber: 120, taxId: 120, notes: 2000, currency: 8 };
  for (const [field, max] of Object.entries(stringFields)) {
    if (body?.[field] === undefined || body[field] === null) continue;
    update[field] = String(body[field]).trim().slice(0, max);
  }
  for (const field of ['yearsExperience', 'annualTurnover', 'workforce']) {
    if (body?.[field] === undefined) continue;
    if (body[field] === null || body[field] === '') {
      update[field] = null;
      continue;
    }
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < 0) {
      throw httpError(400, `${field} must be a non-negative number`);
    }
    update[field] = value;
  }
  if (body?.acceptsTenderTerms !== undefined) {
    update.acceptsTenderTerms = Boolean(body.acceptsTenderTerms);
  }
  const lists = {
    certifications: ['name', 'issuer', 'validUntil'],
    licences: ['name', 'authority', 'validUntil'],
    keyPersonnel: ['role', 'count', 'qualification'],
    equipment: ['name', 'quantity', 'owned'],
    documents: ['name', 'reference'],
  };
  for (const [field, fields] of Object.entries(lists)) {
    const cleaned = cleanList(body?.[field], fields);
    if (cleaned !== undefined) update[field] = cleaned;
  }

  const profile = await BidderProfile.findOneAndUpdate(
    { tenderId: tender._id },
    { $set: { ...update, owner: tender.owner?._id ?? tender.owner }, $setOnInsert: { tenderId: tender._id } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  await logActivity({
    actor: user,
    action: 'compliance.bidder_profile_updated',
    entityType: 'tender',
    entityId: tender._id,
    description: `Bidder profile updated for "${tender.title}"`,
  });

  return profile.toPublicJSON();
}

// ---------------------------------------------------------------------------
// Assessment lifecycle
// ---------------------------------------------------------------------------

export async function startAssessment({ user, tenderId }) {
  const { tender, access } = await resolveTender(user, tenderId);
  const key = String(tender._id);

  // Synchronous claim before any await prevents two concurrent runs.
  if (inFlight.has(key)) {
    throw httpError(409, 'A compliance assessment is already running for this tender');
  }
  inFlight.add(key);

  let assessment;
  try {
    const active = await ComplianceAssessment.findOne({
      tenderId: tender._id,
      assessmentStatus: { $in: ['queued', 'running'] },
    }).select('_id');
    if (active) {
      throw httpError(409, 'A compliance assessment is already running for this tender', {
        assessmentId: active._id.toString(),
      });
    }

    const documents = await indexedDocuments(tender._id);
    if (!documents.length) {
      throw httpError(
        409,
        'No indexed documents are available for this tender. Index at least one completed document, then run the compliance assessment.'
      );
    }

    const requirements = await loadRequirements(tender._id, documents);
    if (!requirements.length) {
      throw httpError(
        409,
        'No extracted tender requirements are available. Reprocess the tender documents so requirements are extracted, then retry.'
      );
    }

    const existing = await ComplianceAssessment.find({ tenderId: tender._id })
      .sort({ analysisVersion: -1 })
      .select('_id analysisVersion')
      .lean();
    if (existing.length >= env.compliance.maxVersions) {
      const stale = existing.slice(env.compliance.maxVersions - 1);
      if (stale.length) {
        await ComplianceRequirement.deleteMany({ assessmentId: { $in: stale.map((row) => row._id) } });
        await ComplianceAssessment.deleteMany({ _id: { $in: stale.map((row) => row._id) } });
      }
    }

    const nextVersion = (existing[0]?.analysisVersion || 0) + 1;

    assessment = await ComplianceAssessment.create({
      tenderId: tender._id,
      owner: tender.owner?._id ?? tender.owner,
      requestedBy: user._id,
      requestedByAdmin: Boolean(access.isAdmin),
      assessmentStatus: 'queued',
      progress: 'queued',
      analysisVersion: nextVersion,
      documents: documents.map((document) => ({
        documentId: document.documentId,
        documentName: document.documentName,
        pageCount: document.pageCount,
        extractionVersion: document.extractionVersion,
      })),
      documentIds: documents.map((document) => document.documentId),
    });
  } catch (err) {
    inFlight.delete(key);
    throw err;
  }

  setImmediate(() => {
    runAssessment(assessment._id)
      .catch((err) => console.error('[compliance] unexpected assessment failure', err))
      .finally(() => inFlight.delete(key));
  });

  await logActivity({
    actor: user,
    action: 'compliance.assessment_started',
    entityType: 'tender',
    entityId: tender._id,
    description: `Compliance assessment v${assessment.analysisVersion} started for "${tender.title}"`,
  });

  return assessment;
}

function mapRequirementRow(requirement, assessment, documentIds) {
  const category = COMPLIANCE_CATEGORY_KEYS.includes(requirement.category)
    ? requirement.category
    : 'other';
  const status = COMPLIANCE_STATUSES.includes(requirement.status)
    ? requirement.status
    : 'needs_review';
  const priority = COMPLIANCE_PRIORITIES.includes(requirement.priority)
    ? requirement.priority
    : 'mandatory';
  const sourceDocumentId = String(requirement.sourceDocumentId || '');
  if (!isObjectId(sourceDocumentId) || !documentIds.has(sourceDocumentId)) return null;

  return {
    assessmentId: assessment._id,
    tenderId: assessment.tenderId,
    owner: assessment.owner,
    dedupeKey: String(requirement.dedupeKey || '').slice(0, 320),
    requirementId: String(requirement.id || requirement.requirementId || '').slice(0, 40),
    sequence: Number(requirement.sequence) || 0,
    title: String(requirement.title || 'Tender requirement').slice(0, 400),
    description: String(requirement.description || '').slice(0, 4000),
    category,
    categoryLabel: String(requirement.categoryLabel || '').slice(0, 120),
    priority,
    mandatory: priority === 'mandatory',
    sourceDocumentId,
    sourceDocumentName: String(requirement.sourceDocumentName || 'Document').slice(0, 300),
    sourcePage: Math.max(1, Math.round(Number(requirement.sourcePage) || 1)),
    sectionReference: String(requirement.sectionReference || '').slice(0, 300),
    sourceText: String(requirement.sourceText || '').slice(0, 4000),
    evaluationCriteria: String(requirement.evaluationCriteria || '').slice(0, 2000),
    requiredEvidence: String(requirement.requiredEvidence || '').slice(0, 2000),
    deadline: String(requirement.deadline || '').slice(0, 200),
    aiStatus: status,
    status,
    statusLabel: String(requirement.statusLabel || '').slice(0, 60),
    explanation: String(requirement.explanation || '').slice(0, 3000),
    deterministicExplanation: String(requirement.deterministicExplanation || '').slice(0, 3000),
    explanationSource: requirement.explanationSource === 'llm' ? 'llm' : 'rules',
    confidence: clampNumber(requirement.confidence, 0, 1),
    evidence: (Array.isArray(requirement.evidence) ? requirement.evidence : [])
      .slice(0, 6)
      .map((item) => ({
        documentId: isObjectId(item.documentId) ? item.documentId : null,
        documentName: String(item.documentName || '').slice(0, 300),
        page: Math.max(0, Math.round(Number(item.page) || 0)),
        text: String(item.text || '').slice(0, 4000),
        source: ['tender', 'bidder-profile', 'attachment'].includes(item.source)
          ? item.source
          : 'tender',
        label: String(item.label || '').slice(0, 300),
      }))
      .filter((item) => item.source !== 'tender' || item.documentId),
    missingEvidence: (Array.isArray(requirement.missingEvidence) ? requirement.missingEvidence : [])
      .slice(0, 8)
      .map((item) => String(item).slice(0, 400)),
    recommendedAction: String(requirement.recommendedAction || '').slice(0, 1000),
    conflict: Boolean(requirement.conflict),
    conflictNote: String(requirement.conflictNote || '').slice(0, 1000),
    reviewerStatus: 'pending',
    reviewHistory: [],
    attachments: [],
  };
}

async function runAssessment(assessmentId) {
  const assessment = await ComplianceAssessment.findById(assessmentId);
  if (!assessment) return;

  const tender = await Tender.findById(assessment.tenderId).lean();
  if (!tender) {
    assessment.assessmentStatus = 'failed';
    assessment.errorMessage = 'The tender no longer exists.';
    assessment.completedAt = new Date();
    await assessment.save();
    return;
  }

  assessment.assessmentStatus = 'running';
  assessment.progress = 'collecting-requirements';
  assessment.startedAt = new Date();
  assessment.completedAt = null;
  assessment.errorMessage = '';
  assessment.attempts += 1;
  await assessment.save();

  try {
    const documents = await indexedDocuments(tender._id);
    if (!documents.length) {
      throw Object.assign(
        new Error('No indexed documents are available for this tender. Index a document and retry.'),
        { status: 409 }
      );
    }

    assessment.progress = 'loading-requirements';
    await assessment.save();
    const requirements = await loadRequirements(tender._id, documents);
    if (!requirements.length) {
      throw Object.assign(
        new Error('No extracted tender requirements were found. Reprocess the documents and retry.'),
        { status: 409 }
      );
    }

    assessment.progress = 'loading-pages';
    await assessment.save();
    const { pages, truncated } = await loadPages(documents);

    const [bidder, weights, attachments] = await Promise.all([
      BidderProfile.findOne({ tenderId: tender._id }).lean(),
      getComplianceWeights(),
      carryForwardEvidence(tender._id),
    ]);

    assessment.progress = 'evaluating';
    await assessment.save();

    const started = Date.now();
    const result = await ragService.analyzeCompliance({
      owner: ownerIdOf(tender),
      tenderId: String(tender._id),
      analysisVersion: assessment.analysisVersion,
      tender: {
        title: tender.title || '',
        referenceNumber: tender.referenceNumber || '',
        buyer: tender.buyer || '',
        category: tender.category || '',
        estimatedValue: tender.estimatedValue || 0,
        currency: tender.currency || 'USD',
        submissionDeadline: tender.submissionDeadline ? new Date(tender.submissionDeadline).toISOString() : null,
      },
      documents: documents.map((document) => ({
        documentId: String(document.documentId),
        documentName: document.documentName,
        pageCount: document.pageCount,
        extractionVersion: document.extractionVersion,
      })),
      pages,
      requirements,
      bidder: bidder
        ? {
            companyName: bidder.companyName || '',
            registrationNumber: bidder.registrationNumber || '',
            taxId: bidder.taxId || '',
            yearsExperience: bidder.yearsExperience ?? null,
            annualTurnover: bidder.annualTurnover ?? null,
            currency: bidder.currency || '',
            workforce: bidder.workforce ?? null,
            certifications: bidder.certifications || [],
            licences: bidder.licences || [],
            keyPersonnel: bidder.keyPersonnel || [],
            equipment: bidder.equipment || [],
            documents: bidder.documents || [],
            acceptsTenderTerms: Boolean(bidder.acceptsTenderTerms),
          }
        : {},
      attachments,
      weights,
    });

    const documentIds = new Set(documents.map((document) => String(document.documentId)));
    const mapped = [];
    for (const requirement of result.requirements || []) {
      const row = mapRequirementRow(requirement, assessment, documentIds);
      if (row) mapped.push(row);
    }
    if (!mapped.length) {
      throw new Error('The compliance engine returned no verifiable requirement rows.');
    }

    const deduped = new Map();
    for (const row of mapped) {
      if (!deduped.has(row.dedupeKey)) deduped.set(row.dedupeKey, row);
    }
    const rows = Array.from(deduped.values());

    await ComplianceRequirement.deleteMany({ assessmentId: assessment._id });
    await ComplianceRequirement.insertMany(rows, { ordered: false });

    const summary = result.summary || {};
    const totals = summary.totals || {};
    const counts = {
      total: rows.length,
      compliant: rows.filter((row) => row.status === 'compliant').length,
      partiallyCompliant: rows.filter((row) => row.status === 'partially_compliant').length,
      nonCompliant: rows.filter((row) => row.status === 'non_compliant').length,
      needsReview: rows.filter((row) => row.status === 'needs_review').length,
      notVerifiable: rows.filter((row) => row.status === 'not_verifiable').length,
      mandatory: rows.filter((row) => row.mandatory).length,
      optional: rows.filter((row) => row.priority === 'optional').length,
      missingEvidence: rows.filter((row) => row.missingEvidence.length).length,
      reviewed: 0,
    };

    assessment.assessmentStatus = 'completed';
    assessment.progress = 'completed';
    assessment.evaluationMode = result.evaluationMode === 'hybrid' ? 'hybrid' : 'rules';
    assessment.overallCompliance = clampNumber(summary.overall?.score, 0, 100);
    assessment.overallLabel = String(summary.overall?.label || '').slice(0, 80);
    assessment.mandatoryCompliance = clampNumber(summary.mandatoryScore, 0, 100);
    assessment.optionalCompliance = clampNumber(summary.optionalScore, 0, 100);
    assessment.eligibility = {
      status: ['eligible', 'not_eligible', 'incomplete_evidence'].includes(summary.eligibility?.status)
        ? summary.eligibility.status
        : 'incomplete_evidence',
      label: String(summary.eligibility?.label || '').slice(0, 120),
      eligible: Boolean(summary.eligibility?.eligible),
      blockingCount: Number(summary.eligibility?.blockingCount) || 0,
      reasons: (summary.eligibility?.reasons || []).slice(0, 10).map((row) => ({
        requirementId: String(row.requirementId || '').slice(0, 80),
        title: String(row.title || '').slice(0, 400),
        status: String(row.status || ''),
        statusLabel: String(row.statusLabel || '').slice(0, 60),
        reason: String(row.reason || '').slice(0, 500),
      })),
    };
    assessment.totals = counts;
    assessment.categoryScores = (result.categories || []).map((row) => ({
      key: COMPLIANCE_CATEGORY_KEYS.includes(row.key) ? row.key : 'other',
      label: String(row.label || '').slice(0, 120),
      group: String(row.group || 'Other').slice(0, 80),
      weight: clampNumber(row.weight, 0, 1),
      total: Number(row.total) || 0,
      mandatory: Number(row.mandatory) || 0,
      blocking: Number(row.blocking) || 0,
      score: clampNumber(row.score, 0, 100),
      level: String(row.level || 'low').slice(0, 20),
    }));
    assessment.executiveSummary = String(result.executiveSummary || '').slice(0, 6000);
    assessment.recommendedActions = Array.isArray(result.recommendedActions)
      ? result.recommendedActions.slice(0, 15)
      : [];
    assessment.conflicts = Array.isArray(result.conflicts) ? result.conflicts.slice(0, 20) : [];
    assessment.scoring = result.scoring || {};
    assessment.llm = result.llm || {};
    assessment.statistics = {
      ...(result.stats || {}),
      pagesSent: pages.length,
      pagesTruncated: truncated,
      totalsFromEngine: totals,
      documentsAvailable: documents.length,
      bidderProfileProvided: Boolean(bidder),
    };
    assessment.durationMs = Date.now() - started;
    assessment.completedAt = new Date();
    await assessment.save();

    await logActivity({
      actor: null,
      action: 'compliance.assessment_completed',
      entityType: 'tender',
      entityId: assessment.tenderId,
      description: `Compliance assessment v${assessment.analysisVersion} completed: ${rows.length} requirement(s), ${assessment.overallCompliance}% overall, ${assessment.mandatoryCompliance}% mandatory`,
    });
  } catch (err) {
    assessment.assessmentStatus = 'failed';
    assessment.progress = 'failed';
    assessment.errorMessage = String(err.message || 'Compliance assessment failed').slice(0, 1000);
    assessment.completedAt = new Date();
    await assessment.save().catch(() => undefined);
    await logActivity({
      actor: null,
      action: 'compliance.assessment_failed',
      entityType: 'tender',
      entityId: assessment.tenderId,
      description: `Compliance assessment v${assessment.analysisVersion} failed: ${String(err.message).slice(0, 300)}`,
    }).catch(() => undefined);
    console.warn(`[compliance] assessment ${assessment._id} failed: ${err.message}`);
  }
}

export async function getLatestAssessment({ user, tenderId, version }) {
  const { tender } = await resolveTender(user, tenderId);
  const documents = await indexedDocuments(tender._id);
  const requirements = documents.length ? await loadRequirements(tender._id, documents) : [];

  const filter = { tenderId: tender._id };
  if (version) {
    const parsed = Number(version);
    if (!Number.isFinite(parsed) || parsed < 1) throw httpError(400, 'version must be a positive number');
    filter.analysisVersion = parsed;
  }

  const assessment = await ComplianceAssessment.findOne(filter).sort({ analysisVersion: -1 });
  if (!assessment) {
    return {
      assessment: null,
      requirements: [],
      canAssess: documents.length > 0 && requirements.length > 0,
      indexedDocuments: documents.length,
      extractedRequirements: requirements.length,
    };
  }

  const rows = await ComplianceRequirement.find({ assessmentId: assessment._id })
    .sort({ sequence: 1 })
    .limit(1000);

  return {
    assessment: assessment.toPublicJSON(),
    requirements: rows.map((row) => row.toPublicJSON()),
    canAssess: documents.length > 0 && requirements.length > 0,
    indexedDocuments: documents.length,
    extractedRequirements: requirements.length,
  };
}

export async function getAssessmentHistory({ user, tenderId, page = 1, limit = 20 }) {
  const { tender } = await resolveTender(user, tenderId);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);

  const [items, total] = await Promise.all([
    ComplianceAssessment.find({ tenderId: tender._id })
      .sort({ analysisVersion: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
    ComplianceAssessment.countDocuments({ tenderId: tender._id }),
  ]);

  return {
    items: items.map((assessment) => assessment.toPublicJSON()),
    total,
    page: safePage,
    limit: safeLimit,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function getAssessment({ user, assessmentId }) {
  if (!isObjectId(assessmentId)) throw httpError(400, 'Invalid assessment id');
  const assessment = await ComplianceAssessment.findById(assessmentId);
  if (!assessment) throw httpError(404, 'Compliance assessment not found');
  await assertAssessmentAccess(assessment, user);

  const [requirements, tender] = await Promise.all([
    ComplianceRequirement.find({ assessmentId: assessment._id }).sort({ sequence: 1 }).limit(1000),
    Tender.findById(assessment.tenderId)
      .select('title referenceNumber buyer estimatedValue currency submissionDeadline status')
      .lean(),
  ]);

  return {
    assessment: assessment.toPublicJSON(),
    tender: tender
      ? {
          id: String(tender._id),
          title: tender.title,
          referenceNumber: tender.referenceNumber,
          buyer: tender.buyer,
          estimatedValue: tender.estimatedValue,
          currency: tender.currency,
          submissionDeadline: tender.submissionDeadline,
          status: tender.status,
        }
      : null,
    requirements: requirements.map((row) => row.toPublicJSON()),
  };
}

function buildRequirementFilter(query) {
  const filter = {};
  const status = optionalEnum(query.status, 'status', COMPLIANCE_STATUSES);
  const category = optionalEnum(query.category, 'category', COMPLIANCE_CATEGORY_KEYS);
  const priority = optionalEnum(query.priority, 'priority', COMPLIANCE_PRIORITIES);
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (priority) filter.priority = priority;
  if (query.mandatory === 'true') filter.mandatory = true;
  if (query.mandatory === 'false') filter.mandatory = false;
  if (query.reviewerStatus) {
    const reviewerStatus = enumValue(query.reviewerStatus, 'reviewerStatus', REVIEWER_STATUSES);
    filter.reviewerStatus = reviewerStatus;
  }
  if (query.documentId) {
    if (!isObjectId(query.documentId)) throw httpError(400, 'Invalid documentId');
    filter.sourceDocumentId = query.documentId;
  }
  if (query.search) {
    const term = String(query.search).trim().slice(0, 120);
    filter.$or = [
      { title: new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      { sourceText: new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
    ];
  }
  return filter;
}

export async function listAssessmentRequirements({ user, assessmentId, query = {} }) {
  if (!isObjectId(assessmentId)) throw httpError(400, 'Invalid assessment id');
  const assessment = await ComplianceAssessment.findById(assessmentId).select('owner tenderId');
  if (!assessment) throw httpError(404, 'Compliance assessment not found');
  await assertAssessmentAccess(assessment, user);

  const { page, limit, skip } = pagination(query);
  const filter = { assessmentId: assessment._id, ...buildRequirementFilter(query) };
  const sortKey = SORT_FIELDS[query.sort] || 'sequence';
  const direction = String(query.order || 'asc').toLowerCase() === 'desc' ? -1 : 1;

  const [items, total, statusCounts] = await Promise.all([
    ComplianceRequirement.find(filter).sort({ [sortKey]: direction, sequence: 1 }).skip(skip).limit(limit),
    ComplianceRequirement.countDocuments(filter),
    ComplianceRequirement.aggregate([
      { $match: { assessmentId: assessment._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const counts = Object.fromEntries(COMPLIANCE_STATUSES.map((key) => [key, 0]));
  for (const row of statusCounts) {
    if (row._id in counts) counts[row._id] = row.count;
  }

  return {
    assessmentId: assessment._id.toString(),
    items: items.map((row) => row.toPublicJSON()),
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
    counts,
  };
}

/** Full matrix for the current version: every row plus category/status rollups. */
export async function getComplianceMatrix({ user, assessmentId }) {
  const rows = await listAssessmentRequirements({
    user,
    assessmentId,
    query: { page: 1, limit: 100 },
  });
  const all = await ComplianceRequirement.find({ assessmentId: rows.assessmentId })
    .sort({ sequence: 1 })
    .limit(1000);

  const byCategory = new Map();
  const byPriority = new Map();
  const byStatus = new Map();
  for (const row of all) {
    const category = byCategory.get(row.category) || { category: row.category, total: 0, compliant: 0 };
    category.total += 1;
    if (row.status === 'compliant') category.compliant += 1;
    byCategory.set(row.category, category);
    byPriority.set(row.priority, (byPriority.get(row.priority) || 0) + 1);
    byStatus.set(row.status, (byStatus.get(row.status) || 0) + 1);
  }

  return {
    assessmentId: rows.assessmentId,
    columns: [
      'Requirement ID',
      'Requirement',
      'Category',
      'Priority',
      'Mandatory / Optional',
      'Compliance Status',
      'Evidence Available',
      'Source Document',
      'Page Citation',
      'Confidence',
      'Recommended Action',
      'Reviewer Status',
    ],
    items: all.map((row) => row.toPublicJSON()),
    total: all.length,
    byCategory: Array.from(byCategory.values()),
    byPriority: Object.fromEntries(byPriority),
    byStatus: Object.fromEntries(byStatus),
  };
}

// ---------------------------------------------------------------------------
// Review workflow
// ---------------------------------------------------------------------------

function pushHistory(requirement, { action, fromStatus, toStatus, note, user }) {
  requirement.reviewHistory.push({
    action,
    fromStatus: fromStatus || '',
    toStatus: toStatus || '',
    note: note || '',
    actor: user._id,
    actorEmail: user.email || '',
    at: new Date(),
  });
}

export async function reviewRequirement({ user, requirementId, body }) {
  if (!isObjectId(requirementId)) throw httpError(400, 'Invalid compliance requirement id');
  const requirement = await ComplianceRequirement.findById(requirementId);
  if (!requirement) throw httpError(404, 'Compliance requirement not found');

  const isOwner = String(requirement.owner) === String(user._id);
  if (!isOwner && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this compliance requirement');
  }

  const action = enumValue(body?.action, 'action', REVIEW_ACTIONS);
  const note = body?.note === undefined || body?.note === null ? '' : String(body.note).slice(0, 2000);
  const fromStatus = requirement.status;

  if (action === 'approve') {
    requirement.reviewerStatus = 'approved';
    requirement.reviewerComment = note || requirement.reviewerComment;
    pushHistory(requirement, { action, fromStatus, toStatus: requirement.status, note, user });
  } else if (action === 'reject') {
    if (!note) throw httpError(400, 'A rejection requires a note explaining why the finding is rejected');
    requirement.reviewerStatus = 'rejected';
    requirement.status = 'needs_review';
    requirement.statusLabel = 'Needs review';
    requirement.reviewerComment = note;
    pushHistory(requirement, { action, fromStatus, toStatus: requirement.status, note, user });
  } else if (action === 'set_status') {
    const status = enumValue(body?.status, 'status', COMPLIANCE_STATUSES);
    requirement.reviewerStatus = 'overridden';
    requirement.status = status;
    const labels = {
      compliant: 'Compliant',
      partially_compliant: 'Partially compliant',
      non_compliant: 'Non-compliant',
      needs_review: 'Needs review',
      not_verifiable: 'Not verifiable',
    };
    requirement.statusLabel = labels[status];
    requirement.reviewerComment = note || requirement.reviewerComment;
    pushHistory(requirement, { action, fromStatus, toStatus: status, note, user });
  } else if (action === 'comment') {
    if (!note) throw httpError(400, 'A comment is required');
    requirement.reviewerComment = note;
    pushHistory(requirement, { action, fromStatus, toStatus: requirement.status, note, user });
  } else if (action === 'attach_evidence') {
    const evidence = body?.evidence || {};
    const documentId = String(evidence.documentId || '');
    const page = Number(evidence.page);
    const text = String(evidence.text || '').trim();
    if (!isObjectId(documentId)) throw httpError(400, 'evidence.documentId is required');
    if (!Number.isFinite(page) || page < 1) throw httpError(400, 'evidence.page must be a positive number');
    if (text.length < 15) throw httpError(400, 'evidence.text must quote at least 15 characters');

    const document = await DocumentFile.findOne({ _id: documentId, tenderId: requirement.tenderId })
      .select('originalName pageCount extractionVersion')
      .lean();
    if (!document) throw httpError(404, 'The evidence document does not belong to this tender');
    if (page > (document.pageCount || 0)) {
      throw httpError(400, `This document only has ${document.pageCount || 0} page(s)`);
    }
    const pageRow = await DocumentPage.findOne({
      documentId,
      extractionVersion: document.extractionVersion,
      pageNumber: page,
    })
      .select('text')
      .lean();
    if (!pageRow) throw httpError(404, 'The cited page does not exist for this document');
    const normalise = (value) => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!normalise(pageRow.text).includes(normalise(text))) {
      throw httpError(
        400,
        'The quoted evidence does not appear on the cited page. Copy the exact text from that page.'
      );
    }

    requirement.attachments.push({
      documentId,
      documentName: document.originalName,
      page: Math.round(page),
      text: text.slice(0, 4000),
      label: String(evidence.label || 'Reviewer evidence').slice(0, 300),
      addedBy: user._id,
      addedAt: new Date(),
    });
    requirement.reviewerStatus = 'evidence_added';
    requirement.reviewerComment = note || requirement.reviewerComment;
    pushHistory(requirement, {
      action,
      fromStatus,
      toStatus: requirement.status,
      note: note || `Evidence attached: ${document.originalName} p. ${page}`,
      user,
    });
  } else if (action === 'request_reassessment') {
    requirement.reassessmentRequested = true;
    requirement.reviewerComment = note || requirement.reviewerComment;
    pushHistory(requirement, { action, fromStatus, toStatus: requirement.status, note, user });
  }

  requirement.reviewedBy = user._id;
  requirement.reviewedAt = new Date();
  await requirement.save();

  const reviewed = await ComplianceRequirement.countDocuments({
    assessmentId: requirement.assessmentId,
    reviewerStatus: { $ne: 'pending' },
  });
  await ComplianceAssessment.updateOne(
    { _id: requirement.assessmentId },
    { $set: { 'totals.reviewed': reviewed } }
  );

  await logActivity({
    actor: user,
    action: `compliance.${action}`,
    entityType: 'compliance-requirement',
    entityId: requirement._id,
    description: `Compliance requirement "${requirement.title}" — ${action}${
      requirement.status !== fromStatus ? ` (${fromStatus} -> ${requirement.status})` : ''
    }`,
    req: null,
  });

  return requirement;
}

export async function retryAssessment({ user, assessmentId }) {
  if (!isObjectId(assessmentId)) throw httpError(400, 'Invalid assessment id');
  const assessment = await ComplianceAssessment.findById(assessmentId);
  if (!assessment) throw httpError(404, 'Compliance assessment not found');
  await assertAssessmentAccess(assessment, user);

  if (assessment.assessmentStatus !== 'failed') {
    throw httpError(409, 'Only a failed assessment can be retried');
  }
  const key = String(assessment.tenderId);
  if (inFlight.has(key)) {
    throw httpError(409, 'A compliance assessment is already running for this tender');
  }

  assessment.assessmentStatus = 'queued';
  assessment.progress = 'queued';
  assessment.errorMessage = '';
  assessment.startedAt = null;
  assessment.completedAt = null;
  await assessment.save();

  inFlight.add(key);
  setImmediate(() => {
    runAssessment(assessment._id)
      .catch((err) => console.error('[compliance] retry failed', err))
      .finally(() => inFlight.delete(key));
  });

  await logActivity({
    actor: user,
    action: 'compliance.assessment_retried',
    entityType: 'compliance-assessment',
    entityId: assessment._id,
    description: `Compliance assessment v${assessment.analysisVersion} retried`,
  });

  return assessment;
}

export async function reassess({ user, assessmentId }) {
  if (!isObjectId(assessmentId)) throw httpError(400, 'Invalid assessment id');
  const assessment = await ComplianceAssessment.findById(assessmentId).select('tenderId owner');
  if (!assessment) throw httpError(404, 'Compliance assessment not found');
  await assertAssessmentAccess(assessment, user);
  return startAssessment({ user, tenderId: String(assessment.tenderId) });
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

export async function getAssessmentReport({ user, assessmentId }) {
  const { assessment, tender, requirements } = await getAssessment({ user, assessmentId });
  if (assessment.assessmentStatus !== 'completed') {
    throw httpError(409, 'The compliance assessment has not completed yet');
  }

  const groups = new Map();
  for (const row of requirements) {
    const key = row.category;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        label: row.categoryLabel || key,
        total: 0,
        compliant: 0,
        requirements: [],
      });
    }
    const group = groups.get(key);
    group.total += 1;
    if (row.status === 'compliant') group.compliant += 1;
    group.requirements.push(row);
  }

  const sources = [];
  const seen = new Set();
  for (const row of requirements) {
    const key = `${row.sourceDocumentId}:${row.sourcePage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({
      documentId: row.sourceDocumentId,
      documentName: row.sourceDocumentName,
      page: row.sourcePage,
      section: row.sectionReference,
      excerpt: (row.sourceText || '').slice(0, 300),
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    analysisVersion: assessment.analysisVersion,
    evaluationMode: assessment.evaluationMode,
    disclaimer:
      'This compliance matrix is an automated comparison of the tender requirements against the bidder information recorded in this workspace. It is not legal advice and does not replace review by qualified advisers. Verify every status against the cited page and the bidder source documents before submitting a bid.',
    tender,
    assessment,
    summary: {
      overall: { score: assessment.overallCompliance, label: assessment.overallLabel },
      mandatoryScore: assessment.mandatoryCompliance,
      optionalScore: assessment.optionalCompliance,
      totals: assessment.totals,
      eligibility: assessment.eligibility,
      categories: assessment.categoryScores,
    },
    executiveSummary: assessment.executiveSummary,
    sections: Array.from(groups.values()),
    recommendedActions: assessment.recommendedActions,
    conflicts: assessment.conflicts,
    requirements,
    sources,
    scoring: assessment.scoring,
    statistics: assessment.statistics,
  };
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function complianceAdminOverview() {
  const latestByTender = await ComplianceAssessment.aggregate([
    { $match: { assessmentStatus: 'completed' } },
    { $sort: { analysisVersion: -1 } },
    { $group: { _id: '$tenderId', doc: { $first: '$$ROOT' } } },
    { $replaceRoot: { newRoot: '$doc' } },
    { $sort: { createdAt: -1 } },
  ]);

  const latestIds = latestByTender.map((row) => row._id);

  const [statusCounts, categoryStats, recent, failed, requirementTotals, tenderCount] = await Promise.all([
    ComplianceAssessment.aggregate([{ $group: { _id: '$assessmentStatus', count: { $sum: 1 } } }]),
    ComplianceRequirement.aggregate([
      { $match: { assessmentId: { $in: latestIds } } },
      {
        $group: {
          _id: '$category',
          total: { $sum: 1 },
          compliant: { $sum: { $cond: [{ $eq: ['$status', 'compliant'] }, 1, 0] } },
          nonCompliant: { $sum: { $cond: [{ $eq: ['$status', 'non_compliant'] }, 1, 0] } },
          notVerifiable: { $sum: { $cond: [{ $eq: ['$status', 'not_verifiable'] }, 1, 0] } },
          needsReview: { $sum: { $cond: [{ $eq: ['$status', 'needs_review'] }, 1, 0] } },
        },
      },
      { $sort: { total: -1 } },
    ]),
    ComplianceAssessment.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('tenderId', 'title referenceNumber')
      .select('tenderId overallCompliance mandatoryCompliance eligibility analysisVersion assessmentStatus createdAt completedAt totals')
      .lean(),
    ComplianceAssessment.find({ assessmentStatus: 'failed' })
      .sort({ updatedAt: -1 })
      .limit(8)
      .populate('tenderId', 'title referenceNumber')
      .select('tenderId analysisVersion attempts errorMessage updatedAt')
      .lean(),
    ComplianceRequirement.aggregate([
      { $match: { assessmentId: { $in: latestIds } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          needsReview: { $sum: { $cond: [{ $eq: ['$status', 'needs_review'] }, 1, 0] } },
          notVerifiable: { $sum: { $cond: [{ $eq: ['$status', 'not_verifiable'] }, 1, 0] } },
          reviewed: { $sum: { $cond: [{ $ne: ['$reviewerStatus', 'pending'] }, 1, 0] } },
        },
      },
    ]),
    Tender.countDocuments(),
  ]);

  const status = { queued: 0, running: 0, completed: 0, failed: 0 };
  for (const row of statusCounts) {
    if (row._id in status) status[row._id] = row.count;
  }

  let scoreSum = 0;
  let fullyCompliant = 0;
  let partiallyCompliant = 0;
  let nonCompliant = 0;
  let requiringReview = 0;
  for (const row of latestByTender) {
    scoreSum += Number(row.overallCompliance) || 0;
    if (row.eligibility?.status === 'eligible') fullyCompliant += 1;
    else if ((row.totals?.nonCompliant || 0) > 0) nonCompliant += 1;
    else partiallyCompliant += 1;
    if ((row.totals?.needsReview || 0) > 0 || row.eligibility?.status === 'incomplete_evidence') {
      requiringReview += 1;
    }
  }

  const totals = requirementTotals[0] || {};

  return {
    assessments: {
      total: Object.values(status).reduce((sum, value) => sum + value, 0),
      byStatus: status,
      assessedTenders: latestByTender.length,
      totalTenders: tenderCount,
      averageCompliance: latestByTender.length ? Math.round(scoreSum / latestByTender.length) : 0,
      fullyCompliant,
      partiallyCompliant,
      nonCompliant,
      requiringReview,
      totalRequirements: totals.total || 0,
      needsReviewRequirements: totals.needsReview || 0,
      notVerifiableRequirements: totals.notVerifiable || 0,
      reviewedRequirements: totals.reviewed || 0,
    },
    categoryStats: categoryStats.map((row) => ({
      category: row._id,
      total: row.total,
      compliant: row.compliant,
      nonCompliant: row.nonCompliant,
      notVerifiable: row.notVerifiable,
      needsReview: row.needsReview,
      complianceRate: row.total ? Math.round((100 * row.compliant) / row.total) : 0,
    })),
    recent: recent.map((row) => ({
      id: String(row._id),
      tenderId: row.tenderId?._id ? String(row.tenderId._id) : String(row.tenderId || ''),
      tenderTitle: row.tenderId?.title || 'Deleted tender',
      referenceNumber: row.tenderId?.referenceNumber || '',
      overallCompliance: row.overallCompliance || 0,
      mandatoryCompliance: row.mandatoryCompliance || 0,
      eligibility: row.eligibility?.status || 'incomplete_evidence',
      analysisVersion: row.analysisVersion,
      assessmentStatus: row.assessmentStatus,
      totals: row.totals || {},
      createdAt: row.createdAt,
      completedAt: row.completedAt,
    })),
    failedJobs: failed.map((row) => ({
      id: String(row._id),
      tenderId: row.tenderId?._id ? String(row.tenderId._id) : String(row.tenderId || ''),
      tenderTitle: row.tenderId?.title || 'Deleted tender',
      analysisVersion: row.analysisVersion,
      attempts: row.attempts || 0,
      errorMessage: row.errorMessage || 'Unknown assessment error',
      updatedAt: row.updatedAt,
    })),
  };
}

export async function removeTenderComplianceData(tenderId) {
  await ComplianceRequirement.deleteMany({ tenderId }).catch((err) => {
    console.warn(`[compliance] could not delete requirements for tender ${tenderId}: ${err.message}`);
  });
  await ComplianceAssessment.deleteMany({ tenderId }).catch((err) => {
    console.warn(`[compliance] could not delete assessments for tender ${tenderId}: ${err.message}`);
  });
  await BidderProfile.deleteMany({ tenderId }).catch((err) => {
    console.warn(`[compliance] could not delete bidder profile for tender ${tenderId}: ${err.message}`);
  });
}
