import { DocumentFile } from '../models/document.model.js';
import { DocumentIndex } from '../models/document-index.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { DocumentSection } from '../models/document-section.model.js';
import { DocumentTable } from '../models/document-table.model.js';
import { Conversation } from '../models/conversation.model.js';
import { Message } from '../models/message.model.js';
import { ragService } from './rag.service.js';

/** Documents currently being indexed in this process (prevents duplicate jobs). */
const inFlight = new Set();

function ownerIdOf(resource) {
  const owner = resource?.owner;
  return String(owner?._id ?? owner ?? '');
}

async function setDocumentIndexState(documentId, state) {
  await DocumentFile.updateOne(
    { _id: documentId },
    {
      $set: {
        indexing: {
          status: state.status,
          chunkCount: state.chunkCount ?? 0,
          embeddingModel: state.embeddingModel ?? '',
          indexedAt: state.indexedAt ?? null,
          errorMessage: (state.errorMessage ?? '').slice(0, 500),
        },
      },
    }
  ).catch((err) => console.warn(`[indexing] could not update document summary: ${err.message}`));
}

/**
 * Loads exactly what the indexer needs from the Phase 4 collections: page text
 * for the current extraction version, its sections and detected tables.
 * Only completed extractions are indexable.
 */
export async function buildIndexPayload(document) {
  if (!document) throw Object.assign(new Error('Document not found'), { status: 404 });
  if (document.processingStatus !== 'completed' || !document.extractionVersion) {
    throw Object.assign(
      new Error('Only documents with completed text extraction can be indexed for AI search'),
      { status: 409 }
    );
  }

  const version = document.extractionVersion;
  const filter = { documentId: document._id, extractionVersion: version };
  const [pages, sections, tables] = await Promise.all([
    DocumentPage.find(filter).sort({ pageNumber: 1 }).select('pageNumber text').lean(),
    DocumentSection.find(filter).sort({ startPage: 1 }).select('key title type startPage endPage').lean(),
    DocumentTable.find(filter).sort({ pageNumber: 1 }).select('pageNumber tableIndex rows').lean(),
  ]);

  if (!pages.length) {
    throw Object.assign(
      new Error('No stored page text was found for this document; reprocess it first'),
      { status: 409 }
    );
  }

  return {
    documentId: document._id.toString(),
    tenderId: document.tenderId ? document.tenderId.toString() : "",
    scope: document.scope || (document.tenderId ? "tender" : "company"),
    owner: ownerIdOf(document),
    documentName: document.originalName,
    extractionVersion: version,
    pages: pages
      .filter((page) => page.text && page.text.trim())
      .map((page) => ({ pageNumber: page.pageNumber, text: page.text })),
    sections: sections.map((section) => ({
      key: section.key || '',
      title: section.title || '',
      type: section.type || 'other',
      startPage: section.startPage || 1,
      endPage: section.endPage || section.startPage || 1,
    })),
    tables: tables.map((table) => ({
      pageNumber: table.pageNumber || 1,
      index: table.tableIndex || 0,
      rows: (table.rows || []).slice(0, 200).map((row) =>
        (Array.isArray(row) ? row : []).map((cell) => String(cell ?? '').slice(0, 500))
      ),
    })),
  };
}

/**
 * Builds chunks, embeds them and upserts them into ChromaDB, then records the
 * result on DocumentIndex and the Document summary. Never throws to the caller
 * when used through `scheduleIndexing`; the status and error are persisted.
 */
export async function indexDocument(documentId, { force = false } = {}) {
  const id = String(documentId);
  if (inFlight.has(id)) {
    return { skipped: true, reason: 'already-indexing' };
  }
  inFlight.add(id);

  const document = await DocumentFile.findById(id).select(
    'originalName tenderId owner processingStatus extractionVersion'
  );
  if (!document) {
    inFlight.delete(id);
    return { skipped: true, reason: 'missing' };
  }

  try {
    const payload = await buildIndexPayload(document);
    const startedAt = new Date();
    await DocumentIndex.findOneAndUpdate(
      { documentId: document._id },
      {
        $set: {
          tenderId: document.tenderId,
          owner: ownerIdOf(document),
          documentName: document.originalName,
          extractionVersion: payload.extractionVersion,
          status: 'indexing',
          errorMessage: '',
          startedAt,
          completedAt: null,
        },
        $inc: { attempts: 1 },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    await setDocumentIndexState(document._id, { status: 'indexing' });

    let result;
    try {
      result = await ragService.indexDocument(payload, { force });
    } catch (err) {
      await DocumentIndex.updateOne(
        { documentId: document._id },
        {
          $set: {
            status: 'failed',
            errorMessage: String(err.message || 'Indexing failed').slice(0, 500),
            completedAt: new Date(),
          },
        }
      );
      await setDocumentIndexState(document._id, {
        status: 'failed',
        errorMessage: err.message,
      });
      console.warn(`[indexing] ${document.originalName}: ${err.message}`);
      return { ok: false, error: err.message, status: err.status || 500 };
    }

    const completedAt = new Date();
    const record = await DocumentIndex.findOneAndUpdate(
      { documentId: document._id },
      {
        $set: {
          status: 'indexed',
          chunkCount: result.chunks || 0,
          createdChunks: result.created || 0,
          updatedChunks: result.updated || 0,
          skippedChunks: result.skipped || 0,
          deletedChunks: result.deleted || 0,
          embeddingProvider: result.embedding?.provider || '',
          embeddingModel: result.embedding?.model || '',
          embeddingVersion: result.embedding?.version || '',
          vectorCollection: result.collection || '',
          chunkSize: result.chunking?.chunkSize || 0,
          chunkOverlap: result.chunking?.chunkOverlap || 0,
          durationMs: result.durationMs || 0,
          extractionVersion: result.extractionVersion || payload.extractionVersion,
          errorMessage: '',
          completedAt,
          lastIndexedAt: completedAt,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    await setDocumentIndexState(document._id, {
      status: 'indexed',
      chunkCount: result.chunks || 0,
      embeddingModel: result.embedding?.model || '',
      indexedAt: completedAt,
    });

    // A newer extraction or a manual force reindex invalidates stored answers?
    // No: answers cite the version they were produced from. Only stale markers
    // matter, so clear any previous failure flag.
    return { ok: true, index: record?.toPublicJSON?.() ?? null, result };
  } catch (err) {
    const status = err.status || 500;
    await DocumentIndex.updateOne(
      { documentId: document._id },
      { $set: { status: 'failed', errorMessage: String(err.message).slice(0, 500), completedAt: new Date() } },
      { upsert: true }
    ).catch(() => undefined);
    await setDocumentIndexState(document._id, { status: 'failed', errorMessage: err.message });
    return { ok: false, error: err.message, status };
  } finally {
    inFlight.delete(id);
  }
}

/** Runs indexing after the response has been sent. */
export function scheduleIndexing(documentId, options = {}) {
  setImmediate(() => {
    indexDocument(documentId, options).catch((err) => {
      console.error('[indexing] unexpected failure', err);
    });
  });
}

/** Marks a document's vectors as out of date (used before reprocessing). */
export async function markIndexStale(documentId) {
  await Promise.all([
    DocumentIndex.updateOne({ documentId }, { $set: { status: 'stale' } }),
    setDocumentIndexState(documentId, { status: 'stale' }),
  ]);
}

export async function getIndexStatus(document) {
  const record = await DocumentIndex.findOne({ documentId: document._id }).lean();
  return {
    documentId: document._id.toString(),
    processingStatus: document.processingStatus,
    extractionVersion: document.extractionVersion || 0,
    index: record
      ? {
          status: record.status,
          chunkCount: record.chunkCount || 0,
          attempts: record.attempts || 0,
          embeddingProvider: record.embeddingProvider || '',
          embeddingModel: record.embeddingModel || '',
          chunkSize: record.chunkSize || 0,
          chunkOverlap: record.chunkOverlap || 0,
          durationMs: record.durationMs || 0,
          errorMessage: record.errorMessage || '',
          lastIndexedAt: record.lastIndexedAt || null,
          startedAt: record.startedAt || null,
          completedAt: record.completedAt || null,
        }
      : null,
    indexed: Boolean(record && record.status === 'indexed'),
    canIndex: document.processingStatus === 'completed' && Boolean(document.extractionVersion),
  };
}

/**
 * Removes a document's vectors, index record and any document-scoped
 * conversations. Best-effort: a vector-store failure is logged, never fatal.
 */
export async function removeDocumentIndex(documentId) {
  try {
    await ragService.deleteDocument(String(documentId));
  } catch (err) {
    console.warn(`[indexing] vector cleanup failed for ${documentId}: ${err.message}`);
  }

  const conversations = await Conversation.find({ documentId }).select('_id').lean();
  if (conversations.length) {
    await Message.deleteMany({ conversationId: { $in: conversations.map((row) => row._id) } });
    await Conversation.deleteMany({ _id: { $in: conversations.map((row) => row._id) } });
  }
  await DocumentIndex.deleteOne({ documentId }).catch(() => undefined);
}

/** Removes every vector and chat for a tender (used on tender deletion). */
export async function removeTenderIndex(tenderId) {
  try {
    await ragService.deleteTender(String(tenderId));
  } catch (err) {
    console.warn(`[indexing] tender vector cleanup failed for ${tenderId}: ${err.message}`);
  }
  const conversations = await Conversation.find({ tenderId }).select('_id').lean();
  if (conversations.length) {
    await Message.deleteMany({ conversationId: { $in: conversations.map((row) => row._id) } });
    await Conversation.deleteMany({ _id: { $in: conversations.map((row) => row._id) } });
  }
  await DocumentIndex.deleteMany({ tenderId }).catch(() => undefined);
}

/** Platform-wide indexing statistics for the admin dashboard. */
export async function indexingOverview() {
  const [totals, recent, failed] = await Promise.all([
    DocumentIndex.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          chunks: { $sum: '$chunkCount' },
          failures: { $sum: '$attempts' },
        },
      },
    ]),
    DocumentIndex.find()
      .sort({ updatedAt: -1 })
      .limit(8)
      .select('documentName status chunkCount embeddingModel durationMs errorMessage updatedAt tenderId owner')
      .lean(),
    DocumentIndex.find({ status: 'failed' })
      .sort({ updatedAt: -1 })
      .limit(8)
      .select('documentName status chunkCount attempts errorMessage updatedAt')
      .lean(),
  ]);

  const byStatus = { indexed: 0, indexing: 0, queued: 0, failed: 0, stale: 0 };
  let totalChunks = 0;
  for (const row of totals) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
    totalChunks += row.chunks || 0;
  }

  return {
    indexedDocuments: byStatus.indexed,
    totalIndexedDocuments: Object.values(byStatus).reduce((sum, value) => sum + value, 0),
    totalChunks,
    failures: byStatus.failed,
    byStatus,
    recent: recent.map((row) => ({
      id: String(row._id),
      documentName: row.documentName || 'Document',
      status: row.status,
      chunkCount: row.chunkCount || 0,
      embeddingModel: row.embeddingModel || '',
      durationMs: row.durationMs || 0,
      errorMessage: row.errorMessage || '',
      updatedAt: row.updatedAt,
    })),
    failedJobs: failed.map((row) => ({
      id: String(row._id),
      documentName: row.documentName || 'Document',
      chunkCount: row.chunkCount || 0,
      attempts: row.attempts || 0,
      errorMessage: row.errorMessage || '',
      updatedAt: row.updatedAt,
    })),
  };
}
