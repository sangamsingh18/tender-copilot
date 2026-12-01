import mongoose from 'mongoose';

/**
 * One document per extracted page.
 *
 * Full page text lives here instead of on the Document record so a large
 * tender cannot approach the 16 MB BSON limit and so the API can page through
 * it. `extractionVersion` lets a reprocess write a new set of pages before the
 * previous set is removed, so a failed retry never destroys working content.
 */
const documentPageSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', default: null, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    extractionVersion: { type: Number, required: true, default: 1 },
    pageNumber: { type: Number, required: true, min: 1 },
    text: { type: String, default: '' },
    charCount: { type: Number, default: 0, min: 0 },
    wordCount: { type: Number, default: 0, min: 0 },
    isScanned: { type: Boolean, default: false },
    ocrApplied: { type: Boolean, default: false },
    ocrStatus: { type: String, default: 'not-needed' },
  },
  { timestamps: true }
);

documentPageSchema.index(
  { documentId: 1, extractionVersion: 1, pageNumber: 1 },
  { unique: true }
);

export const DocumentPage = mongoose.model('DocumentPage', documentPageSchema);
