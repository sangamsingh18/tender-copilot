import mongoose from 'mongoose';

export const INDEX_STATUSES = ['queued', 'indexing', 'indexed', 'failed', 'stale'];

/**
 * Vector-indexing state for one document.
 *
 * Kept separate from Document so the indexing history (chunks, embedding model,
 * failures, duration) can grow without bloating the document record, and so the
 * admin dashboard can query indexing jobs directly.
 */
const documentIndexSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      unique: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', default: null, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentName: { type: String, default: '', maxlength: 300 },
    extractionVersion: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: INDEX_STATUSES, default: 'queued', index: true },
    chunkCount: { type: Number, default: 0, min: 0 },
    createdChunks: { type: Number, default: 0, min: 0 },
    updatedChunks: { type: Number, default: 0, min: 0 },
    skippedChunks: { type: Number, default: 0, min: 0 },
    deletedChunks: { type: Number, default: 0, min: 0 },
    embeddingProvider: { type: String, default: '' },
    embeddingModel: { type: String, default: '' },
    embeddingVersion: { type: String, default: '' },
    vectorCollection: { type: String, default: '' },
    chunkSize: { type: Number, default: 0, min: 0 },
    chunkOverlap: { type: Number, default: 0, min: 0 },
    durationMs: { type: Number, default: 0, min: 0 },
    attempts: { type: Number, default: 0, min: 0 },
    errorMessage: { type: String, default: '' },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    lastIndexedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

documentIndexSchema.index({ owner: 1, status: 1 });

documentIndexSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    documentId: this.documentId?.toString?.() ?? String(this.documentId),
    tenderId: this.tenderId ? this.tenderId.toString() : null,
    documentName: this.documentName || '',
    extractionVersion: this.extractionVersion || 0,
    status: this.status,
    chunkCount: this.chunkCount || 0,
    createdChunks: this.createdChunks || 0,
    updatedChunks: this.updatedChunks || 0,
    skippedChunks: this.skippedChunks || 0,
    deletedChunks: this.deletedChunks || 0,
    embeddingProvider: this.embeddingProvider || '',
    embeddingModel: this.embeddingModel || '',
    embeddingVersion: this.embeddingVersion || '',
    collection: this.vectorCollection || this.get('collection') || '',
    chunkSize: this.chunkSize || 0,
    chunkOverlap: this.chunkOverlap || 0,
    durationMs: this.durationMs || 0,
    attempts: this.attempts || 0,
    errorMessage: this.errorMessage || '',
    startedAt: this.startedAt || null,
    completedAt: this.completedAt || null,
    lastIndexedAt: this.lastIndexedAt || null,
    updatedAt: this.updatedAt,
  };
};

export const DocumentIndex = mongoose.model('DocumentIndex', documentIndexSchema);
