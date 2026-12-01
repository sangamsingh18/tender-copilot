import fs from 'node:fs/promises';
import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import { uploadTenderDocuments } from '../middleware/upload.js';
import { DocumentFile } from '../models/document.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { DocumentSection } from '../models/document-section.model.js';
import { Requirement, REQUIREMENT_CATEGORIES } from '../models/requirement.model.js';
import { Tender } from '../models/tender.model.js';
import {
  assertDocumentAccess,
  assertTenderAccess,
  createDocumentFromUpload,
  listDocumentsForUser,
  removeDocument,
  syncTenderDocumentCounts,
} from '../services/document.service.js';
import { scheduleDocumentProcessing } from '../services/document-processing.service.js';
import {
  getIndexStatus,
  indexDocument,
  markIndexStale,
  scheduleIndexing,
} from '../services/indexing.service.js';
import { aiRateLimit } from '../middleware/rate-limit.js';
import { getStorage } from '../services/storage/index.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';

function validateId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw httpError(400, `Invalid ${label} id`);
  }
}

async function loadTenderForUser(tenderId, user) {
  validateId(tenderId, 'tender');
  const tender = await Tender.findById(tenderId);
  if (!tender) throw httpError(404, 'Tender not found');
  const access = await assertTenderAccess(tender, user);
  return { tender, access };
}

async function loadDocumentForUser(documentId, user) {
  validateId(documentId, 'document');
  const document = await DocumentFile.findById(documentId).populate('owner', 'email displayName');
  if (!document) throw httpError(404, 'Document not found');
  const access = assertDocumentAccess(document, user);
  return { document, access };
}

function parseIntParam(value, fallback, min, max) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function requireExtractedContent(document) {
  if (document.processingStatus !== 'completed' || !document.extractionVersion) {
    throw httpError(409, 'No extracted content is available for this document yet');
  }
  return document.extractionVersion;
}

function pageJSON(page, { includeText = true } = {}) {
  const json = {
    pageNumber: page.pageNumber,
    charCount: page.charCount,
    wordCount: page.wordCount,
    isScanned: page.isScanned,
    ocrApplied: page.ocrApplied,
    ocrStatus: page.ocrStatus,
  };
  if (includeText) json.text = page.text;
  return json;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function contentDisposition(filename) {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

/** Mounted at /api/tenders/:id/documents */
export const tenderDocumentsRouter = Router({ mergeParams: true });
tenderDocumentsRouter.use(requireAuth);

tenderDocumentsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { tender, access } = await loadTenderForUser(req.params.id, req.user);

    const query = DocumentFile.find({ tenderId: tender._id })
      .sort({ uploadedAt: -1 })
      .select('-storageKey');
    if (access.isAdmin) query.populate('owner', 'email displayName');

    const items = await query;
    res.json({
      tenderId: tender._id.toString(),
      items: items.map((document) => document.toPublicJSON()),
      total: items.length,
    });
  })
);

tenderDocumentsRouter.post(
  '/',
  uploadTenderDocuments,
  asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (!files.length) {
      throw httpError(400, 'Attach at least one PDF or DOCX file in the "files" field');
    }

    let tender;
    try {
      ({ tender } = await loadTenderForUser(req.params.id, req.user));
    } catch (err) {
      await Promise.all(
        files.map((file) => fs.unlink(file.path).catch(() => undefined))
      );
      throw err;
    }

    const documents = [];
    const errors = [];

    for (const file of files) {
      try {
        const document = await createDocumentFromUpload({ file, tender, user: req.user });
        documents.push(document);
      } catch (err) {
        await fs.unlink(file.path).catch(() => undefined);
        errors.push({
          fileName: file.originalname,
          status: err.status || 500,
          error: err.message,
          duplicate: Boolean(err.details?.duplicate),
          documentId: err.details?.documentId,
        });
      }
    }

    for (const document of documents) {
      scheduleDocumentProcessing(document._id);
      await logActivity({
        actor: req.user,
        action: 'document.uploaded',
        entityType: 'document',
        entityId: document._id,
        description: `Uploaded "${document.originalName}" (${Math.round(document.fileSize / 1024)} KB) to "${tender.title}"`,
        req,
      });
    }

    await syncTenderDocumentCounts(tender._id);

    if (!documents.length) {
      const first = errors[0] ?? { status: 400, error: 'Upload failed' };
      return res.status(first.status || 400).json({
        error: first.error,
        details: errors,
      });
    }

    return res.status(201).json({
      documents: documents.map((document) => document.toPublicJSON()),
      errors,
      uploaded: documents.length,
      rejected: errors.length,
    });
  })
);

/** Mounted at /api/documents */
export const documentsRouter = Router();
documentsRouter.use(requireAuth);

/** Owner-scoped document library across tenders and company knowledge. */
documentsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await listDocumentsForUser({ user: req.user, query: req.query });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

documentsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { document, access } = await loadDocumentForUser(req.params.id, req.user);
    const tender = await Tender.findById(document.tenderId).select(
      'title referenceNumber owner'
    );

    if (access.isAdmin) {
      await logActivity({
        actor: req.user,
        action: 'document.viewed_by_admin',
        entityType: 'document',
        entityId: document._id,
        description: `Admin viewed "${document.originalName}"`,
        req,
      });
    }

    res.json({
      document: document.toPublicJSON(),
      tender: tender ? tender.toPublicJSON() : null,
    });
  })
);

/**
 * Paginated extracted page text. One page per record keeps large tenders well
 * below MongoDB's document size limit.
 */
documentsRouter.get(
  '/:id/content',
  asyncHandler(async (req, res) => {
    const { document } = await loadDocumentForUser(req.params.id, req.user);
    const version = requireExtractedContent(document);
    const pageCount = document.pageCount || 0;
    const limit = parseIntParam(req.query.limit, 3, 1, 20);
    const startPage = parseIntParam(req.query.page, 1, 1, Math.max(1, pageCount));
    const includeText = req.query.text !== '0';

    const pages = await DocumentPage.find({
      documentId: document._id,
      extractionVersion: version,
      pageNumber: { $gte: startPage, $lt: startPage + limit },
    })
      .sort({ pageNumber: 1 })
      .lean();

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      documentId: document._id.toString(),
      pageCount,
      startPage,
      limit,
      processorVersion: document.processorVersion || '',
      content: document.content,
      quality: document.quality,
      ocr: document.ocr,
      pages: pages.map((page) => pageJSON(page, { includeText })),
    });
  })
);

/** A single page's full text. */
documentsRouter.get(
  '/:id/pages/:pageNumber',
  asyncHandler(async (req, res) => {
    const { document } = await loadDocumentForUser(req.params.id, req.user);
    const version = requireExtractedContent(document);
    const pageNumber = Number.parseInt(req.params.pageNumber, 10);
    if (!Number.isFinite(pageNumber) || pageNumber < 1) {
      throw httpError(400, 'Invalid page number');
    }

    const page = await DocumentPage.findOne({
      documentId: document._id,
      extractionVersion: version,
      pageNumber,
    }).lean();
    if (!page) throw httpError(404, 'Page not found for this document');

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      documentId: document._id.toString(),
      pageCount: document.pageCount,
      page: pageJSON(page),
    });
  })
);

/** Complete extracted text as a plain-text attachment. */
documentsRouter.get(
  '/:id/full-text',
  asyncHandler(async (req, res) => {
    const { document, access } = await loadDocumentForUser(req.params.id, req.user);
    const version = requireExtractedContent(document);

    const pages = await DocumentPage.find({ documentId: document._id, extractionVersion: version })
      .sort({ pageNumber: 1 })
      .select('pageNumber text')
      .lean();

    if (!pages.length) throw httpError(404, 'No extracted text is stored for this document');

    if (access.isAdmin) {
      await logActivity({
        actor: req.user,
        action: 'document.text_viewed_by_admin',
        entityType: 'document',
        entityId: document._id,
        description: `Admin downloaded extracted text for "${document.originalName}"`,
        req,
      });
    }

    const body = pages
      .map((page) => `--- Page ${page.pageNumber} ---\n${page.text || ''}`)
      .join('\n\n');
    const baseName = document.originalName.replace(/\.[^.]+$/, '') || 'document';
    const safeName = baseName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.txt"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(body);
  })
);

/** Detected document sections with page ranges. */
documentsRouter.get(
  '/:id/sections',
  asyncHandler(async (req, res) => {
    const { document } = await loadDocumentForUser(req.params.id, req.user);
    const version = requireExtractedContent(document);

    const filter = { documentId: document._id, extractionVersion: version };
    if (req.query.type) {
      filter.type = String(req.query.type).slice(0, 60);
    }

    const sections = await DocumentSection.find(filter).sort({ startPage: 1, _id: 1 }).lean();

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      documentId: document._id.toString(),
      pageCount: document.pageCount,
      total: sections.length,
      items: sections.map((section) => ({
        id: section._id.toString(),
        key: section.key,
        title: section.title,
        type: section.type,
        startPage: section.startPage,
        endPage: section.endPage,
        charCount: section.charCount,
        confidence: section.confidence,
        method: section.method,
      })),
    });
  })
);

/** Paginated rule-based requirement candidates with source references. */
documentsRouter.get(
  '/:id/requirements',
  asyncHandler(async (req, res) => {
    const { document } = await loadDocumentForUser(req.params.id, req.user);
    const version = requireExtractedContent(document);

    const page = parseIntParam(req.query.page, 1, 1, 10_000);
    const limit = parseIntParam(req.query.limit, 20, 1, 100);
    const filter = { documentId: document._id, extractionVersion: version };

    if (req.query.category && REQUIREMENT_CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }
    if (req.query.mandatory && ['mandatory', 'optional', 'unspecified'].includes(req.query.mandatory)) {
      filter.mandatory = req.query.mandatory;
    }
    if (req.query.review === 'true' || req.query.review === 'false') {
      filter.needsReview = req.query.review === 'true';
    }
    if (req.query.search) {
      const pattern = new RegExp(escapeRegex(String(req.query.search).slice(0, 200)), 'i');
      filter.$or = [{ title: pattern }, { description: pattern }, { sourceText: pattern }];
    }

    const [items, total, byCategory] = await Promise.all([
      Requirement.find(filter)
        .sort({ sourcePage: 1, order: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Requirement.countDocuments(filter),
      Requirement.aggregate([
        { $match: { documentId: document._id, extractionVersion: version } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      documentId: document._id.toString(),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
      categories: Object.fromEntries(byCategory.map((row) => [row._id, row.count])),
      items: items.map((item) => item.toPublicJSON()),
    });
  })
);

/** Lightweight processing status for polling. */
documentsRouter.get(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { document } = await loadDocumentForUser(req.params.id, req.user);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      documentId: document._id.toString(),
      processingStatus: document.processingStatus,
      uploadStatus: document.uploadStatus,
      errorMessage: document.errorMessage,
      pageCount: document.pageCount,
      sectionCount: document.sectionCount || 0,
      requirementCount: document.requirementCount || 0,
      processorVersion: document.processorVersion || '',
      processingAttempts: document.processingAttempts,
      lastProcessedAt: document.lastProcessedAt,
      quality: document.quality,
      ocr: document.ocr,
    });
  })
);

/** Vector-indexing status for the AI search / chat features. */
documentsRouter.get(
  '/:id/index-status',
  asyncHandler(async (req, res) => {
    const { document } = await loadDocumentForUser(req.params.id, req.user);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(await getIndexStatus(document));
  })
);

/**
 * Indexes the stored extraction into ChromaDB. Runs inline so the caller learns
 * whether embedding actually succeeded (a few seconds for a normal tender).
 */
documentsRouter.post(
  '/:id/index',
  aiRateLimit,
  asyncHandler(async (req, res) => {
    const { document, access } = await loadDocumentForUser(req.params.id, req.user);
    if (document.processingStatus !== 'completed' || !document.extractionVersion) {
      throw httpError(409, 'Only documents with completed text extraction can be indexed');
    }

    const force = req.query.force === 'true' || req.body?.force === true;
    const result = await indexDocument(document._id, { force });

    if (!result.ok && !result.skipped) {
      throw httpError(
        result.status === 422 ? 422 : 503,
        `Indexing failed: ${result.error || 'unknown error'}`
      );
    }

    await logActivity({
      actor: req.user,
      action: access.isAdmin ? 'document.indexed_by_admin' : 'document.indexed',
      entityType: 'document',
      entityId: document._id,
      description: `${result.skipped ? 'Indexing already in progress for' : 'Indexed'} "${document.originalName}"`,
      req,
    });

    const fresh = await DocumentFile.findById(document._id);
    res.json({
      document: fresh.toPublicJSON(),
      index: result.index,
      skipped: Boolean(result.skipped),
      reason: result.reason || '',
    });
  })
);

/** Queues indexing without waiting (used after extraction completes). */
documentsRouter.post(
  '/:id/index/async',
  aiRateLimit,
  asyncHandler(async (req, res) => {
    const { document } = await loadDocumentForUser(req.params.id, req.user);
    if (document.processingStatus !== 'completed') {
      throw httpError(409, 'Only documents with completed text extraction can be indexed');
    }
    scheduleIndexing(document._id, { force: req.query.force === 'true' });
    res.status(202).json({ ok: true, queued: true, documentId: document._id.toString() });
  })
);

documentsRouter.get(
  '/:id/download',
  asyncHandler(async (req, res, next) => {
    const { document, access } = await loadDocumentForUser(req.params.id, req.user);
    if (document.uploadStatus !== 'uploaded') {
      throw httpError(409, 'This document is not available for download');
    }

    const storage = getStorage();
    if (!(await storage.exists(document.storageKey))) {
      throw httpError(404, 'The stored file could not be found');
    }

    if (access.isAdmin) {
      await logActivity({
        actor: req.user,
        action: 'document.downloaded_by_admin',
        entityType: 'document',
        entityId: document._id,
        description: `Admin downloaded "${document.originalName}"`,
        req,
      });
    }

    res.setHeader('Content-Type', document.mimeType);
    res.setHeader('Content-Length', document.fileSize);
    res.setHeader('Content-Disposition', contentDisposition(document.originalName));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const stream = storage.createReadStream(document.storageKey);
    stream.on('error', (err) => {
      console.error(`[download] ${document._id}: ${err.message}`);
      if (!res.headersSent) next(httpError(500, 'Could not read the stored file'));
      else res.destroy();
    });
    stream.pipe(res);
  })
);

documentsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { document, access } = await loadDocumentForUser(req.params.id, req.user);

    await removeDocument(document);
    await logActivity({
      actor: req.user,
      action: access.isAdmin ? 'document.deleted_by_admin' : 'document.deleted',
      entityType: 'document',
      entityId: document._id,
      description: `${access.isAdmin ? 'Admin deleted' : 'Deleted'} "${document.originalName}"`,
      req,
    });

    res.json({ ok: true, id: document._id.toString() });
  })
);

documentsRouter.post(
  '/:id/reprocess',
  asyncHandler(async (req, res) => {
    const { document, access } = await loadDocumentForUser(req.params.id, req.user);

    if (document.uploadStatus !== 'uploaded') {
      throw httpError(409, 'Only successfully uploaded documents can be reprocessed');
    }
    if (document.processingStatus === 'processing') {
      throw httpError(409, 'This document is already being processed');
    }

    document.processingStatus = 'pending';
    document.errorMessage = '';
    await document.save();
    // The old vectors describe the old extraction; mark them stale so chat
    // refuses to answer from them until extraction and indexing finish again.
    await markIndexStale(document._id);
    scheduleDocumentProcessing(document._id);

    await logActivity({
      actor: req.user,
      action: access.isAdmin ? 'document.reprocess_by_admin' : 'document.reprocess',
      entityType: 'document',
      entityId: document._id,
      description: `Reprocessing "${document.originalName}"`,
      req,
    });

    res.status(202).json({ document: document.toPublicJSON() });
  })
);
