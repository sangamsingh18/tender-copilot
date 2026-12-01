import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { DocumentFile } from '../models/document.model.js';
import { DocumentIndex } from '../models/document-index.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { RiskConfig, DEFAULT_RISK_WEIGHTS, RISK_CATEGORY_KEYS } from '../models/risk-config.model.js';
import { Tender } from '../models/tender.model.js';
import { TenderRisk, RISK_CATEGORIES, RISK_SEVERITIES, RISK_REVIEW_STATUSES } from '../models/tender-risk.model.js';
import { TenderRiskAssessment } from '../models/tender-risk-assessment.model.js';
import { assertTenderAccess } from './document.service.js';
import { ragService } from './rag.service.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';
import { enumValue, optionalEnum, pagination } from '../utils/validate.js';

/** Tenders currently being analysed in this process (prevents duplicate runs). */
const inFlight = new Set();

function ownerIdOf(resource) {
  const owner = resource?.owner;
  return String(owner?._id ?? owner ?? '');
}

function isObjectId(value) {
  return mongoose.isValidObjectId(value);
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

async function assertAssessmentAccess(assessment, user) {
  const isOwner = String(assessment.owner) === String(user._id);
  if (!isOwner && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this risk assessment');
  }
  return { isOwner, isAdmin: user.role === 'admin' && !isOwner };
}

/** The per-document index records that make evidence retrievable. */
async function indexedDocuments(tenderId) {
  const indexRows = await DocumentIndex.find({
    tenderId,
    status: 'indexed',
    chunkCount: { $gt: 0 },
  })
    .select('documentId documentName')
    .lean();
  if (!indexRows.length) return [];

  const documents = await DocumentFile.find({
    _id: { $in: indexRows.map((row) => row.documentId) },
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

/**
 * Loads the current extraction's page text. This is only used by the AI service
 * to resolve the exact page of a matched clause and to detect absent topics; the
 * assessment itself is based on retrieved chunks.
 */
async function loadPages(documents) {
  const pages = [];
  let characters = 0;
  let truncated = false;

  for (const document of documents) {
    if (characters >= env.risk.maxPageChars) {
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
      const remaining = env.risk.maxPageChars - characters;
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

export async function getRiskWeights() {
  const config = await RiskConfig.findOne({ key: 'global' }).lean();
  const weights = {};
  for (const key of RISK_CATEGORY_KEYS) {
    const configured = Number(config?.weights?.[key]);
    weights[key] = Number.isFinite(configured) ? configured : DEFAULT_RISK_WEIGHTS[key];
  }
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  if (total <= 0) return { ...DEFAULT_RISK_WEIGHTS };
  return weights;
}

export async function updateRiskWeights({ user, weights }) {
  if (!weights || typeof weights !== 'object') {
    throw httpError(400, 'weights must be an object with every risk category');
  }
  const normalised = {};
  for (const key of RISK_CATEGORY_KEYS) {
    if (weights[key] === undefined) {
      throw httpError(400, `weights.${key} is required`);
    }
    const value = Number(weights[key]);
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw httpError(400, `weights.${key} must be a number between 0 and 1`);
    }
    normalised[key] = Math.round(value * 10000) / 10000;
  }
  if (Object.values(normalised).reduce((sum, value) => sum + value, 0) <= 0) {
    throw httpError(400, 'At least one category weight must be greater than 0');
  }

  const config = await RiskConfig.findOneAndUpdate(
    { key: 'global' },
    { $set: { weights: normalised, updatedBy: user._id } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  await logActivity({
    actor: user,
    action: 'risk.weights_updated',
    entityType: 'risk-config',
    entityId: config._id,
    description: `Risk weights updated: ${JSON.stringify(normalised)}`,
  });

  return config.toPublicJSON();
}

/** Creates the assessment record and schedules the analysis. */
export async function startAssessment({ user, tenderId }) {
  const { tender, access } = await resolveTender(user, tenderId);

  const key = String(tender._id);
  // Claim the tender synchronously (before any await) so two concurrent POSTs
  // cannot both create a version for the same tender.
  if (inFlight.has(key)) {
    throw httpError(409, 'A risk assessment is already running for this tender');
  }
  inFlight.add(key);

  const active = await TenderRiskAssessment.findOne({
    tenderId: tender._id,
    assessmentStatus: { $in: ['queued', 'running'] },
  }).select('_id');
  if (active) {
    inFlight.delete(key);
    throw httpError(409, 'A risk assessment is already running for this tender', {
      assessmentId: active._id.toString(),
    });
  }

  const documents = await indexedDocuments(tender._id);
  if (!documents.length) {
    inFlight.delete(key);
    throw httpError(
      409,
      'No indexed documents are available for this tender. Index at least one completed document for AI search, then run the risk assessment.'
    );
  }

  // Keep history bounded; the oldest versions are pruned with their findings.
  const existing = await TenderRiskAssessment.find({ tenderId: tender._id })
    .sort({ analysisVersion: -1 })
    .select('_id analysisVersion')
    .lean();
  if (existing.length >= env.risk.maxVersions) {
    const stale = existing.slice(env.risk.maxVersions - 1);
    if (stale.length) {
      await TenderRisk.deleteMany({ assessmentId: { $in: stale.map((row) => row._id) } });
      await TenderRiskAssessment.deleteMany({ _id: { $in: stale.map((row) => row._id) } });
    }
  }

  const nextVersion = (existing[0]?.analysisVersion || 0) + 1;

  let assessment;
  try {
    assessment = await TenderRiskAssessment.create({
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
      .catch((err) => console.error('[risk] unexpected assessment failure', err))
      .finally(() => inFlight.delete(key));
  });

  await logActivity({
    actor: user,
    action: 'risk.assessment_started',
    entityType: 'tender',
    entityId: tender._id,
    description: `Risk assessment v${nextVersion} started for "${tender.title}"`,
  });

  return assessment;
}

/**
 * Runs the assessment. Never throws to the caller: failures are stored on the
 * assessment record with a safe message and can be retried.
 */
async function runAssessment(assessmentId) {
  const assessment = await TenderRiskAssessment.findById(assessmentId);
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
  assessment.progress = 'collecting-evidence';
  assessment.startedAt = new Date();
  assessment.completedAt = null;
  assessment.errorMessage = '';
  assessment.attempts += 1;
  await assessment.save();

  try {
    const documents = await indexedDocuments(tender._id);
    if (!documents.length) {
      throw Object.assign(
        new Error(
          'No indexed documents are available for this tender. Index a completed document and retry.'
        ),
        { status: 409 }
      );
    }

    assessment.progress = 'loading-pages';
    await assessment.save();
    const { pages, truncated } = await loadPages(documents);
    const weights = await getRiskWeights();

    assessment.progress = 'analysing';
    assessment.documents = documents.map((document) => ({
      documentId: document.documentId,
      documentName: document.documentName,
      pageCount: document.pageCount,
      extractionVersion: document.extractionVersion,
    }));
    assessment.documentIds = documents.map((document) => document.documentId);
    await assessment.save();

    const started = Date.now();
    const result = await ragService.analyzeRisk({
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
        createdAt: tender.createdAt ? new Date(tender.createdAt).toISOString() : null,
      },
      documents: documents.map((document) => ({
        documentId: String(document.documentId),
        documentName: document.documentName,
        pageCount: document.pageCount,
        extractionVersion: document.extractionVersion,
      })),
      pages,
      weights,
    });

    const payloadRisks = Array.isArray(result.risks) ? result.risks : [];
    const documentIds = new Set(documents.map((document) => String(document.documentId)));
    const mapped = [];
    let skipped = 0;

    for (const risk of payloadRisks) {
      const sourceDocumentId = String(risk.sourceDocumentId || '');
      const category = String(risk.category || '').toLowerCase();
      const severity = String(risk.severity || '').toLowerCase();
      const sourcePage = Number(risk.sourcePage);
      if (
        !risk.title ||
        !risk.sourceText ||
        !RISK_CATEGORIES.includes(category) ||
        !RISK_SEVERITIES.includes(severity) ||
        !isObjectId(sourceDocumentId) ||
        !documentIds.has(sourceDocumentId) ||
        !Number.isFinite(sourcePage) ||
        sourcePage < 1
      ) {
        skipped += 1;
        continue;
      }
      mapped.push({
        assessmentId: assessment._id,
        tenderId: assessment.tenderId,
        owner: assessment.owner,
        ruleKey: String(risk.ruleKey || '').slice(0, 120),
        dedupeKey: String(risk.dedupeKey || `${risk.ruleKey}:${sourceDocumentId}:${sourcePage}`).slice(0, 300),
        title: String(risk.title).slice(0, 300),
        description: String(risk.description || '').slice(0, 4000),
        category,
        severity,
        riskScore: clampNumber(risk.riskScore, 0, 100),
        whyItMatters: String(risk.whyItMatters || '').slice(0, 2000),
        impact: String(risk.impact || '').slice(0, 2000),
        mitigation: String(risk.mitigation || '').slice(0, 2000),
        sourceText: String(risk.sourceText).slice(0, 4000),
        sourceDocumentId,
        sourceDocumentName: String(risk.sourceDocumentName || '').slice(0, 300),
        sourcePage: Math.round(sourcePage),
        sourceChunkId: String(risk.sourceChunkId || ''),
        sectionTitle: String(risk.sectionTitle || '').slice(0, 300),
        evidence: (Array.isArray(risk.evidence) ? risk.evidence : [])
          .filter((item) => item && isObjectId(item.documentId))
          .slice(0, 5)
          .map((item) => ({
            documentId: item.documentId,
            documentName: String(item.documentName || '').slice(0, 300),
            page: Math.max(1, Math.round(Number(item.page) || 1)),
            pageStart: Math.max(1, Math.round(Number(item.pageStart) || Number(item.page) || 1)),
            pageEnd: Math.max(1, Math.round(Number(item.pageEnd) || Number(item.page) || 1)),
            sectionTitle: String(item.sectionTitle || '').slice(0, 300),
            sectionType: String(item.sectionType || 'other'),
            chunkId: String(item.chunkId || ''),
            text: String(item.text || '').slice(0, 4000),
          })),
        confidence: clampNumber(risk.confidence, 0, 1),
        aiReasoning: String(risk.aiReasoning || '').slice(0, 3000),
        source: risk.source === 'llm' ? 'llm' : 'rules',
        reviewStatus: RISK_REVIEW_STATUSES.includes(risk.reviewStatus) ? risk.reviewStatus : 'pending',
      });
    }

    await TenderRisk.deleteMany({ assessmentId: assessment._id });
    if (mapped.length) {
      try {
        await TenderRisk.insertMany(mapped, { ordered: false });
      } catch (err) {
        // A duplicate dedupeKey means the engine returned the same clause twice.
        if (err?.code !== 11000) throw err;
      }
    }

    const counts = {
      critical: mapped.filter((risk) => risk.severity === 'critical').length,
      high: mapped.filter((risk) => risk.severity === 'high').length,
      medium: mapped.filter((risk) => risk.severity === 'medium').length,
      low: mapped.filter((risk) => risk.severity === 'low').length,
    };
    const savedCount = await TenderRisk.countDocuments({ assessmentId: assessment._id });

    assessment.assessmentStatus = 'completed';
    assessment.progress = 'completed';
    assessment.analysisMode = result.analysisMode === 'hybrid' ? 'hybrid' : 'rules';
    assessment.overallRiskScore = clampNumber(result.overall?.score, 0, 100);
    assessment.overallRiskLevel = result.overall?.level || 'low';
    assessment.overallRiskLabel = result.overall?.levelLabel || 'Low Risk';
    assessment.categoryScores = (result.categories || []).map((row) => ({
      key: String(row.key || ''),
      label: String(row.label || ''),
      weight: clampNumber(row.weight, 0, 1),
      score: clampNumber(row.score, 0, 100),
      level: String(row.level || 'low'),
      levelLabel: String(row.levelLabel || ''),
      riskCount: Number(row.riskCount) || 0,
      critical: Number(row.critical) || 0,
      high: Number(row.high) || 0,
      medium: Number(row.medium) || 0,
      low: Number(row.low) || 0,
      topRisk: String(row.topRisk || ''),
    }));
    assessment.executiveSummary = String(result.executiveSummary || '').slice(0, 6000);
    assessment.highPriorityConcerns = Array.isArray(result.highPriorityConcerns)
      ? result.highPriorityConcerns.slice(0, 10)
      : [];
    assessment.recommendedActions = Array.isArray(result.recommendedActions)
      ? result.recommendedActions.slice(0, 12)
      : [];
    assessment.missingInformation = (result.missingInformation || []).slice(0, 20).map((item) => ({
      key: String(item.key || ''),
      category: String(item.category || 'documentation'),
      title: String(item.title || '').slice(0, 300),
      description: String(item.description || '').slice(0, 2000),
      suggestion: String(item.suggestion || '').slice(0, 1000),
      severity: 'needs_review',
      confidence: clampNumber(item.confidence, 0, 1),
    }));
    assessment.totalRisks = savedCount;
    assessment.criticalRisks = counts.critical;
    assessment.highRisks = counts.high;
    assessment.mediumRisks = counts.medium;
    assessment.lowRisks = counts.low;
    assessment.needsReviewRisks = mapped.filter((risk) => risk.reviewStatus === 'needs_review').length;
    assessment.scoring = result.scoring || {};
    assessment.llm = result.llm || {};
    assessment.statistics = {
      ...(result.stats || {}),
      pagesSent: pages.length,
      pagesTruncated: truncated,
      skippedRisks: skipped,
      aiDurationMs: result.stats?.durationMs || 0,
    };
    assessment.durationMs = Date.now() - started;
    assessment.completedAt = new Date();
    await assessment.save();

    await logActivity({
      actor: null,
      action: 'risk.assessment_completed',
      entityType: 'tender',
      entityId: assessment.tenderId,
      description: `Risk assessment v${assessment.analysisVersion} completed: ${savedCount} finding(s), score ${assessment.overallRiskScore}`,
    });
  } catch (err) {
    assessment.assessmentStatus = 'failed';
    assessment.progress = 'failed';
    assessment.errorMessage = String(err.message || 'Risk assessment failed').slice(0, 1000);
    assessment.completedAt = new Date();
    await assessment.save().catch(() => undefined);
    await logActivity({
      actor: null,
      action: 'risk.assessment_failed',
      entityType: 'tender',
      entityId: assessment.tenderId,
      description: `Risk assessment v${assessment.analysisVersion} failed: ${String(err.message).slice(0, 300)}`,
    }).catch(() => undefined);
    console.warn(`[risk] assessment ${assessment._id} failed: ${err.message}`);
  }
}

export async function getLatestAssessment({ user, tenderId, version }) {
  const { tender } = await resolveTender(user, tenderId);
  const documents = await indexedDocuments(tender._id);

  const filter = { tenderId: tender._id };
  if (version) {
    const parsed = Number(version);
    if (!Number.isFinite(parsed) || parsed < 1) throw httpError(400, 'version must be a positive number');
    filter.analysisVersion = parsed;
  }

  const assessment = await TenderRiskAssessment.findOne(filter).sort({ analysisVersion: -1 });
  if (!assessment) {
    return {
      assessment: null,
      risks: [],
      canAssess: documents.length > 0,
      indexedDocuments: documents.length,
    };
  }

  const risks = await TenderRisk.find({ assessmentId: assessment._id })
    .sort({ riskScore: -1, sourcePage: 1 })
    .limit(300);

  return {
    assessment: assessment.toPublicJSON(),
    risks: risks.map((risk) => risk.toPublicJSON()),
    canAssess: documents.length > 0,
    indexedDocuments: documents.length,
  };
}

export async function getAssessmentHistory({ user, tenderId, page = 1, limit = 20 }) {
  const { tender } = await resolveTender(user, tenderId);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);

  const [items, total] = await Promise.all([
    TenderRiskAssessment.find({ tenderId: tender._id })
      .sort({ analysisVersion: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
    TenderRiskAssessment.countDocuments({ tenderId: tender._id }),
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
  const assessment = await TenderRiskAssessment.findById(assessmentId);
  if (!assessment) throw httpError(404, 'Risk assessment not found');
  await assertAssessmentAccess(assessment, user);

  const risks = await TenderRisk.find({ assessmentId: assessment._id }).sort({
    riskScore: -1,
    sourcePage: 1,
  });
  const tender = await Tender.findById(assessment.tenderId)
    .select('title referenceNumber buyer estimatedValue currency submissionDeadline status')
    .lean();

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
    risks: risks.map((risk) => risk.toPublicJSON()),
  };
}

export async function listAssessmentRisks({ user, assessmentId, severity, category, reviewStatus, page, limit }) {
  if (!isObjectId(assessmentId)) throw httpError(400, 'Invalid assessment id');
  const assessment = await TenderRiskAssessment.findById(assessmentId).select(
    'owner tenderId analysisVersion'
  );
  if (!assessment) throw httpError(404, 'Risk assessment not found');
  await assertAssessmentAccess(assessment, user);

  const { page: safePage, limit: safeLimit, skip } = pagination({ page, limit });
  const filter = { assessmentId: assessment._id };
  const severityValue = optionalEnum(severity, 'severity', RISK_SEVERITIES);
  const categoryValue = optionalEnum(category, 'category', RISK_CATEGORIES);
  const reviewValue = optionalEnum(reviewStatus, 'reviewStatus', RISK_REVIEW_STATUSES);
  if (severityValue) filter.severity = severityValue;
  if (categoryValue) filter.category = categoryValue;
  if (reviewValue) filter.reviewStatus = reviewValue;

  const [items, total] = await Promise.all([
    TenderRisk.find(filter).sort({ riskScore: -1, sourcePage: 1 }).skip(skip).limit(safeLimit),
    TenderRisk.countDocuments(filter),
  ]);

  return {
    assessmentId: assessment._id.toString(),
    items: items.map((risk) => risk.toPublicJSON()),
    total,
    page: safePage,
    limit: safeLimit,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function reviewRisk({ user, riskId, reviewStatus, note }) {
  if (!isObjectId(riskId)) throw httpError(400, 'Invalid risk id');
  const risk = await TenderRisk.findById(riskId);
  if (!risk) throw httpError(404, 'Risk not found');
  const isOwner = String(risk.owner) === String(user._id);
  if (!isOwner && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this risk');
  }

  const status = enumValue(reviewStatus, 'reviewStatus', RISK_REVIEW_STATUSES);
  risk.reviewStatus = status;
  risk.reviewNote = note === undefined || note === null ? risk.reviewNote : String(note).slice(0, 2000);
  risk.reviewedBy = user._id;
  risk.reviewedAt = new Date();
  await risk.save();

  await logActivity({
    actor: user,
    action: 'risk.reviewed',
    entityType: 'risk',
    entityId: risk._id,
    description: `Risk "${risk.title}" marked ${status}`,
  });

  return risk;
}

export async function retryAssessment({ user, assessmentId }) {
  if (!isObjectId(assessmentId)) throw httpError(400, 'Invalid assessment id');
  const assessment = await TenderRiskAssessment.findById(assessmentId);
  if (!assessment) throw httpError(404, 'Risk assessment not found');
  await assertAssessmentAccess(assessment, user);

  if (assessment.assessmentStatus !== 'failed') {
    throw httpError(409, 'Only a failed assessment can be retried');
  }
  const key = String(assessment.tenderId);
  if (inFlight.has(key)) {
    throw httpError(409, 'A risk assessment is already running for this tender');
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
      .catch((err) => console.error('[risk] retry failed', err))
      .finally(() => inFlight.delete(key));
  });

  await logActivity({
    actor: user,
    action: 'risk.assessment_retried',
    entityType: 'risk-assessment',
    entityId: assessment._id,
    description: `Risk assessment v${assessment.analysisVersion} retried`,
  });

  return assessment;
}

/** Full report payload (also used for PDF rendering). */
export async function getAssessmentReport({ user, assessmentId }) {
  const { assessment, tender, risks } = await getAssessment({ user, assessmentId });
  if (assessment.assessmentStatus !== 'completed') {
    throw httpError(409, 'The risk assessment has not completed yet');
  }

  const sections = new Map();
  for (const risk of risks) {
    if (!sections.has(risk.category)) {
      sections.set(risk.category, {
        key: risk.category,
        label: risk.category.charAt(0).toUpperCase() + risk.category.slice(1),
        riskCount: 0,
        risks: [],
      });
    }
    const section = sections.get(risk.category);
    section.riskCount += 1;
    section.risks.push(risk);
  }

  const sources = [];
  const seen = new Set();
  for (const risk of risks) {
    const key = `${risk.sourceDocumentId}:${risk.sourcePage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({
      documentId: risk.sourceDocumentId,
      documentName: risk.sourceDocumentName,
      page: risk.sourcePage,
      sectionTitle: risk.sectionTitle,
      excerpt: (risk.sourceText || '').slice(0, 400),
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    analysisVersion: assessment.analysisVersion,
    analysisMode: assessment.analysisMode,
    disclaimer:
      'This assessment is an automated analysis of the tender text for bidding risk. It is not legal advice and does not replace review by qualified legal, financial or technical advisers. Verify every finding against the cited source page before relying on it.',
    tender,
    assessment,
    executiveSummary: assessment.executiveSummary,
    overall: {
      score: assessment.overallRiskScore,
      level: assessment.overallRiskLevel,
      levelLabel: assessment.overallRiskLabel,
    },
    categories: assessment.categoryScores,
    sections: Array.from(sections.values()),
    missingInformation: assessment.missingInformation,
    highPriorityConcerns: assessment.highPriorityConcerns,
    recommendedActions: assessment.recommendedActions,
    sources,
    scoring: assessment.scoring,
    statistics: assessment.statistics,
  };
}

export async function riskAdminOverview() {
  const latestByTender = await TenderRiskAssessment.aggregate([
    { $match: { assessmentStatus: 'completed' } },
    { $sort: { analysisVersion: -1 } },
    { $group: { _id: '$tenderId', doc: { $first: '$$ROOT' } } },
    { $replaceRoot: { newRoot: '$doc' } },
    { $sort: { createdAt: -1 } },
  ]);

  const latestIds = latestByTender.map((row) => row._id);
  const [statusCounts, riskTotals, categoryStats, recent, failed, tenderCounts] = await Promise.all([
    TenderRiskAssessment.aggregate([{ $group: { _id: '$assessmentStatus', count: { $sum: 1 } } }]),
    TenderRisk.aggregate([
      { $match: { assessmentId: { $in: latestIds } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          critical: { $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] } },
          high: { $sum: { $cond: [{ $eq: ['$severity', 'high'] }, 1, 0] } },
          needsReview: { $sum: { $cond: [{ $eq: ['$reviewStatus', 'needs_review'] }, 1, 0] } },
        },
      },
    ]),
    TenderRisk.aggregate([
      { $match: { assessmentId: { $in: latestIds } } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          avgScore: { $avg: '$riskScore' },
          critical: { $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] } },
          high: { $sum: { $cond: [{ $eq: ['$severity', 'high'] }, 1, 0] } },
        },
      },
      { $sort: { count: -1 } },
    ]),
    TenderRiskAssessment.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('tenderId', 'title referenceNumber')
      .select(
        'tenderId owner overallRiskScore overallRiskLevel analysisVersion assessmentStatus createdAt completedAt'
      )
      .lean(),
    TenderRiskAssessment.find({ assessmentStatus: 'failed' })
      .sort({ updatedAt: -1 })
      .limit(8)
      .populate('tenderId', 'title referenceNumber')
      .select('tenderId overallRiskScore analysisVersion attempts errorMessage updatedAt')
      .lean(),
    Tender.countDocuments(),
  ]);

  const distribution = {
    low: 0,
    moderate: 0,
    medium: 0,
    high: 0,
    critical: 0,
  };
  let scoreSum = 0;
  let highRiskTenders = 0;
  for (const row of latestByTender) {
    if (row.overallRiskLevel in distribution) distribution[row.overallRiskLevel] += 1;
    scoreSum += row.overallRiskScore || 0;
    if ((row.overallRiskScore || 0) >= 61) highRiskTenders += 1;
  }

  const status = { queued: 0, running: 0, completed: 0, failed: 0 };
  for (const row of statusCounts) {
    if (row._id in status) status[row._id] = row.count;
  }
  const totals = riskTotals[0] || {};

  return {
    assessments: {
      total: Object.values(status).reduce((sum, value) => sum + value, 0),
      byStatus: status,
      analysedTenders: latestByTender.length,
      totalTenders: tenderCounts,
      averageScore: latestByTender.length
        ? Math.round(scoreSum / latestByTender.length)
        : 0,
      highRiskTenders,
      criticalRisks: totals.critical || 0,
      highRisks: totals.high || 0,
      totalLatestRisks: totals.total || 0,
      needsReview: totals.needsReview || 0,
      distribution,
    },
    categoryStats: categoryStats.map((row) => ({
      category: row._id,
      count: row.count,
      averageScore: Math.round(row.avgScore || 0),
      critical: row.critical,
      high: row.high,
    })),
    recent: recent.map((row) => ({
      id: String(row._id),
      tenderId: row.tenderId?._id ? String(row.tenderId._id) : String(row.tenderId || ''),
      tenderTitle: row.tenderId?.title || 'Deleted tender',
      referenceNumber: row.tenderId?.referenceNumber || '',
      overallRiskScore: row.overallRiskScore || 0,
      overallRiskLevel: row.overallRiskLevel || 'low',
      analysisVersion: row.analysisVersion,
      assessmentStatus: row.assessmentStatus,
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

/** Cascade for tender deletion. */
export async function removeTenderRiskData(tenderId) {
  await TenderRisk.deleteMany({ tenderId }).catch((err) => {
    console.warn(`[risk] could not delete findings for tender ${tenderId}: ${err.message}`);
  });
  await TenderRiskAssessment.deleteMany({ tenderId }).catch((err) => {
    console.warn(`[risk] could not delete assessments for tender ${tenderId}: ${err.message}`);
  });
}

export async function getRiskConfig() {
  const [config, weights] = await Promise.all([RiskConfig.findOne({ key: 'global' }), getRiskWeights()]);
  return {
    weights,
    defaults: DEFAULT_RISK_WEIGHTS,
    categories: RISK_CATEGORY_KEYS,
    updatedAt: config?.updatedAt || null,
    updatedBy: config?.updatedBy ? String(config.updatedBy) : null,
  };
}

