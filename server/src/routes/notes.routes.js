import crypto from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import { BidGeneration } from '../models/bid-generation.model.js';
import { Note, NOTE_COLORS, NOTE_PRIORITIES } from '../models/note.model.js';
import { Tender } from '../models/tender.model.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';
import { escapeRegex } from '../utils/validate.js';
import { htmlToText, sanitizeNoteHtml } from '../utils/sanitize-html.js';

const router = Router();
router.use(requireAuth);

const SORT_FIELDS = {
  updatedAt: 'updatedAt',
  createdAt: 'createdAt',
  title: 'title',
  priority: 'priority',
};

function assertId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Invalid ${label} id`);
}

async function loadOwnedNote(req, { includeDeleted = true } = {}) {
  assertId(req.params.id, 'note');
  const note = await Note.findOne({ _id: req.params.id, owner: req.user._id }).populate(
    'linkedTender',
    'title'
  );
  if (!note || (!includeDeleted && note.deletedAt)) throw httpError(404, 'Note not found');
  return note;
}

function cleanTags(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw httpError(400, 'tags must be an array');
  const tags = [];
  for (const raw of value.slice(0, 20)) {
    const tag = String(raw ?? '').trim().replace(/^#/, '').toLowerCase().slice(0, 30);
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function cleanChecklist(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw httpError(400, 'checklist must be an array');
  return value.slice(0, 100).map((item) => ({
    id: typeof item?.id === 'string' && item.id.length <= 60 ? item.id : crypto.randomUUID(),
    text: String(item?.text ?? '').slice(0, 500),
    done: Boolean(item?.done),
  }));
}

async function resolveLinks(user, body, current = {}) {
  const result = {};
  if (body.linkedTender !== undefined) {
    if (body.linkedTender === null || body.linkedTender === '') {
      result.linkedTender = null;
    } else {
      if (!mongoose.isValidObjectId(body.linkedTender)) throw httpError(400, 'Invalid tender link');
      const tender = await Tender.findOne({ _id: body.linkedTender, owner: user._id }).select('_id').lean();
      if (!tender) throw httpError(400, 'Linked tender was not found in your workspace');
      result.linkedTender = tender._id;
    }
  }
  if (body.linkedBid !== undefined) {
    if (body.linkedBid === null || body.linkedBid === '') {
      result.linkedBid = null;
    } else {
      if (!mongoose.isValidObjectId(body.linkedBid)) throw httpError(400, 'Invalid bid link');
      const bid = await BidGeneration.findOne({ _id: body.linkedBid, owner: user._id }).select('_id').lean();
      if (!bid) throw httpError(400, 'Linked bid was not found in your workspace');
      result.linkedBid = bid._id;
    }
  } else if (result.linkedTender !== undefined && current.linkedTender && result.linkedTender === null) {
    // Clearing the tender link also clears a bid link that belonged to it only if it was explicit.
  }
  return result;
}

function notePayload(body, { partial = false, user }) {
  return (async () => {
    const payload = {};
    const has = (key) => body[key] !== undefined;

    if (!partial || has('title')) {
      const title = String(body.title ?? '').trim();
      if (title.length > 200) throw httpError(400, 'Note title must be at most 200 characters');
      payload.title = title || 'Untitled note';
    }
    if (!partial || has('contentHtml')) {
      const html = sanitizeNoteHtml(body.contentHtml ?? '');
      payload.contentHtml = html;
      payload.contentText = htmlToText(html).slice(0, 200_000);
    }
    if (!partial || has('color')) {
      const color = body.color ?? 'ice';
      if (!NOTE_COLORS.includes(color)) throw httpError(400, `color must be one of: ${NOTE_COLORS.join(', ')}`);
      payload.color = color;
    }
    if (!partial || has('priority')) {
      const priority = body.priority ?? 'none';
      if (!NOTE_PRIORITIES.includes(priority)) {
        throw httpError(400, `priority must be one of: ${NOTE_PRIORITIES.join(', ')}`);
      }
      payload.priority = priority;
    }
    if (!partial || has('category')) {
      const category = String(body.category ?? '').trim();
      if (category.length > 60) throw httpError(400, 'Category must be at most 60 characters');
      payload.category = category;
    }
    if (!partial || has('tags')) {
      payload.tags = cleanTags(body.tags ?? []) ?? [];
    }
    if (!partial || has('checklist')) {
      payload.checklist = cleanChecklist(body.checklist ?? []) ?? [];
    }
    for (const key of ['pinned', 'archived']) {
      if (has(key)) {
        if (typeof body[key] !== 'boolean') throw httpError(400, `${key} must be a boolean`);
        payload[key] = body[key];
      } else if (!partial) {
        payload[key] = false;
      }
    }
    return payload;
  })();
}

/** Owner-scoped list with search, filters and counts. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const owner = req.user._id;
    const query = req.query || {};
    const trash = query.trash === 'true';
    const filter = { owner };

    if (trash) {
      filter.deletedAt = { $ne: null };
    } else {
      filter.deletedAt = null;
      if (query.archived === 'true') filter.archived = true;
      else if (query.archived === 'false') filter.archived = false;
    }
    if (query.color && NOTE_COLORS.includes(query.color)) filter.color = query.color;
    if (query.priority && NOTE_PRIORITIES.includes(query.priority)) filter.priority = query.priority;
    if (query.tag) {
      filter.tags = String(query.tag).trim().replace(/^#/, '').toLowerCase().slice(0, 30);
    }
    if (query.linkedTender) {
      if (!mongoose.isValidObjectId(query.linkedTender)) throw httpError(400, 'Invalid tender filter');
      filter.linkedTender = query.linkedTender;
    }
    if (query.search) {
      const pattern = new RegExp(escapeRegex(String(query.search).slice(0, 100)), 'i');
      filter.$or = [{ title: pattern }, { contentText: pattern }, { tags: pattern }, { category: pattern }];
    }

    const sortField = SORT_FIELDS[query.sort] || SORT_FIELDS.updatedAt;
    const sortOrder = String(query.order || '').toLowerCase() === 'asc' ? 1 : -1;
    const limit = Math.min(200, Math.max(1, Number.parseInt(query.limit, 10) || 100));

    const [items, countsRaw] = await Promise.all([
      Note.find(filter)
        .sort({ pinned: -1, [sortField]: sortOrder, _id: -1 })
        .limit(limit)
        .populate('linkedTender', 'title'),
      Note.aggregate([
        { $match: { owner } },
        {
          $group: {
            _id: null,
            total: { $sum: { $cond: [{ $eq: ['$deletedAt', null] }, 1, 0] } },
            active: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$deletedAt', null] }, { $eq: ['$archived', false] }] },
                  1,
                  0,
                ],
              },
            },
            archived: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$deletedAt', null] }, { $eq: ['$archived', true] }] },
                  1,
                  0,
                ],
              },
            },
            pinned: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$deletedAt', null] }, { $eq: ['$pinned', true] }] },
                  1,
                  0,
                ],
              },
            },
            trash: { $sum: { $cond: [{ $ne: ['$deletedAt', null] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const counts = countsRaw[0] || { total: 0, active: 0, archived: 0, pinned: 0, trash: 0 };
    delete counts._id;
    res.json({ items: items.map((note) => note.toPublicJSON()), counts, total: items.length });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const payload = await notePayload(body, { user: req.user });
    const links = await resolveLinks(req.user, body);
    const note = await Note.create({ ...payload, ...links, owner: req.user._id });
    await note.populate('linkedTender', 'title');

    await logActivity({
      actor: req.user,
      action: 'note.created',
      entityType: 'note',
      entityId: note._id,
      description: `Note "${note.title}" created`,
      req,
    });
    res.status(201).json({ note: note.toPublicJSON() });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const note = await loadOwnedNote(req);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ note: note.toPublicJSON() });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const note = await loadOwnedNote(req);
    const body = req.body || {};
    const payload = await notePayload(body, { partial: true, user: req.user });
    const links = await resolveLinks(req.user, body, note);
    if (body.restore === true || body.deletedAt === null) {
      note.deletedAt = null;
      note.archived = false;
    }
    Object.assign(note, payload, links);
    await note.save();
    await note.populate('linkedTender', 'title');
    res.json({ note: note.toPublicJSON() });
  })
);

router.post(
  '/:id/duplicate',
  asyncHandler(async (req, res) => {
    const source = await loadOwnedNote(req, { includeDeleted: false });
    const title = `${source.title || 'Untitled note'} (copy)`.slice(0, 200);
    const copy = await Note.create({
      owner: req.user._id,
      title,
      contentHtml: source.contentHtml,
      contentText: source.contentText,
      color: source.color,
      priority: source.priority,
      category: source.category,
      tags: source.tags,
      checklist: (source.checklist || []).map((item) => ({
        id: crypto.randomUUID(),
        text: item.text,
        done: item.done,
      })),
      linkedTender: source.linkedTender?._id || source.linkedTender || null,
      linkedBid: source.linkedBid || null,
      pinned: false,
      archived: false,
    });
    await copy.populate('linkedTender', 'title');
    res.status(201).json({ note: copy.toPublicJSON() });
  })
);

router.post(
  '/:id/restore',
  asyncHandler(async (req, res) => {
    const note = await loadOwnedNote(req);
    note.deletedAt = null;
    note.archived = false;
    await note.save();
    await note.populate('linkedTender', 'title');
    res.json({ note: note.toPublicJSON() });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const note = await loadOwnedNote(req);
    const permanent = req.query.permanent === 'true';
    if (permanent) {
      if (!note.deletedAt) throw httpError(409, 'Move the note to trash before deleting it permanently');
      await note.deleteOne();
      return res.json({ ok: true, id: note._id.toString(), permanent: true });
    }
    note.deletedAt = new Date();
    note.pinned = false;
    await note.save();
    return res.json({ ok: true, id: note._id.toString(), deletedAt: note.deletedAt });
  })
);

export default router;
