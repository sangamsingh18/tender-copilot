import crypto from 'node:crypto';
import mongoose from 'mongoose';

export const NOTE_COLORS = ['ice', 'yellow', 'mint', 'lavender', 'red', 'titanium'];
export const NOTE_PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent'];

const checklistItemSchema = new mongoose.Schema(
  {
    id: { type: String, default: () => crypto.randomUUID() },
    text: { type: String, default: '', maxlength: 500 },
    done: { type: Boolean, default: false },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, trim: true, default: 'Untitled note', maxlength: 200 },
    contentHtml: { type: String, default: '', maxlength: 200_000 },
    contentText: { type: String, default: '', maxlength: 200_000 },
    color: { type: String, enum: NOTE_COLORS, default: 'ice' },
    priority: { type: String, enum: NOTE_PRIORITIES, default: 'none' },
    category: { type: String, trim: true, default: '', maxlength: 60 },
    tags: { type: [String], default: [] },
    checklist: { type: [checklistItemSchema], default: [] },
    linkedTender: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', default: null, index: true },
    linkedBid: { type: mongoose.Schema.Types.ObjectId, ref: 'BidGeneration', default: null },
    pinned: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

noteSchema.index({ owner: 1, deletedAt: 1, archived: 1, updatedAt: -1 });
noteSchema.index({ owner: 1, linkedTender: 1 });

noteSchema.methods.toPublicJSON = function toPublicJSON() {
  const tender = this.linkedTender && typeof this.linkedTender === 'object' && this.linkedTender._id
    ? { id: String(this.linkedTender._id), title: this.linkedTender.title || '' }
    : null;
  const text = this.contentText || '';
  return {
    id: this._id.toString(),
    title: this.title || 'Untitled note',
    contentHtml: this.contentHtml || '',
    contentText: text,
    wordCount: text ? text.split(/\s+/).filter(Boolean).length : 0,
    color: this.color || 'ice',
    priority: this.priority || 'none',
    category: this.category || '',
    tags: this.tags || [],
    checklist: (this.checklist || []).map((item) => ({
      id: item.id,
      text: item.text || '',
      done: Boolean(item.done),
    })),
    linkedTender: tender ? tender : this.linkedTender ? { id: String(this.linkedTender), title: '' } : null,
    linkedBid: this.linkedBid ? String(this.linkedBid) : null,
    pinned: Boolean(this.pinned),
    archived: Boolean(this.archived),
    deletedAt: this.deletedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Note = mongoose.model('Note', noteSchema);
