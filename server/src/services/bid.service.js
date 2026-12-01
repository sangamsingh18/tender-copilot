import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { BidGeneration, BID_STATUSES } from '../models/bid-generation.model.js';
import { BidRequirementMap } from '../models/bid-requirement-map.model.js';
import { BidSection } from '../models/bid-section.model.js';
import { BidVersion } from '../models/bid-version.model.js';
import { CompanyProfile } from '../models/company-profile.model.js';
import { ComplianceAssessment } from '../models/compliance-assessment.model.js';
import { ComplianceRequirement } from '../models/compliance-requirement.model.js';
import { DocumentFile } from '../models/document.model.js';
import { DocumentIndex } from '../models/document-index.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { Requirement } from '../models/requirement.model.js';
import { Tender } from '../models/tender.model.js';
import { TenderRisk } from '../models/tender-risk.model.js';
import { TenderRiskAssessment } from '../models/tender-risk-assessment.model.js';
import { assertTenderAccess } from './document.service.js';
import { buildCompanyContext } from './company.service.js';
import { computeProposal, emptyProposal } from './bid-finance.js';
import { ragService } from './rag.service.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';
import { enumValue, escapeRegex, optionalEnum, pagination } from '../utils/validate.js';

const inFlightGenerations = new Set();
const inFlightSections = new Set();

const SECTION_REVIEW_ACTIONS = [
  'approve',
  'reject',
  'comment',
  'request_changes',
  'verify_evidence',
];
const BID_REVIEW_ACTIONS = ['approve', 'reject', 'comment', 'ready_for_export', 'reopen'];
const LOCKED_STATUSES = ['approved', 'ready_for_export'];
const SECTION_FILTERS = [
  'executive_summary',
  'company_introduction',
  'company_profile',
  'understanding_requirements',
  'technical_proposal',
  'methodology_approach',
  'implementation_plan',
  'project_timeline',
  'team_manpower',
  'previous_experience',
  'quality_assurance',
  'risk_mitigation',
  'technical_compliance',
  'financial_proposal',
  'declarations',
  'document_checklist',
];

function isObjectId(value) {
  return mongoose.isValidObjectId(value);
}

function ownerIdOf(resource) {
  return String(resource?.owner?._id ?? resource?.owner ?? '');
}

function clampNumber(value, low, high) {
  return Math.min(high, Math.max(low, Number(value) || 0));
}

async function resolveTender(user, tenderId) {
  if (!isObjectId(tenderId)) throw httpError(400, 'Invalid tender id');
  const tender = await Tender.findById(tenderId).populate('owner', 'email displayName');
  if (!tender) throw httpError(404, 'Tender not found');
  const access = await assertTenderAccess(tender, user);
  return { tender, access };
}

async function resolveGeneration(user, generationId, { populate = false } = {}) {
  if (!isObjectId(generationId)) throw httpError(400, 'Invalid bid generation id');
  const generation = await BidGeneration.findById(generationId);
  if (!generation) throw httpError(404, 'Bid generation not found');
  if (ownerIdOf(generation) !== String(user._id) && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this bid generation');
  }
  if (populate) {
    await generation.populate('companyProfileId', 'name legalName');
  }
  return generation;
}

function pushReview(generation, { action, user, note = '' }) {
  generation.reviewHistory.push({
    action,
    actor: user?._id ?? null,
    actorEmail: user?.email || 'system',
    note: String(note || '').slice(0, 2000),
    at: new Date(),
  });
}

// ---------------------------------------------------------------------------
// Context collection
// ---------------------------------------------------------------------------

async function indexedTenderDocuments(tenderId) {
  const indexRows = await DocumentIndex.find({
    tenderId,
    status: 'indexed',
    chunkCount: { $gt: 0 },
  })
    .select('documentId')
    .lean();
  const ids = indexRows.map((row) => row.documentId);
  if (!ids.length) return [];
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

async function loadTenderPages(documents) {
  const pages = [];
  let characters = 0;
  for (const document of documents) {
    if (characters >= env.bid.maxTenderPageChars) break;
    const rows = await DocumentPage.find({
      documentId: document.documentId,
      extractionVersion: document.extractionVersion,
    })
      .sort({ pageNumber: 1 })
      .select('pageNumber text')
      .lean();
    for (const row of rows) {
      const remaining = env.bid.maxTenderPageChars - characters;
      if (remaining <= 0) break;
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
  return pages;
}

async function loadComplianceContext(tender) {
  const assessment = await ComplianceAssessment.findOne({
    tenderId: tender._id,
    assessmentStatus: 'completed',
  }).sort({ analysisVersion: -1 });
  if (!assessment) return { assessment: null, requirements: [] };

  const rows = await ComplianceRequirement.find({ assessmentId: assessment._id })
    .sort({ sequence: 1 })
    .limit(500);
  return {
    assessment,
    requirements: rows.map((row) => ({
      id: row._id.toString(),
      requirementId: row.requirementId,
      dedupeKey: row.dedupeKey,
      title: row.title,
      description: row.description,
      category: row.category,
      categoryLabel: row.categoryLabel,
      priority: row.priority,
      mandatory: Boolean(row.mandatory),
      sourceDocumentId: row.sourceDocumentId ? String(row.sourceDocumentId) : '',
      sourceDocumentName: row.sourceDocumentName,
      sourcePage: row.sourcePage,
      sourceText: row.sourceText,
      sectionReference: row.sectionReference,
      status: row.status,
      explanation: row.explanation,
      missingEvidence: row.missingEvidence || [],
      recommendedAction: row.recommendedAction,
      conflict: Boolean(row.conflict),
      conflictNote: row.conflictNote,
    })),
  };
}

async function loadFallbackRequirements(tender, documents) {
  const names = new Map(documents.map((document) => [String(document.documentId), document.documentName]));
  const rows = await Requirement.find({ tenderId: tender._id })
    .select('documentId extractionVersion title description category mandatory sourcePage sourceText sectionTitle')
    .limit(400)
    .lean();
  return rows
    .filter((row) => names.has(String(row.documentId)))
    .map((row, index) => ({
      id: String(row._id),
      requirementId: `R${String(index + 1).padStart(3, '0')}`,
      dedupeKey: String(row._id),
      title: row.title,
      description: row.description,
      category: 'other',
      categoryLabel: 'Requirement',
      priority: row.mandatory === 'mandatory' ? 'mandatory' : 'optional',
      mandatory: row.mandatory === 'mandatory',
      sourceDocumentId: String(row.documentId),
      sourceDocumentName: names.get(String(row.documentId)) || 'Document',
      sourcePage: row.sourcePage,
      sourceText: row.sourceText,
      sectionReference: row.sectionTitle || '',
      status: 'not_verifiable',
      explanation: 'No compliance assessment is linked to this bid, so the requirement is unverified.',
      missingEvidence: [],
      recommendedAction: 'Run the compliance assessment before submitting.',
      conflict: false,
      conflictNote: '',
    }));
}

async function loadRiskContext(tender) {
  const assessment = await TenderRiskAssessment.findOne({
    tenderId: tender._id,
    assessmentStatus: 'completed',
  }).sort({ analysisVersion: -1 });
  if (!assessment) return { assessment: null, risks: [] };

  const rows = await TenderRisk.find({ assessmentId: assessment._id })
    .sort({ riskScore: -1 })
    .limit(80);
  return {
    assessment,
    risks: rows.map((row) => ({
      id: row._id.toString(),
      title: row.title,
      description: row.description,
      severity: row.severity,
      category: row.category,
      page: row.sourcePage || row.evidence?.[0]?.page || 0,
      documentName: row.sourceDocumentName || row.evidence?.[0]?.documentName || '',
      recommendation: row.mitigation || '',
      evidenceText: row.sourceText || row.evidence?.[0]?.text || '',
    })),
  };
}

async function buildGenerationPayload({ generation, tender, profileId }) {
  const documents = await indexedTenderDocuments(tender._id);
  const compliance = await loadComplianceContext(tender);
  const requirements = compliance.requirements.length
    ? compliance.requirements
    : await loadFallbackRequirements(tender, documents);
  const risk = await loadRiskContext(tender);
  const tenderPages = await loadTenderPages(documents);
  const company = await buildCompanyContext({ tender, profileId });

  const financial = generation.financialProposal
    ? computeProposal(generation.financialProposal)
    : emptyProposal(tender.currency || 'USD');

  const payload = {
    owner: ownerIdOf(tender),
    tenderId: String(tender._id),
    sessionId: String(generation._id),
    version: generation.version,
    tender: {
      title: tender.title || '',
      referenceNumber: tender.referenceNumber || '',
      buyer: tender.buyer || '',
      category: tender.category || '',
      description: tender.description || '',
      estimatedValue: tender.estimatedValue || 0,
      currency: tender.currency || 'USD',
      submissionDeadline: tender.submissionDeadline
        ? new Date(tender.submissionDeadline).toISOString()
        : null,
    },
    company: company.profile || {},
    companyDocuments: company.documents,
    companyPages: company.pages,
    companyEvidence: company.evidence,
    tenderPages,
    requirements,
    compliance: {
      assessmentId: compliance.assessment ? String(compliance.assessment._id) : '',
      analysisVersion: compliance.assessment?.analysisVersion || 0,
      overall: compliance.assessment?.overallCompliance ?? null,
      mandatoryScore: compliance.assessment?.mandatoryCompliance ?? null,
      eligibilityStatus: compliance.assessment?.eligibility?.status || 'unknown',
      eligibilityLabel: compliance.assessment?.eligibility?.label || '',
      totals: compliance.assessment?.totals || {},
      categories: compliance.assessment?.categoryScores || [],
      conflicts: compliance.assessment?.conflicts || [],
      recommendedActions: compliance.assessment?.recommendedActions || [],
    },
    risks: risk.risks,
    financial,
  };

  return { payload, compliance, risk, documents, company };
}

// ---------------------------------------------------------------------------
// Version snapshots
// ---------------------------------------------------------------------------

async function snapshotVersion(generation, { reason, user, increment = false, status = null }) {
  if (increment) {
    generation.version += 1;
  }
  const sections = await BidSection.find({ generationId: generation._id }).sort({ order: 1 }).lean();
  const snapshotSections = sections.map((row) => ({
    key: row.key,
    title: row.title,
    order: row.order,
    content: row.content,
    generatedContent: row.generatedContent,
    manuallyEdited: Boolean(row.manuallyEdited),
    contentSource: row.contentSource || 'ai',
    completeness: row.completeness || 0,
    verificationStatus: row.verificationStatus || 'unverified',
    reviewStatus: row.reviewStatus || 'pending',
    missingInformation: row.missingInformation || [],
    evidence: (row.evidence || []).map((item) => ({
      ref: item.ref,
      documentId: item.documentId ? String(item.documentId) : '',
      documentName: item.documentName,
      page: item.page,
      text: item.text,
      source: item.source,
      label: item.label,
    })),
    generatedBy: row.generatedBy || 'rules',
  }));

  const version = await BidVersion.findOneAndUpdate(
    { generationId: generation._id, version: generation.version },
    {
      $set: {
        tenderId: generation.tenderId,
        owner: generation.owner,
        status: status || generation.status,
        reason,
        companySnapshot: generation.companySnapshot || {},
        sections: snapshotSections,
        financialProposal: generation.financialProposal || null,
        summary: generation.summary || {},
        readiness: generation.readiness || {},
        complianceSnapshot: generation.complianceSnapshot || {},
        generationMode: generation.generationMode || 'rules',
        llm: generation.llm || {},
        approvedBy: generation.approvedBy || null,
        approvedAt: generation.approvedAt || null,
        createdBy: user?._id ?? null,
        createdByEmail: user?.email || 'system',
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  const all = await BidVersion.find({ generationId: generation._id })
    .sort({ version: -1 })
    .select('version approvedAt')
    .lean();
  const excess = all.slice(env.bid.maxVersions);
  const prunable = excess.filter((row) => !row.approvedAt);
  if (prunable.length) {
    await BidVersion.deleteMany({ _id: { $in: prunable.map((row) => row._id) } });
  }
  return version;
}

// ---------------------------------------------------------------------------
// Generation lifecycle
// ---------------------------------------------------------------------------

export async function startGeneration({ user, tenderId, body }) {
  const { tender, access } = await resolveTender(user, tenderId);
  const key = String(tender._id);
  if (inFlightGenerations.has(key)) {
    throw httpError(409, 'A bid generation is already running for this tender');
  }
  inFlightGenerations.add(key);

  let generation;
  try {
    const active = await BidGeneration.findOne({
      tenderId: tender._id,
      status: { $in: ['draft', 'generating'] },
    }).sort({ createdAt: -1 });
    if (active) {
      if (active.status === 'generating') {
        throw httpError(409, 'A bid generation is already running for this tender', {
          generationId: active._id.toString(),
        });
      }
      // A saved draft is resumed rather than duplicated.
      generation = active;
    } else {
      let companyProfileId = body?.companyProfileId ? String(body.companyProfileId) : '';
      if (companyProfileId && !isObjectId(companyProfileId)) {
        throw httpError(400, 'Invalid companyProfileId');
      }
      if (!companyProfileId) {
        const profile = await CompanyProfile.findOne({ owner: tender.owner?._id ?? tender.owner }).sort({
          isDefault: -1,
          updatedAt: -1,
        });
        companyProfileId = profile ? profile._id.toString() : '';
      }
      if (companyProfileId) {
        const profile = await CompanyProfile.findOne({
          _id: companyProfileId,
          owner: tender.owner?._id ?? tender.owner,
        });
        if (!profile) throw httpError(404, 'Company profile not found for this tender owner');
      }

      generation = await BidGeneration.create({
        tenderId: tender._id,
        owner: tender.owner?._id ?? tender.owner,
        requestedBy: user._id,
        requestedByAdmin: Boolean(access.isAdmin),
        companyProfileId: companyProfileId || null,
        status: 'draft',
        progress: 'queued',
        progressPercent: 5,
        version: 1,
        financialProposal: emptyProposal(tender.currency || 'USD'),
      });
    }
  } catch (err) {
    inFlightGenerations.delete(key);
    throw err;
  }

  setImmediate(() => {
    runGeneration(generation._id, { user })
      .catch((err) => console.error('[bid] unexpected generation failure', err))
      .finally(() => inFlightGenerations.delete(key));
  });

  await logActivity({
    actor: user,
    action: 'bid.generation_started',
    entityType: 'tender',
    entityId: tender._id,
    description: `Bid generation v${generation.version} started for "${tender.title}"`,
  });

  return generation;
}

async function callGenerator(payload) {
  const attempts = Math.max(1, env.bid.retries + 1);
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await ragService.generateBid(payload);
    } catch (err) {
      lastError = err;
      const retryable = !err.status || err.status === 503 || err.status === 504 || err.status === 429;
      if (!retryable || attempt === attempts) throw err;
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

async function persistSections(generation, result, { regenerateKeys, confirmOverwrite = false, user }) {
  const existing = await BidSection.find({ generationId: generation._id });
  const existingByKey = new Map(existing.map((row) => [row.key, row]));
  const keys = regenerateKeys?.length ? new Set(regenerateKeys) : null;
  let preservedEdits = 0;

  for (const section of result.sections || []) {
    const current = existingByKey.get(section.key);
    if (keys && !keys.has(section.key)) {
      if (current) {
        current.generatedContent = current.generatedContent || current.content;
      }
      continue;
    }
    const base = {
      generationId: generation._id,
      tenderId: generation.tenderId,
      owner: generation.owner,
      key: section.key,
      title: section.title,
      order: section.order,
      group: section.group || '',
      generatedContent: String(section.content || ''),
      evidence: (section.evidence || []).map((row) => ({
        ref: row.ref,
        documentId: isObjectId(row.documentId) ? row.documentId : null,
        documentName: String(row.documentName || '').slice(0, 300),
        page: Math.max(0, Math.round(Number(row.page) || 0)),
        text: String(row.text || '').slice(0, 2000),
        source: ['tender', 'company-document', 'company-profile', 'compliance', 'risk'].includes(row.source)
          ? row.source
          : 'tender',
        label: String(row.label || '').slice(0, 300),
      })),
      claims: (section.claims || []).slice(0, 80),
      unsupportedClaims: (section.unsupportedClaims || []).slice(0, 30),
      missingInformation: (section.missingInformation || []).slice(0, 40).map((item) => String(item).slice(0, 500)),
      placeholders: (section.placeholders || []).slice(0, 20),
      completeness: clampNumber(section.completeness, 0, 100),
      completenessLevel: String(section.completenessLevel || 'incomplete').slice(0, 20),
      verificationStatus: ['verified', 'partially_verified', 'unverified', 'missing_information'].includes(
        section.verificationStatus
      )
        ? section.verificationStatus
        : 'unverified',
      generatedBy: section.generatedBy === 'llm' ? 'llm' : 'rules',
      wordCount: Number(section.wordCount) || 0,
      charCount: Number(section.charCount) || 0,
    };

    if (!current) {
      await BidSection.create({
        ...base,
        content: base.generatedContent,
        contentSource: 'ai',
        reviewStatus: 'pending',
      });
      continue;
    }

    if (current.manuallyEdited && !confirmOverwrite) {
      // Unrelated regeneration must never destroy a human edit.
      current.generatedContent = base.generatedContent;
      current.evidence = base.evidence;
      current.claims = base.claims;
      current.unsupportedClaims = base.unsupportedClaims;
      current.missingInformation = base.missingInformation;
      current.placeholders = base.placeholders;
      current.completeness = base.completeness;
      current.completenessLevel = base.completenessLevel;
      current.verificationStatus = base.verificationStatus;
      current.generatedBy = base.generatedBy;
      current.reviewStatus = 'pending';
      await current.save();
      preservedEdits += 1;
      continue;
    }

    current.title = base.title;
    current.order = base.order;
    current.group = base.group;
    current.generatedContent = base.generatedContent;
    current.evidence = base.evidence;
    current.claims = base.claims;
    current.unsupportedClaims = base.unsupportedClaims;
    current.missingInformation = base.missingInformation;
    current.placeholders = base.placeholders;
    current.completeness = base.completeness;
    current.completenessLevel = base.completenessLevel;
    current.verificationStatus = base.verificationStatus;
    current.generatedBy = base.generatedBy;
    current.wordCount = base.wordCount;
    current.charCount = base.charCount;
    if (confirmOverwrite) {
      current.content = base.generatedContent;
      current.manuallyEdited = false;
      current.contentSource = 'ai';
      current.editedBy = null;
      current.editedAt = null;
    }
    current.reviewStatus = 'pending';
    await current.save();
  }

  return { preservedEdits };
}

async function replaceMapping(generation, result) {
  await BidRequirementMap.deleteMany({ generationId: generation._id });
  const rows = (result.requirementMapping || []).map((row) => ({
    generationId: generation._id,
    tenderId: generation.tenderId,
    owner: generation.owner,
    complianceRequirementId: isObjectId(row.complianceRequirementId)
      ? row.complianceRequirementId
      : null,
    dedupeKey: String(row.dedupeKey || '').slice(0, 320),
    requirementId: String(row.requirementId || '').slice(0, 40),
    order: Number(row.order) || 0,
    title: String(row.title || '').slice(0, 400),
    category: String(row.category || 'other').slice(0, 60),
    categoryLabel: String(row.categoryLabel || '').slice(0, 120),
    priority: String(row.priority || 'mandatory').slice(0, 20),
    mandatory: Boolean(row.mandatory),
    sourceDocumentId: isObjectId(row.sourceDocumentId) ? row.sourceDocumentId : null,
    sourceDocumentName: String(row.sourceDocumentName || '').slice(0, 300),
    sourcePage: Math.max(1, Math.round(Number(row.sourcePage) || 1)),
    sourceText: String(row.sourceText || '').slice(0, 4000),
    sectionKey: String(row.sectionKey || '').slice(0, 60),
    response: String(row.response || '').slice(0, 6000),
    evidence: (row.evidence || []).slice(0, 6).map((item) => ({
      ref: item.ref,
      documentId: isObjectId(item.documentId) ? item.documentId : null,
      documentName: String(item.documentName || '').slice(0, 300),
      page: Math.max(0, Math.round(Number(item.page) || 0)),
      text: String(item.text || '').slice(0, 2000),
      source: String(item.source || 'tender').slice(0, 30),
      label: String(item.label || '').slice(0, 300),
    })),
    completeness: clampNumber(row.completeness, 0, 100),
    verificationStatus: ['verified', 'partially_verified', 'unverified', 'missing_information'].includes(
      row.verificationStatus
    )
      ? row.verificationStatus
      : 'unverified',
    missingInformation: (row.missingInformation || []).slice(0, 20).map((item) => String(item).slice(0, 400)),
    recommendedAction: String(row.recommendedAction || '').slice(0, 1000),
  }));
  if (rows.length) {
    await BidRequirementMap.insertMany(rows, { ordered: false });
  }
  return rows.length;
}

export async function runGeneration(generationId, { user = null, regenerateKeys = null, confirmOverwrite = false } = {}) {
  const generation = await BidGeneration.findById(generationId);
  if (!generation) return null;

  if (LOCKED_STATUSES.includes(generation.status)) {
    throw httpError(409, 'This bid is approved and locked. Reopen it before regenerating.');
  }

  generation.status = 'generating';
  generation.progress = 'collecting-context';
  generation.progressPercent = 10;
  generation.startedAt = new Date();
  generation.completedAt = null;
  generation.errorMessage = '';
  generation.attempts += 1;
  await generation.save();

  try {
    const tender = await Tender.findById(generation.tenderId).lean();
    if (!tender) throw new Error('The tender no longer exists.');

    generation.progress = 'loading-company-knowledge';
    generation.progressPercent = 30;
    await generation.save();
    const { payload, compliance, risk, company } = await buildGenerationPayload({
      generation,
      tender,
      profileId: generation.companyProfileId,
    });

    generation.companySnapshot = company.profile || {};
    generation.complianceAssessmentId = compliance.assessment?._id || null;
    generation.riskAssessmentId = risk.assessment?._id || null;
    generation.complianceSnapshot = compliance.assessment
      ? {
          assessmentId: String(compliance.assessment._id),
          analysisVersion: compliance.assessment.analysisVersion,
          overallCompliance: compliance.assessment.overallCompliance,
          mandatoryCompliance: compliance.assessment.mandatoryCompliance,
          eligibility: compliance.assessment.eligibility,
          totals: compliance.assessment.totals,
        }
      : {};
    generation.riskSnapshot = risk.assessment
      ? {
          assessmentId: String(risk.assessment._id),
          analysisVersion: risk.assessment.analysisVersion,
          overallScore: risk.assessment.overallRiskScore,
          level: risk.assessment.overallRiskLevel,
          riskCount: risk.risks.length,
          critical: risk.risks.filter((row) => row.severity === 'critical').length,
          high: risk.risks.filter((row) => row.severity === 'high').length,
        }
      : {};
    generation.progress = 'generating-sections';
    generation.progressPercent = 55;
    await generation.save();

    const started = Date.now();
    const result = await callGenerator(payload);

    generation.progress = 'persisting-sections';
    generation.progressPercent = 85;
    await generation.save();

    const { preservedEdits } = await persistSections(generation, result, {
      regenerateKeys,
      confirmOverwrite,
      user,
    });
    const mapped = await replaceMapping(generation, result);

    generation.status = ['generated', 'needs_information'].includes(result.recommendedStatus)
      ? result.recommendedStatus
      : 'generated';
    generation.progress = 'completed';
    generation.progressPercent = 100;
    generation.generationMode = result.generationMode === 'hybrid' ? 'hybrid' : 'rules';
    generation.summary = { ...(result.summary || {}), preservedEdits };
    generation.readiness = result.readiness || {};
    generation.missingInformation = (result.missingInformation || []).slice(0, 200).map((row) => ({
      sectionKey: String(row.sectionKey || '').slice(0, 60),
      sectionTitle: String(row.sectionTitle || '').slice(0, 200),
      item: String(row.item || '').slice(0, 500),
      placeholder: String(row.placeholder || '').slice(0, 80),
    }));
    generation.llm = result.llm || {};
    generation.stats = {
      ...(result.stats || {}),
      companyDocuments: company.documents.length,
      companyPagesTruncated: Boolean(company.pagesTruncated),
      companyEvidenceQueries: company.evidenceStats?.queries || 0,
      requirementSource: compliance.requirements.length ? 'compliance-assessment' : 'phase4-requirements',
    };
    generation.sectionCount = (result.sections || []).length;
    generation.requirementsMapped = mapped;
    generation.durationMs = Date.now() - started;
    generation.completedAt = new Date();
    if (!generation.financialProposal) {
      generation.financialProposal = payload.financial;
    }
    await generation.save();

    if (!regenerateKeys?.length) {
      generation.version = Math.max(1, generation.version);
    } else {
      generation.version += 1;
    }
    await generation.save();
    await snapshotVersion(generation, {
      reason: regenerateKeys?.length ? 'section_regenerated' : 'generated',
      user,
      increment: false,
    });

    await logActivity({
      actor: user || null,
      action: 'bid.generation_completed',
      entityType: 'tender',
      entityId: generation.tenderId,
      description: `Bid v${generation.version} generated: ${generation.sectionCount} sections, ${mapped} requirements mapped, mode ${generation.generationMode}`,
    });
    return generation;
  } catch (err) {
    generation.status = 'generation_failed';
    generation.progress = 'failed';
    generation.progressPercent = 100;
    generation.errorMessage = String(err.message || 'Bid generation failed').slice(0, 1000);
    generation.completedAt = new Date();
    await generation.save().catch(() => undefined);
    await logActivity({
      actor: user || null,
      action: 'bid.generation_failed',
      entityType: 'tender',
      entityId: generation.tenderId,
      description: `Bid generation failed: ${String(err.message).slice(0, 300)}`,
    }).catch(() => undefined);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

function generationFilter(query = {}) {
  const filter = {};
  const status = optionalEnum(query.status, 'status', BID_STATUSES);
  if (status) filter.status = status;
  return filter;
}

/** Restarts a failed generation or re-runs a session on request. */
export async function retryGeneration({ user, generationId, failedOnly = false }) {
  const generation = await resolveGeneration(user, generationId);
  if (generation.status === 'generating') {
    throw httpError(409, 'This bid generation is already running');
  }
  if (failedOnly && generation.status !== 'generation_failed') {
    throw httpError(409, 'Only a failed generation can be retried');
  }
  if (LOCKED_STATUSES.includes(generation.status)) {
    throw httpError(409, 'This bid is approved and locked. Reopen it before regenerating');
  }

  generation.status = 'draft';
  generation.progress = 'queued';
  generation.progressPercent = 5;
  generation.errorMessage = '';
  await generation.save();

  setImmediate(() => {
    runGeneration(generation._id, { user }).catch((err) =>
      console.error('[bid] retry failed', err)
    );
  });

  await logActivity({
    actor: user,
    action: 'bid.generation_retried',
    entityType: 'bid-generation',
    entityId: generation._id,
    description: `Bid generation v${generation.version} retried`,
  });
  return generation;
}

export async function getTenderGeneration({ user, tenderId }) {
  const { tender } = await resolveTender(user, tenderId);
  const generations = await BidGeneration.find({ tenderId: tender._id })
    .sort({ createdAt: -1 })
    .limit(20);
  const latest = generations[0] || null;
  const [sections, mapping, versions, documents] = latest
    ? await Promise.all([
        BidSection.find({ generationId: latest._id }).sort({ order: 1 }),
        BidRequirementMap.find({ generationId: latest._id }).sort({ order: 1 }).limit(1000),
        BidVersion.find({ generationId: latest._id }).sort({ version: -1 }).limit(env.bid.maxVersions),
        indexedTenderDocuments(tender._id),
      ])
    : [[], [], [], []];

  const profile = latest?.companyProfileId
    ? await CompanyProfile.findById(latest.companyProfileId).select('name legalName')
    : null;

  return {
    tenderId: String(tender._id),
    generation: latest ? latest.toPublicJSON() : null,
    companyProfile: profile ? { id: String(profile._id), name: profile.name } : null,
    sections: sections.map((row) => row.toPublicJSON()),
    requirementMapping: mapping.map((row) => row.toPublicJSON()),
    versions: versions.map((row) => row.toPublicJSON()),
    generations: generations.map((row) => row.toPublicJSON()),
    canGenerate: documents.length > 0,
    indexedDocuments: documents.length,
  };
}

export async function listTenderGenerations({ user, tenderId, query = {} }) {
  const { tender } = await resolveTender(user, tenderId);
  const { page, limit, skip } = pagination(query);
  const filter = { tenderId: tender._id, ...generationFilter(query) };
  const [items, total] = await Promise.all([
    BidGeneration.find(filter).sort({ version: -1, createdAt: -1 }).skip(skip).limit(limit),
    BidGeneration.countDocuments(filter),
  ]);
  return {
    items: items.map((row) => row.toPublicJSON()),
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getGeneration({ user, generationId }) {
  const generation = await resolveGeneration(user, generationId);
  const [sections, mapping, versions, tender] = await Promise.all([
    BidSection.find({ generationId: generation._id }).sort({ order: 1 }),
    BidRequirementMap.find({ generationId: generation._id }).sort({ order: 1 }).limit(1000),
    BidVersion.find({ generationId: generation._id }).sort({ version: -1 }).limit(env.bid.maxVersions),
    Tender.findById(generation.tenderId).select('title referenceNumber buyer currency submissionDeadline'),
  ]);
  return {
    generation: generation.toPublicJSON(),
    tender: tender
      ? {
          id: String(tender._id),
          title: tender.title,
          referenceNumber: tender.referenceNumber,
          buyer: tender.buyer,
          currency: tender.currency,
          submissionDeadline: tender.submissionDeadline,
        }
      : null,
    sections: sections.map((row) => row.toPublicJSON()),
    requirementMapping: mapping.map((row) => row.toPublicJSON()),
    versions: versions.map((row) => row.toPublicJSON()),
  };
}

export async function getProgress({ user, generationId }) {
  const generation = await resolveGeneration(user, generationId);
  return {
    id: generation._id.toString(),
    status: generation.status,
    progress: generation.progress,
    progressPercent: generation.progressPercent,
    errorMessage: generation.errorMessage,
    attempts: generation.attempts,
    startedAt: generation.startedAt,
    completedAt: generation.completedAt,
    sectionCount: generation.sectionCount,
    version: generation.version,
  };
}

export async function listSections({ user, generationId, query = {} }) {
  const generation = await resolveGeneration(user, generationId);
  const filter = { generationId: generation._id };
  if (query.key) filter.key = enumValue(query.key, 'key', SECTION_FILTERS);
  if (query.reviewStatus) filter.reviewStatus = String(query.reviewStatus).slice(0, 30);
  if (query.verificationStatus) filter.verificationStatus = String(query.verificationStatus).slice(0, 30);
  if (query.search) {
    const pattern = new RegExp(String(query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 120), 'i');
    filter.$or = [{ title: pattern }, { content: pattern }];
  }
  const sections = await BidSection.find(filter).sort({ order: 1 });
  return {
    generationId: generation._id.toString(),
    items: sections.map((row) => row.toPublicJSON()),
    total: sections.length,
  };
}

export async function listRequirementMapping({ user, generationId, query = {} }) {
  const generation = await resolveGeneration(user, generationId);
  const filter = { generationId: generation._id };
  if (query.verificationStatus) filter.verificationStatus = String(query.verificationStatus).slice(0, 30);
  if (query.sectionKey) filter.sectionKey = String(query.sectionKey).slice(0, 60);
  if (query.search) {
    const pattern = new RegExp(String(query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 120), 'i');
    filter.$or = [{ title: pattern }, { sourceText: pattern }, { response: pattern }];
  }
  const rows = await BidRequirementMap.find(filter).sort({ order: 1 }).limit(1000);
  const counts = await BidRequirementMap.aggregate([
    { $match: { generationId: generation._id } },
    { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
  ]);
  return {
    generationId: generation._id.toString(),
    items: rows.map((row) => row.toPublicJSON()),
    total: rows.length,
    counts: Object.fromEntries(counts.map((row) => [row._id, row.count])),
  };
}

// ---------------------------------------------------------------------------
// Section editing + review
// ---------------------------------------------------------------------------

function normaliseContent(value, max = 60000) {
  const text = String(value ?? '');
  if (!text.trim()) throw httpError(400, 'content cannot be empty');
  if (text.length > max) throw httpError(400, `content must be at most ${max} characters`);
  return text;
}

function rewriteContent(content, mode) {
  const text = String(content || '');
  if (mode === 'expand') return text;
  if (mode === 'simplify') {
    return text
      .replace(/;\s+/g, '. ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  if (mode === 'improve') {
    return text
      .split('\n')
      .map((line) => line.replace(/\s+$/g, ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  if (mode === 'formal') {
    return text
      .replace(/\bwe'll\b/gi, 'we will')
      .replace(/\bwe're\b/gi, 'we are')
      .replace(/\bdon't\b/gi, 'do not')
      .replace(/\bcan't\b/gi, 'cannot')
      .replace(/\bit's\b/gi, 'it is');
  }
  return text;
}

function expandWithEvidence(section) {
  const evidence = (section.evidence || []).slice(0, 6);
  if (!evidence.length) return section.content;
  const lines = evidence.map((item) => {
    const source =
      item.source === 'company-document'
        ? `${item.documentName || 'Company document'} p.${item.page}`
        : item.source === 'company-profile'
          ? 'Company profile'
          : item.source === 'compliance'
            ? 'Compliance assessment'
            : item.source === 'risk'
              ? 'Risk assessment'
              : 'Tender document';
    return `- ${String(item.text || '').slice(0, 400)} (${source})`;
  });
  return `${section.content}\n\n## Supporting evidence\n${lines.join('\n')}`;
}

export async function updateSection({ user, sectionId, body }) {
  if (!isObjectId(sectionId)) throw httpError(400, 'Invalid bid section id');
  const section = await BidSection.findById(sectionId);
  if (!section) throw httpError(404, 'Bid section not found');
  const generation = await resolveGeneration(user, section.generationId);
  if (LOCKED_STATUSES.includes(generation.status)) {
    throw httpError(409, 'This bid is approved and locked. Reopen it before editing.');
  }

  const content = normaliseContent(body?.content);
  section.content = content;
  section.manuallyEdited = true;
  section.contentSource = 'manual';
  section.editedBy = user._id;
  section.editedAt = new Date();
  section.editCount += 1;
  section.wordCount = content.split(/\s+/).filter(Boolean).length;
  section.charCount = content.length;
  section.reviewStatus = 'pending';
  section.reviewerNote = String(body?.note || '').slice(0, 2000);
  section.reviewHistory.push({
    action: 'edited',
    note: String(body?.note || '').slice(0, 2000),
    actor: user._id,
    actorEmail: user.email || '',
    at: new Date(),
  });
  await section.save();

  generation.version += 1;
  if (['generated', 'needs_information', 'generation_failed', 'rejected'].includes(generation.status)) {
    generation.status = 'under_review';
  }
  generation.reviewedBy = user._id;
  generation.reviewedAt = new Date();
  await generation.save();
  await snapshotVersion(generation, { reason: 'section_edited', user });

  await logActivity({
    actor: user,
    action: 'bid.section_edited',
    entityType: 'bid-section',
    entityId: section._id,
    description: `Bid section "${section.title}" edited for "${generation.tenderId}"`,
  });

  return { section: section.toPublicJSON(), generation: generation.toPublicJSON() };
}

export async function regenerateSection({ user, sectionId, body }) {
  if (!isObjectId(sectionId)) throw httpError(400, 'Invalid bid section id');
  const section = await BidSection.findById(sectionId);
  if (!section) throw httpError(404, 'Bid section not found');
  const generation = await resolveGeneration(user, section.generationId);
  const key = String(section._id);
  if (inFlightSections.has(key)) {
    throw httpError(409, 'This section is already being regenerated');
  }
  inFlightSections.add(key);

  try {
    const mode = String(body?.mode || 'regenerate');
    if (['improve', 'simplify', 'formal'].includes(mode) && !body?.confirmOverwrite) {
      // These modes rewrite the current text in place; keep the human edit.
      const preview = rewriteContent(section.content, mode);
      section.generatedContent = preview;
      section.contentSource = section.manuallyEdited ? 'manual' : 'ai';
      await section.save();
      await logActivity({
        actor: user,
        action: 'bid.section_rewrite_preview',
        entityType: 'bid-section',
        entityId: section._id,
        description: `Bid section "${section.title}" rewritten in ${mode} mode`,
      });
      return { section: section.toPublicJSON(), preview: true, mode };
    }

    const generation2 = await runGeneration(generation._id, {
      user,
      regenerateKeys: [section.key],
      confirmOverwrite: Boolean(body?.confirmOverwrite),
    });
    const fresh = await BidSection.findOne({ generationId: generation._id, key: section.key });
    return {
      section: fresh ? fresh.toPublicJSON() : null,
      generation: generation2 ? generation2.toPublicJSON() : null,
      preservedUserEdit: Boolean(fresh?.manuallyEdited),
    };
  } finally {
    inFlightSections.delete(key);
  }
}

export async function reviewSection({ user, sectionId, body }) {
  if (!isObjectId(sectionId)) throw httpError(400, 'Invalid bid section id');
  const section = await BidSection.findById(sectionId);
  if (!section) throw httpError(404, 'Bid section not found');
  const generation = await resolveGeneration(user, section.generationId);

  const action = enumValue(body?.action, 'action', SECTION_REVIEW_ACTIONS);
  const note = String(body?.note || '').slice(0, 2000);

  if (action === 'approve') {
    if (section.unsupportedClaims?.length) {
      throw httpError(400, 'This section contains unsupported claims and cannot be approved');
    }
    if (!section.content.trim()) throw httpError(400, 'An empty section cannot be approved');
    section.reviewStatus = 'approved';
    section.reviewedBy = user._id;
    section.reviewedAt = new Date();
  } else if (action === 'reject') {
    if (!note) throw httpError(400, 'A rejection requires a note');
    section.reviewStatus = 'rejected';
    section.reviewedBy = user._id;
    section.reviewedAt = new Date();
  } else if (action === 'request_changes') {
    if (!note) throw httpError(400, 'Requesting changes requires a note');
    section.reviewStatus = 'changes_requested';
    section.reviewedBy = user._id;
    section.reviewedAt = new Date();
  } else if (action === 'verify_evidence') {
    if (!section.evidence?.length) {
      throw httpError(400, 'This section has no evidence to verify');
    }
    if (section.unsupportedClaims?.length) {
      throw httpError(400, 'Evidence cannot be verified while unsupported claims remain');
    }
    section.evidenceVerified = true;
    section.evidenceVerifiedBy = user._id;
    section.evidenceVerifiedAt = new Date();
  }
  if (note) section.reviewerNote = note;
  section.reviewHistory.push({
    action,
    note,
    actor: user._id,
    actorEmail: user.email || '',
    at: new Date(),
  });
  await section.save();

  generation.reviewedBy = user._id;
  generation.reviewedAt = new Date();
  if (!LOCKED_STATUSES.includes(generation.status)) {
    generation.status = 'under_review';
  }
  generation.version += 1;
  await generation.save();
  await snapshotVersion(generation, { reason: `section_${action}`, user });

  await logActivity({
    actor: user,
    action: `bid.section_${action}`,
    entityType: 'bid-section',
    entityId: section._id,
    description: `Section "${section.title}" ${action.replace('_', ' ')}`,
  });

  return { section: section.toPublicJSON(), generation: generation.toPublicJSON() };
}

export async function reviewBid({ user, generationId, body }) {
  const generation = await resolveGeneration(user, generationId);
  const action = enumValue(body?.action, 'action', BID_REVIEW_ACTIONS);
  const note = String(body?.note || '').slice(0, 2000);

  if (action === 'reopen') {
    if (!LOCKED_STATUSES.includes(generation.status)) {
      throw httpError(400, 'Only an approved bid can be reopened');
    }
    generation.status = 'under_review';
    generation.approvedBy = null;
    generation.approvedAt = null;
    pushReview(generation, { action: 'reopened', user, note });
    generation.version += 1;
    await generation.save();
    await snapshotVersion(generation, { reason: 'reopened', user });
    return generation.toPublicJSON();
  }

  if (action === 'comment') {
    if (!note) throw httpError(400, 'A comment requires a note');
    pushReview(generation, { action: 'comment', user, note });
    generation.reviewNote = note;
    await generation.save();
    return generation.toPublicJSON();
  }

  if (action === 'reject') {
    if (!note) throw httpError(400, 'A rejection requires a note');
    generation.status = 'rejected';
    generation.reviewNote = note;
    pushReview(generation, { action: 'rejected', user, note });
    generation.version += 1;
    await generation.save();
    await snapshotVersion(generation, { reason: 'bid_rejected', user });
    await logActivity({
      actor: user,
      action: 'bid.rejected',
      entityType: 'bid-generation',
      entityId: generation._id,
      description: `Bid v${generation.version} rejected`,
    });
    return generation.toPublicJSON();
  }

  if (action === 'approve' || action === 'ready_for_export') {
    const sections = await BidSection.find({ generationId: generation._id });
    if (!sections.length) throw httpError(409, 'Generate the bid before approving it');
    const unsupported = sections.filter((row) => row.unsupportedClaims?.length);
    if (unsupported.length) {
      throw httpError(400, `${unsupported.length} section(s) contain unsupported claims`);
    }
    const rejected = sections.filter((row) => row.reviewStatus === 'rejected');
    if (rejected.length) {
      throw httpError(400, `${rejected.length} section(s) are rejected and must be resolved`);
    }

    if (action === 'approve') {
      generation.status = 'approved';
      generation.approvedBy = user._id;
      generation.approvedAt = new Date();
      generation.reviewNote = note;
      pushReview(generation, { action: 'approved', user, note });
    } else {
      if (generation.status !== 'approved') {
        throw httpError(400, 'The bid must be approved before it can be marked ready for export');
      }
      generation.status = 'ready_for_export';
      pushReview(generation, { action: 'ready_for_export', user, note });
    }
    generation.version += 1;
    await generation.save();
    await snapshotVersion(generation, { reason: action === 'approve' ? 'bid_approved' : 'ready_for_export', user });
    await logActivity({
      actor: user,
      action: action === 'approve' ? 'bid.approved' : 'bid.ready_for_export',
      entityType: 'bid-generation',
      entityId: generation._id,
      description: `Bid v${generation.version} ${action === 'approve' ? 'approved' : 'marked ready for export'}`,
    });
    return generation.toPublicJSON();
  }

  throw httpError(400, 'Unsupported action');
}

// ---------------------------------------------------------------------------
// Financial proposal
// ---------------------------------------------------------------------------

export async function getFinancialProposal({ user, generationId }) {
  const generation = await resolveGeneration(user, generationId);
  return {
    generationId: generation._id.toString(),
    proposal: generation.financialProposal || emptyProposal(),
    currency: generation.financialProposal?.currency || 'USD',
  };
}

export async function updateFinancialProposal({ user, generationId, body }) {
  const generation = await resolveGeneration(user, generationId);
  if (LOCKED_STATUSES.includes(generation.status)) {
    throw httpError(409, 'This bid is approved and locked. Reopen it before changing the price.');
  }
  if (!body || typeof body !== 'object') throw httpError(400, 'A financial proposal body is required');
  if (Array.isArray(body.items) && body.items.length > 200) {
    throw httpError(400, 'At most 200 line items are allowed');
  }
  let proposal;
  try {
    proposal = computeProposal(body);
  } catch (err) {
    throw httpError(400, String(err.message || 'Invalid financial values'));
  }
  if (proposal.items.some((item) => !item.description)) {
    throw httpError(400, 'Every line item needs a description');
  }

  generation.financialProposal = proposal;
  generation.version += 1;
  await generation.save();
  await snapshotVersion(generation, { reason: 'financial_updated', user });

  await logActivity({
    actor: user,
    action: 'bid.financial_updated',
    entityType: 'bid-generation',
    entityId: generation._id,
    description: `Financial proposal updated: ${proposal.items.length} item(s), grand total ${proposal.totals.grandTotal} ${proposal.currency} (${proposal.status})`,
  });

  return { proposal, generation: generation.toPublicJSON() };
}

// ---------------------------------------------------------------------------
// Versioning
// ---------------------------------------------------------------------------

export async function getVersionHistory({ user, generationId }) {
  const generation = await resolveGeneration(user, generationId);
  const versions = await BidVersion.find({ generationId: generation._id })
    .sort({ version: -1 })
    .limit(env.bid.maxVersions);
  return {
    generationId: generation._id.toString(),
    currentVersion: generation.version,
    items: versions.map((row) => row.toPublicJSON()),
    total: versions.length,
  };
}

function sectionDiff(fromSections, toSections) {
  const fromMap = new Map(fromSections.map((row) => [row.key, row]));
  const toMap = new Map(toSections.map((row) => [row.key, row]));
  const keys = new Set([...fromMap.keys(), ...toMap.keys()]);
  const changes = [];
  for (const key of keys) {
    const before = fromMap.get(key);
    const after = toMap.get(key);
    if (!before) {
      changes.push({ key, title: after.title, change: 'added' });
      continue;
    }
    if (!after) {
      changes.push({ key, title: before.title, change: 'removed' });
      continue;
    }
    const beforeText = before.content || '';
    const afterText = after.content || '';
    if (beforeText === afterText && before.reviewStatus === after.reviewStatus) continue;
    changes.push({
      key,
      title: after.title || before.title,
      change:
        beforeText === afterText
          ? 'review_changed'
          : before.manuallyEdited || after.manuallyEdited
            ? 'edited'
            : 'regenerated',
      fromWords: beforeText.split(/\s+/).filter(Boolean).length,
      toWords: afterText.split(/\s+/).filter(Boolean).length,
      fromReview: before.reviewStatus,
      toReview: after.reviewStatus,
      fromPreview: beforeText.slice(0, 240),
      toPreview: afterText.slice(0, 240),
    });
  }
  return changes;
}

export async function compareVersions({ user, generationId, from, to }) {
  const generation = await resolveGeneration(user, generationId);
  const versions = await BidVersion.find({ generationId: generation._id }).sort({ version: 1 });
  if (!versions.length) throw httpError(404, 'No bid versions have been saved yet');
  const resolve = (value) => {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return versions.find((row) => row.version === parsed);
    return versions[versions.length - 1];
  };
  const toVersion = resolve(to) || versions[versions.length - 1];
  const fromVersion = resolve(from) || versions[Math.max(0, versions.indexOf(toVersion) - 1)];
  if (!fromVersion || !toVersion) throw httpError(404, 'The requested versions were not found');

  return {
    generationId: generation._id.toString(),
    from: fromVersion.toPublicJSON(),
    to: toVersion.toPublicJSON(),
    changes: sectionDiff(fromVersion.sections || [], toVersion.sections || []),
    financialChanged:
      JSON.stringify(fromVersion.financialProposal || null) !==
      JSON.stringify(toVersion.financialProposal || null),
    statusChanged: fromVersion.status !== toVersion.status,
  };
}

export async function restoreVersion({ user, generationId, version }) {
  const generation = await resolveGeneration(user, generationId);
  if (LOCKED_STATUSES.includes(generation.status)) {
    throw httpError(409, 'Reopen the approved bid before restoring an earlier version');
  }
  const parsed = Number(version);
  if (!Number.isFinite(parsed) || parsed < 1) throw httpError(400, 'version must be a positive number');
  const snapshot = await BidVersion.findOne({ generationId: generation._id, version: parsed });
  if (!snapshot) throw httpError(404, 'That bid version was not found');

  for (const row of snapshot.sections || []) {
    const existing = await BidSection.findOne({ generationId: generation._id, key: row.key });
    const payload = {
      title: row.title,
      order: row.order,
      content: row.content,
      generatedContent: row.generatedContent || row.content,
      manuallyEdited: Boolean(row.manuallyEdited),
      contentSource: row.contentSource || 'ai',
      completeness: row.completeness || 0,
      verificationStatus: row.verificationStatus || 'unverified',
      reviewStatus: row.reviewStatus || 'pending',
      missingInformation: row.missingInformation || [],
      evidence: (row.evidence || []).map((item) => ({
        ...item,
        documentId: isObjectId(item.documentId) ? item.documentId : null,
      })),
      generatedBy: row.generatedBy === 'llm' ? 'llm' : 'rules',
      wordCount: String(row.content || '').split(/\s+/).filter(Boolean).length,
      charCount: String(row.content || '').length,
    };
    if (existing) {
      Object.assign(existing, payload);
      await existing.save();
    } else {
      await BidSection.create({
        ...payload,
        generationId: generation._id,
        tenderId: generation.tenderId,
        owner: generation.owner,
        key: row.key,
        group: '',
      });
    }
  }

  generation.financialProposal = snapshot.financialProposal || generation.financialProposal;
  generation.version += 1;
  const wasApproved = Boolean(snapshot.approvedAt);
  generation.status = wasApproved ? 'approved' : 'under_review';
  generation.approvedBy = wasApproved ? snapshot.approvedBy || null : null;
  generation.approvedAt = wasApproved ? snapshot.approvedAt : null;
  pushReview(generation, { action: 'version_restored', user, note: `Restored v${parsed}` });
  await generation.save();
  await snapshotVersion(generation, { reason: `restored_v${parsed}`, user });

  await logActivity({
    actor: user,
    action: 'bid.version_restored',
    entityType: 'bid-generation',
    entityId: generation._id,
    description: `Bid restored from v${parsed} as v${generation.version}`,
  });

  return { generation: generation.toPublicJSON(), restoredFrom: parsed };
}

// ---------------------------------------------------------------------------
// Export access + cleanup + admin
// ---------------------------------------------------------------------------

export async function prepareExport({ user, generationId, sectionKey = '' }) {
  const generation = await resolveGeneration(user, generationId);
  const tender = await Tender.findById(generation.tenderId).lean();
  if (!tender) throw httpError(404, 'Tender not found');
  const filter = { generationId: generation._id };
  if (sectionKey) {
    filter.key = enumKey(sectionKey);
  }
  const sections = await BidSection.find(filter).sort({ order: 1 });
  if (!sections.length) throw httpError(409, 'There are no generated sections to export');
  const mapping = await BidRequirementMap.find({ generationId: generation._id })
    .sort({ order: 1 })
    .limit(1000);
  const versions = await BidVersion.find({ generationId: generation._id })
    .sort({ version: -1 })
    .limit(1);

  generation.exportCount += 1;
  generation.lastExportedAt = new Date();
  await generation.save();

  await logActivity({
    actor: user,
    action: 'bid.exported',
    entityType: 'bid-generation',
    entityId: generation._id,
    description: `Bid v${generation.version} exported${sectionKey ? ` (section ${sectionKey})` : ''}`,
  });

  return {
    generation: generation.toPublicJSON(),
    tender: {
      title: tender.title,
      referenceNumber: tender.referenceNumber,
      buyer: tender.buyer,
      submissionDeadline: tender.submissionDeadline,
      currency: tender.currency,
    },
    company: generation.companySnapshot || {},
    sections: sections.map((row) => row.toPublicJSON()),
    requirementMapping: mapping.map((row) => row.toPublicJSON()),
    financial: generation.financialProposal || emptyProposal(tender.currency),
    readiness: generation.readiness || {},
    summary: generation.summary || {},
    compliance: generation.complianceSnapshot || {},
    risk: generation.riskSnapshot || {},
    version: generation.version,
    snapshot: versions[0]?.toPublicJSON() || null,
    sectionExport: Boolean(sectionKey),
  };
}

function enumKey(value) {
  if (!SECTION_FILTERS.includes(value)) {
    throw httpError(400, `section must be one of: ${SECTION_FILTERS.join(', ')}`);
  }
  return value;
}

export async function removeTenderBidData(tenderId) {
  const generations = await BidGeneration.find({ tenderId }).select('_id').lean();
  const ids = generations.map((row) => row._id);
  await Promise.all([
    BidSection.deleteMany({ tenderId }),
    BidRequirementMap.deleteMany({ tenderId }),
    BidVersion.deleteMany({ tenderId }),
    BidGeneration.deleteMany({ tenderId }),
  ]);
  return ids.length;
}

export async function bidAdminOverview() {
  const [byStatus, totals, recent, failed, modes, exportTotals, company] = await Promise.all([
    BidGeneration.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    BidGeneration.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $in: ['$status', ['generated', 'under_review', 'approved', 'ready_for_export']] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'generation_failed'] }, 1, 0] } },
          awaitingReview: { $sum: { $cond: [{ $in: ['$status', ['generated', 'needs_information']] }, 1, 0] } },
          approved: { $sum: { $cond: [{ $in: ['$status', ['approved', 'ready_for_export']] }, 1, 0] } },
          averageDurationMs: { $avg: '$durationMs' },
          sections: { $sum: '$sectionCount' },
          requirements: { $sum: '$requirementsMapped' },
        },
      },
    ]),
    BidGeneration.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('owner', 'email displayName')
      .lean(),
    BidGeneration.find({ status: 'generation_failed' })
      .sort({ updatedAt: -1 })
      .limit(8)
      .select('tenderId version errorMessage attempts updatedAt owner')
      .lean(),
    BidGeneration.aggregate([{ $group: { _id: '$generationMode', count: { $sum: 1 } } }]),
    BidGeneration.aggregate([
      { $group: { _id: null, exports: { $sum: '$exportCount' }, exportedBids: { $sum: { $cond: [{ $gt: ['$exportCount', 0] }, 1, 0] } } } },
    ]),
    DocumentFile.aggregate([
      { $match: { scope: 'company' } },
      {
        $group: {
          _id: null,
          documents: { $sum: 1 },
          processed: { $sum: { $cond: [{ $eq: ['$processingStatus', 'completed'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$processingStatus', 'failed'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const counts = Object.fromEntries(BID_STATUSES.map((status) => [status, 0]));
  for (const row of byStatus) {
    if (row._id in counts) counts[row._id] = row.count;
  }
  const summary = totals[0] || {};
  const companyStats = company[0] || {};
  const tenderIds = recent.map((row) => row.tenderId);
  const tenders = tenderIds.length
    ? await Tender.find({ _id: { $in: tenderIds } }).select('title referenceNumber').lean()
    : [];
  const tenderMap = new Map(tenders.map((row) => [String(row._id), row]));

  return {
    totals: {
      sessions: summary.total || 0,
      completed: summary.completed || 0,
      failed: summary.failed || 0,
      awaitingReview: summary.awaitingReview || 0,
      approved: summary.approved || 0,
      averageGenerationMs: Math.round(summary.averageDurationMs || 0),
      sections: summary.sections || 0,
      requirementsMapped: summary.requirements || 0,
      exports: exportTotals[0]?.exports || 0,
      exportedBids: exportTotals[0]?.exportedBids || 0,
    },
    byStatus: counts,
    modes: Object.fromEntries(modes.map((row) => [row._id || 'rules', row.count])),
    documents: {
      companyDocuments: companyStats.documents || 0,
      processedCompanyDocuments: companyStats.processed || 0,
      failedCompanyDocuments: companyStats.failed || 0,
    },
    recent: recent.map((row) => ({
      id: String(row._id),
      tenderId: String(row.tenderId),
      tenderTitle: tenderMap.get(String(row.tenderId))?.title || 'Tender',
      referenceNumber: tenderMap.get(String(row.tenderId))?.referenceNumber || '',
      version: row.version,
      status: row.status,
      mode: row.generationMode,
      sections: row.sectionCount,
      requirements: row.requirementsMapped,
      durationMs: row.durationMs,
      createdAt: row.createdAt,
      owner: row.owner ? { email: row.owner.email, displayName: row.owner.displayName } : null,
    })),
    failedJobs: failed.map((row) => ({
      id: String(row._id),
      tenderId: String(row.tenderId),
      version: row.version,
      attempts: row.attempts,
      errorMessage: row.errorMessage,
      updatedAt: row.updatedAt,
    })),
  };
}

/**
 * Owner-scoped bid list for the "My bids" workspace.
 * Read-only projection: tender summary, status, readiness and counts.
 */
export async function listUserGenerations({ user, query = {} }) {
  const { page, limit, skip } = pagination(query);
  const filter = { owner: user._id };

  if (query.status) filter.status = optionalEnum(query.status, 'status', BID_STATUSES);
  if (query.readiness) {
    filter['readiness.status'] = optionalEnum(query.readiness, 'readiness', [
      'ready',
      'incomplete',
      'blocked',
    ]);
  }

  if (query.search) {
    const term = new RegExp(escapeRegex(String(query.search).slice(0, 120)), 'i');
    const matches = await Tender.find({
      owner: user._id,
      $or: [{ title: term }, { referenceNumber: term }, { buyer: term }],
    })
      .select('_id')
      .limit(500)
      .lean();
    filter.tenderId = { $in: matches.map((row) => row._id) };
  }

  const [rows, total] = await Promise.all([
    BidGeneration.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
    BidGeneration.countDocuments(filter),
  ]);

  const tenderIds = [...new Set(rows.map((row) => String(row.tenderId)))];
  const tenders = tenderIds.length
    ? await Tender.find({ _id: { $in: tenderIds } })
        .select('title referenceNumber buyer currency submissionDeadline')
        .lean()
    : [];
  const tenderMap = new Map(tenders.map((row) => [String(row._id), row]));

  return {
    items: rows.map((row) => {
      const tender = tenderMap.get(String(row.tenderId));
      return {
        id: row._id.toString(),
        tenderId: String(row.tenderId),
        tender: tender
          ? {
              id: String(tender._id),
              title: tender.title,
              referenceNumber: tender.referenceNumber || '',
              buyer: tender.buyer || '',
              currency: tender.currency || 'USD',
              submissionDeadline: tender.submissionDeadline || null,
            }
          : null,
        status: row.status,
        version: row.version || 1,
        generationMode: row.generationMode || 'rules',
        readiness: row.readiness || {},
        summary: row.summary || {},
        sectionCount: row.sectionCount || 0,
        requirementsMapped: row.requirementsMapped || 0,
        exportCount: row.exportCount || 0,
        lastExportedAt: row.lastExportedAt || null,
        errorMessage: row.errorMessage || '',
        approvedAt: row.approvedAt || null,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    }),
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}
