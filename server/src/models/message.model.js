import mongoose from 'mongoose';

export const MESSAGE_ROLES = ['user', 'assistant'];

const citationSchema = new mongoose.Schema(
  {
    index: { type: Number, default: 0 },
    documentId: { type: String, default: '' },
    documentName: { type: String, default: '' },
    pageStart: { type: Number, default: 1 },
    pageEnd: { type: Number, default: 1 },
    sectionTitle: { type: String, default: '' },
    sectionType: { type: String, default: '' },
    chunkType: { type: String, default: 'text' },
    score: { type: Number, default: 0 },
    excerpt: { type: String, default: '' },
  },
  { _id: false }
);

/**
 * One chat message. Assistant messages keep the citations and the retrieval/LLM
 * metadata that produced them, so a stored answer can be audited later.
 */
const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
    role: { type: String, enum: MESSAGE_ROLES, required: true },
    content: { type: String, required: true, maxlength: 20000 },
    citations: { type: [citationSchema], default: [] },
    confidence: { type: String, enum: ['high', 'medium', 'low', ''], default: '' },
    insufficientEvidence: { type: Boolean, default: false },
    retrieval: { type: mongoose.Schema.Types.Mixed, default: null },
    llm: { type: mongoose.Schema.Types.Mixed, default: null },
    usage: { type: mongoose.Schema.Types.Mixed, default: null },
    latencyMs: { type: Number, default: 0, min: 0 },
    error: { type: String, default: '' },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ owner: 1, createdAt: -1 });
messageSchema.index({ 'llm.provider': 1, createdAt: -1 });

messageSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    conversationId: this.conversationId?.toString?.() ?? String(this.conversationId),
    role: this.role,
    content: this.content,
    citations: (this.citations || []).map((citation) => ({
      index: citation.index,
      documentId: citation.documentId,
      documentName: citation.documentName,
      pageStart: citation.pageStart,
      pageEnd: citation.pageEnd,
      sectionTitle: citation.sectionTitle,
      sectionType: citation.sectionType,
      chunkType: citation.chunkType,
      score: citation.score,
      excerpt: citation.excerpt,
    })),
    confidence: this.confidence || '',
    insufficientEvidence: Boolean(this.insufficientEvidence),
    retrieval: this.retrieval || null,
    llm: this.llm || null,
    usage: this.usage || null,
    latencyMs: this.latencyMs || 0,
    error: this.error || '',
    createdAt: this.createdAt,
  };
};

export const Message = mongoose.model('Message', messageSchema);
