import mongoose from 'mongoose';

export const UPLOAD_STATUSES = ['uploaded', 'failed'];
export const PROCESSING_STATUSES = ['pending', 'processing', 'completed', 'failed'];

const pageSchema = new mongoose.Schema(
  {
    pageNumber: { type: Number, required: true },
    charCount: { type: Number, default: 0 },
    isScanned: { type: Boolean, default: false },
    ocrApplied: { type: Boolean, default: false },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileExtension: { type: String, required: true },
    fileSize: { type: Number, required: true, min: 0 },
    storageKey: { type: String, required: true, unique: true },
    storageProvider: { type: String, required: true, default: 'local' },
    // Tender documents always carry a tenderId. Company knowledge-base files
    // (Phase 8) have no tender, so the field is optional rather than fabricated.
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', default: null, index: true },
    scope: { type: String, enum: ['tender', 'company'], default: 'tender', index: true },
    companyProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CompanyProfile',
      default: null,
      index: true,
    },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    uploadStatus: { type: String, enum: UPLOAD_STATUSES, default: 'uploaded', index: true },
    processingStatus: {
      type: String,
      enum: PROCESSING_STATUSES,
      default: 'pending',
      index: true,
    },
    uploadedAt: { type: Date, default: Date.now },
    checksum: { type: String, required: true, index: true },
    pageCount: { type: Number, default: 0, min: 0 },
    errorMessage: { type: String, default: '' },
    textPreview: { type: String, default: '' },
    extraction: {
      type: new mongoose.Schema(
        {
          fileType: { type: String, default: '' },
          pageCount: { type: Number, default: 0 },
          pages: { type: [pageSchema], default: [] },
          metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
          warnings: { type: [String], default: [] },
          processedAt: { type: Date, default: null },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
    processingAttempts: { type: Number, default: 0, min: 0 },
    lastProcessedAt: { type: Date, default: null },

    // ---- Phase 4: document intelligence summaries -------------------------
    // Full page text is stored in the DocumentPage collection, not here.
    extractionVersion: { type: Number, default: 0, min: 0 },
    processorVersion: { type: String, default: '' },
    sectionCount: { type: Number, default: 0, min: 0 },
    requirementCount: { type: Number, default: 0, min: 0 },
    tableCount: { type: Number, default: 0, min: 0 },
    content: {
      type: new mongoose.Schema(
        {
          storage: { type: String, default: 'mongodb' },
          pagesStored: { type: Number, default: 0 },
          charCount: { type: Number, default: 0 },
          storedAt: { type: Date, default: null },
        },
        { _id: false }
      ),
      default: null,
    },
    quality: {
      type: new mongoose.Schema(
        {
          textCoverage: { type: Number, default: 0 },
          pagesWithText: { type: Number, default: 0 },
          pagesWithoutText: { type: Number, default: 0 },
          scannedPages: { type: Number, default: 0 },
          ocrPages: { type: Number, default: 0 },
          totalCharacters: { type: Number, default: 0 },
        },
        { _id: false }
      ),
      default: null,
    },
    ocr: {
      type: new mongoose.Schema(
        {
          enabled: { type: Boolean, default: false },
          available: { type: Boolean, default: false },
          engine: { type: String, default: '' },
          reason: { type: String, default: '' },
          pagesAttempted: { type: Number, default: 0 },
          appliedPages: { type: [Number], default: [] },
        },
        { _id: false }
      ),
      default: null,
    },

    // ---- Phase 5: vector indexing summary (details live in DocumentIndex) --
    indexing: {
      type: new mongoose.Schema(
        {
          status: {
            type: String,
            enum: ['not-indexed', 'queued', 'indexing', 'indexed', 'failed', 'stale'],
            default: 'not-indexed',
          },
          chunkCount: { type: Number, default: 0 },
          embeddingModel: { type: String, default: '' },
          indexedAt: { type: Date, default: null },
          errorMessage: { type: String, default: '' },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  { timestamps: true }
);

documentSchema.index({ tenderId: 1, uploadedAt: -1 });
documentSchema.index({ owner: 1, checksum: 1 });
documentSchema.index({ owner: 1, tenderId: 1 });
documentSchema.index({ companyProfileId: 1, uploadedAt: -1 });

documentSchema.methods.toPublicJSON = function toPublicJSON() {
  const owner = this.owner;
  return {
    id: this._id.toString(),
    originalName: this.originalName,
    mimeType: this.mimeType,
    fileExtension: this.fileExtension,
    fileSize: this.fileSize,
    storageProvider: this.storageProvider,
    tenderId: this.tenderId ? this.tenderId.toString() : null,
    scope: this.scope || 'tender',
    companyProfileId: this.companyProfileId ? String(this.companyProfileId) : null,
    uploadStatus: this.uploadStatus,
    processingStatus: this.processingStatus,
    uploadedAt: this.uploadedAt,
    checksum: this.checksum,
    pageCount: this.pageCount,
    errorMessage: this.errorMessage,
    textPreview: this.textPreview,
    extraction: this.extraction
      ? {
          fileType: this.extraction.fileType || '',
          pageCount: this.extraction.pageCount || 0,
          pages: (this.extraction.pages || []).map((page) => ({
            pageNumber: page.pageNumber,
            charCount: page.charCount,
            isScanned: page.isScanned,
            ocrApplied: page.ocrApplied,
          })),
          metadata: this.extraction.metadata || {},
          warnings: this.extraction.warnings || [],
          processedAt: this.extraction.processedAt || null,
        }
      : null,
    processingAttempts: this.processingAttempts,
    lastProcessedAt: this.lastProcessedAt,
    extractionVersion: this.extractionVersion || 0,
    processorVersion: this.processorVersion || '',
    sectionCount: this.sectionCount || 0,
    requirementCount: this.requirementCount || 0,
    tableCount: this.tableCount || 0,
    content: this.content
      ? {
          storage: this.content.storage || 'mongodb',
          pagesStored: this.content.pagesStored || 0,
          charCount: this.content.charCount || 0,
          storedAt: this.content.storedAt || null,
        }
      : null,
    quality: this.quality
      ? {
          textCoverage: this.quality.textCoverage || 0,
          pagesWithText: this.quality.pagesWithText || 0,
          pagesWithoutText: this.quality.pagesWithoutText || 0,
          scannedPages: this.quality.scannedPages || 0,
          ocrPages: this.quality.ocrPages || 0,
          totalCharacters: this.quality.totalCharacters || 0,
        }
      : null,
    indexing: this.indexing
      ? {
          status: this.indexing.status || 'not-indexed',
          chunkCount: this.indexing.chunkCount || 0,
          embeddingModel: this.indexing.embeddingModel || '',
          indexedAt: this.indexing.indexedAt || null,
          errorMessage: this.indexing.errorMessage || '',
        }
      : null,
    ocr: this.ocr
      ? {
          enabled: Boolean(this.ocr.enabled),
          available: Boolean(this.ocr.available),
          engine: this.ocr.engine || '',
          reason: this.ocr.reason || '',
          pagesAttempted: this.ocr.pagesAttempted || 0,
          appliedPages: this.ocr.appliedPages || [],
        }
      : null,
    owner:
      owner && owner._id
        ? {
            id: owner._id.toString(),
            email: owner.email,
            displayName: owner.displayName || owner.email,
          }
        : null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const DocumentFile = mongoose.model('Document', documentSchema);
