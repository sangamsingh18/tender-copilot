import mongoose from 'mongoose';

const documentTableSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', default: null, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    extractionVersion: { type: Number, required: true, default: 1 },
    pageNumber: { type: Number, required: true, min: 1 },
    tableIndex: { type: Number, default: 0 },
    rowCount: { type: Number, default: 0 },
    columnCount: { type: Number, default: 0 },
    rows: { type: [[String]], default: [] },
  },
  { timestamps: true }
);

documentTableSchema.index({ documentId: 1, extractionVersion: 1, pageNumber: 1 });

export const DocumentTable = mongoose.model('DocumentTable', documentTableSchema);
