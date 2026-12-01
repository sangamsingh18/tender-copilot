import { env } from '../config/env.js';
import { DocumentFile } from '../models/document.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { DocumentSection } from '../models/document-section.model.js';
import { DocumentTable } from '../models/document-table.model.js';
import { Requirement, REQUIREMENT_CATEGORIES, MANDATORY_VALUES } from '../models/requirement.model.js';
import { getStorage } from './storage/index.js';
import { syncTenderDocumentCounts } from './document.service.js';
import { scheduleIndexing } from './indexing.service.js';

const MAX_PAGES_STORED = 1000;
const MAX_PAGE_TEXT = 2_000_000;
const INSERT_CHUNK = 200;
const SECTION_TYPES = new Set([
  'executive_summary',
  'scope_of_work',
  'eligibility_criteria',
  'technical_specifications',
  'financial_requirements',
  'submission_requirements',
  'important_deadlines',
  'terms_and_conditions',
  'penalty_clauses',
  'payment_terms',
  'warranty_requirements',
  'evaluation_criteria',
  'annexes',
  'other',
]);

function trimErrorMessage(message) {
  return String(message || 'Processing failed').slice(0, 500);
}

const num = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const clamp01 = (value) => Math.min(1, Math.max(0, num(value)));

const text = (value, maxLength = MAX_PAGE_TEXT) => String(value ?? '').slice(0, maxLength);

function normalisePages(result) {
  const raw = Array.isArray(result?.pages) ? result.pages : [];
  return raw.slice(0, MAX_PAGES_STORED).map((page, index) => {
    const pageText = text(page?.text);
    return {
      pageNumber: num(page?.pageNumber, index + 1) || index + 1,
      text: pageText,
      charCount: pageText.length,
      wordCount: pageText ? pageText.split(/\s+/).filter(Boolean).length : 0,
      isScanned: Boolean(page?.isScanned),
      ocrApplied: Boolean(page?.ocrApplied),
      ocrStatus: text(page?.ocrStatus, 40) || 'not-needed',
    };
  });
}

function normaliseSections(result) {
  const raw = Array.isArray(result?.sections) ? result.sections : [];
  return raw.slice(0, 500).map((section, index) => ({
    key: text(section?.key, 200) || `section-${index}`,
    title: text(section?.title, 300) || 'Untitled section',
    type: SECTION_TYPES.has(section?.type) ? section.type : 'other',
    startPage: Math.max(1, num(section?.startPage, 1)),
    endPage: Math.max(1, num(section?.endPage, num(section?.startPage, 1))),
    charCount: Math.max(0, num(section?.charCount)),
    confidence: clamp01(section?.confidence),
    method: text(section?.method, 60) || 'rule-based-heading',
  }));
}

function normaliseTables(result) {
  const raw = Array.isArray(result?.tables) ? result.tables : [];
  return raw.slice(0, 200).map((table, index) => {
    const rows = (Array.isArray(table?.rows) ? table.rows : [])
      .slice(0, 200)
      .map((row) => (Array.isArray(row) ? row.slice(0, 40).map((cell) => text(cell, 2000)) : []));
    return {
      pageNumber: Math.max(1, num(table?.pageNumber, 1)),
      tableIndex: num(table?.index, index),
      rowCount: rows.length,
      columnCount: rows.reduce((max, row) => Math.max(max, row.length), 0),
      rows,
    };
  });
}

function normaliseRequirements(result) {
  const raw = Array.isArray(result?.requirements) ? result.requirements : [];
  return raw.slice(0, 400).map((item, index) => ({
    title: text(item?.title, 400) || text(item?.sourceText, 400) || 'Requirement',
    description: text(item?.description ?? item?.sourceText, 4000),
    category: REQUIREMENT_CATEGORIES.includes(item?.category) ? item.category : 'General',
    mandatory: MANDATORY_VALUES.includes(item?.mandatory) ? item.mandatory : 'unspecified',
    needsReview: item?.needsReview !== false,
    sourcePage: Math.max(1, num(item?.sourcePage, 1)),
    sourceText: text(item?.sourceText, 4000),
    sectionTitle: text(item?.sectionTitle, 300),
    sectionType: text(item?.sectionType, 60),
    confidence: clamp01(item?.confidence),
    method: text(item?.method, 60) || 'rule-based-modal',
    order: index,
  }));
}

function normaliseQuality(result, pages) {
  const quality = result?.quality || {};
  return {
    textCoverage: clamp01(quality.textCoverage),
    pagesWithText: num(quality.pagesWithText, pages.filter((page) => page.charCount > 0).length),
    pagesWithoutText: num(quality.pagesWithoutText, pages.filter((page) => page.charCount === 0).length),
    scannedPages: num(quality.scannedPages),
    ocrPages: num(quality.ocrPages),
    totalCharacters: num(quality.totalCharacters, pages.reduce((sum, page) => sum + page.charCount, 0)),
  };
}

function normaliseOcr(result) {
  const ocr = result?.ocr || {};
  return {
    enabled: Boolean(ocr.enabled),
    available: Boolean(ocr.available),
    engine: text(ocr.engine, 40),
    reason: text(ocr.reason, 300),
    pagesAttempted: num(ocr.pagesAttempted),
    appliedPages: (Array.isArray(ocr.appliedPages) ? ocr.appliedPages : [])
      .slice(0, 500)
      .map((page) => num(page))
      .filter((page) => page > 0),
  };
}

/** Page summaries kept on the Document for list views (text lives in DocumentPage). */
function normaliseExtraction(result, pages) {
  return {
    fileType: text(result?.fileType, 20),
    pageCount: num(result?.pageCount, pages.length),
    pages: pages.map((page) => ({
      pageNumber: page.pageNumber,
      charCount: page.charCount,
      isScanned: page.isScanned,
      ocrApplied: page.ocrApplied,
    })),
    metadata: result?.metadata && typeof result.metadata === 'object' ? result.metadata : {},
    warnings: Array.isArray(result?.warnings) ? result.warnings.slice(0, 30).map((w) => text(w, 400)) : [],
    processedAt: new Date(),
  };
}

async function insertInChunks(model, rows) {
  for (let index = 0; index < rows.length; index += INSERT_CHUNK) {
    await model.insertMany(rows.slice(index, index + INSERT_CHUNK), { ordered: false });
  }
}

/**
 * Writes one extraction run. Rows carry the document's next extractionVersion,
 * so a failure mid-write cannot hide the previous, still-complete content.
 */
async function persistExtraction(document, result, version) {
  const pages = normalisePages(result);
  if (!pages.length) throw new Error('The extraction service returned no pages');

  const sections = normaliseSections(result);
  const tables = normaliseTables(result);
  const requirements = normaliseRequirements(result);
  const base = {
    documentId: document._id,
    tenderId: document.tenderId,
    owner: document.owner?._id ?? document.owner,
    extractionVersion: version,
  };

  await insertInChunks(DocumentPage, pages.map((page) => ({ ...base, ...page })));
  await insertInChunks(DocumentSection, sections.map((section) => ({ ...base, ...section })));
  await insertInChunks(DocumentTable, tables.map((table) => ({ ...base, ...table })));
  await insertInChunks(Requirement, requirements.map((requirement) => ({ ...base, ...requirement })));

  // Only now discard older runs.
  const stale = { documentId: document._id, extractionVersion: { $ne: version } };
  await Promise.all([
    DocumentPage.deleteMany(stale),
    DocumentSection.deleteMany(stale),
    DocumentTable.deleteMany(stale),
    Requirement.deleteMany(stale),
  ]);

  return { pages, sections, tables, requirements };
}

async function discardPartialRun(documentId, version) {
  const filter = { documentId, extractionVersion: version };
  await Promise.all([
    DocumentPage.deleteMany(filter).catch(() => undefined),
    DocumentSection.deleteMany(filter).catch(() => undefined),
    DocumentTable.deleteMany(filter).catch(() => undefined),
    Requirement.deleteMany(filter).catch(() => undefined),
  ]);
}

async function callExtractionService(document, buffer) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: document.mimeType }), document.originalName);
  form.append('documentId', document._id.toString());

  const headers = {};
  if (env.processing.apiKey) headers['x-internal-api-key'] = env.processing.apiKey;

  const url = `${env.aiServiceUrl.replace(/\/$/, '')}/api/documents/extract`;
  const attempts = Math.max(1, env.processing.retries + 1);
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        body: form,
        headers,
        signal: AbortSignal.timeout(env.processing.timeoutMs),
      });

      if (!response.ok) {
        let detail = '';
        try {
          const payload = await response.json();
          detail = payload?.detail || payload?.error || '';
        } catch {
          detail = await response.text().catch(() => '');
        }
        const error = new Error(
          `AI service error ${response.status}${detail ? `: ${detail}` : ''}`
        );
        error.status = response.status;
        // Only transient failures are retried; validation errors are final.
        const retryable = response.status >= 500 || response.status === 429 || response.status === 408;
        if (!retryable || attempt === attempts) throw error;
        lastError = error;
      } else {
        return await response.json();
      }
    } catch (err) {
      const retryable = !err.status || err.status >= 500 || err.status === 429 || err.status === 408;
      lastError = err;
      if (!retryable || attempt === attempts) throw err;
      if (err.name === 'TimeoutError' || err.name === 'AbortError') {
        // A timeout means the service may still be busy; retrying immediately is safe
        // because extraction is idempotent for a given document.
        lastError = new Error(`AI service timed out after ${env.processing.timeoutMs} ms`);
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
  }

  throw lastError ?? new Error('AI service request failed');
}

/**
 * Sends the stored file to the Python service and persists the full result.
 * The uploaded file itself is never modified or removed on failure, so a retry
 * only re-runs extraction. Existing content is replaced only after the new
 * extraction has been written successfully.
 */
export async function processDocument(documentId) {
  const document = await DocumentFile.findOneAndUpdate(
    {
      _id: documentId,
      uploadStatus: 'uploaded',
      processingStatus: { $in: ['pending', 'failed'] },
    },
    {
      $set: { processingStatus: 'processing', errorMessage: '', lastProcessedAt: new Date() },
      $inc: { processingAttempts: 1 },
    },
    { returnDocument: 'after' }
  );

  if (!document) return null;

  const version = (document.extractionVersion || 0) + 1;

  try {
    const storage = getStorage();
    const buffer = await storage.readFile(document.storageKey);
    const result = await callExtractionService(document, buffer);
    const { pages, sections, tables, requirements } = await persistExtraction(
      document,
      result,
      version
    );

    const pageCount = pages.length;
    const extractedAt = new Date();
    document.processingStatus = 'completed';
    document.pageCount = pageCount;
    document.extraction = normaliseExtraction(result, pages);
    document.textPreview = text(result?.textPreview, 4000);
    document.errorMessage = '';
    document.extractionVersion = version;
    document.processorVersion = text(result?.processorVersion, 40);
    document.sectionCount = sections.length;
    document.requirementCount = requirements.length;
    document.tableCount = tables.length;
    document.content = {
      storage: 'mongodb',
      pagesStored: pages.length,
      charCount: pages.reduce((sum, page) => sum + page.charCount, 0),
      storedAt: extractedAt,
    };
    document.quality = normaliseQuality(result, pages);
    document.ocr = normaliseOcr(result);
  } catch (err) {
    await discardPartialRun(document._id, version);
    document.processingStatus = 'failed';
    document.errorMessage = trimErrorMessage(err.message);
    console.warn(`[processing] ${document._id}: ${document.errorMessage}`);
  }

  await document.save();
  await syncTenderDocumentCounts(document.tenderId);

  // Phase 5: a successful extraction becomes searchable. Indexing runs in the
  // background so extraction latency is unchanged, and only after the pages
  // are safely persisted. Failed extractions are never indexed.
  if (document.processingStatus === 'completed' && document.extractionVersion) {
    scheduleIndexing(document._id);
  }
  return document;
}

/** Runs extraction in the background so uploads respond immediately. */
export function scheduleDocumentProcessing(documentId) {
  setImmediate(() => {
    processDocument(documentId).catch((err) => {
      console.error('[processing] unexpected failure', err);
    });
  });
}

/** Removes every derived row for a document (used on document deletion). */
export async function removeDocumentExtraction(documentId) {
  const filter = { documentId };
  await Promise.all([
    DocumentPage.deleteMany(filter),
    DocumentSection.deleteMany(filter),
    DocumentTable.deleteMany(filter),
    Requirement.deleteMany(filter),
  ]);
}
