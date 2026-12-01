import mongoose from 'mongoose';

export const CONVERSATION_SCOPES = ['tender', 'document'];

const conversationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, index: true },
    // Null for a tender-wide conversation, set for a single-document chat.
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null, index: true },
    scope: { type: String, enum: CONVERSATION_SCOPES, default: 'tender' },
    title: { type: String, default: 'New conversation', maxlength: 200 },
    messageCount: { type: Number, default: 0, min: 0 },
    lastQuestion: { type: String, default: '', maxlength: 500 },
    lastMessageAt: { type: Date, default: null },
  },
  { timestamps: true }
);

conversationSchema.index({ owner: 1, updatedAt: -1 });
conversationSchema.index({ owner: 1, tenderId: 1, scope: 1 });

conversationSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    documentId: this.documentId ? this.documentId.toString() : null,
    scope: this.scope,
    title: this.title,
    messageCount: this.messageCount || 0,
    lastQuestion: this.lastQuestion || '',
    lastMessageAt: this.lastMessageAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Conversation = mongoose.model('Conversation', conversationSchema);
