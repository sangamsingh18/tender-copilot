import { BidGeneration } from '../models/bid-generation.model.js';
import { DocumentFile } from '../models/document.model.js';
import { Notification } from '../models/notification.model.js';
import { Tender } from '../models/tender.model.js';

const PREF_BY_TYPE = {
  deadline: 'tenderAlerts',
  bid: 'bidDeadlines',
  ai: 'aiRecommendations',
  security: 'security',
  account: 'security',
};

function notificationPrefs(user) {
  return user?.preferences?.notifications || {};
}

/** Creates a notification if the user's preferences allow that category. */
export async function createNotification({ user, type, title, body = '', link = '', dedupeKey }) {
  const prefs = notificationPrefs(user);
  if (prefs.inApp === false) return null;
  const prefKey = PREF_BY_TYPE[type];
  if (prefKey && prefs[prefKey] === false) return null;
  try {
    return await Notification.findOneAndUpdate(
      { user: user._id || user, dedupeKey },
      { $setOnInsert: { user: user._id || user, type, title, body, link } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  } catch {
    // Duplicate insert race or validation issue must never break the main action.
    return null;
  }
}

function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Derives notifications from real records the user owns: approaching tender
 * deadlines, bids awaiting review, AI information gaps and failed documents.
 */
export async function syncDerivedNotifications(user) {
  const prefs = notificationPrefs(user);
  if (prefs.inApp === false) return;

  const now = new Date();
  const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const candidates = [];

  const tasks = [];

  if (prefs.tenderAlerts !== false) {
    tasks.push(
      Tender.find({
        owner: user._id,
        status: { $nin: ['won', 'lost', 'archived'] },
        submissionDeadline: { $gte: now, $lte: soon },
      })
        .sort({ submissionDeadline: 1 })
        .limit(10)
        .select('title referenceNumber buyer submissionDeadline')
        .lean()
        .then((rows) => {
          for (const row of rows) {
            candidates.push({
              type: 'deadline',
              title: `Deadline approaching: ${row.title}`,
              body: `${row.buyer || 'Buyer not set'} · due ${new Date(row.submissionDeadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
              link: `/tenders/${row._id}`,
              dedupeKey: `deadline:${row._id}:${dayKey(row.submissionDeadline)}`,
            });
          }
        })
    );
  }

  if (prefs.bidDeadlines !== false) {
    tasks.push(
      BidGeneration.find({ owner: user._id, status: { $in: ['under_review', 'ready_for_export'] } })
        .sort({ updatedAt: -1 })
        .limit(10)
        .populate('tenderId', 'title referenceNumber')
        .lean()
        .then((rows) => {
          for (const row of rows) {
            const tender = row.tenderId && typeof row.tenderId === 'object' ? row.tenderId : null;
            const title = tender?.title || 'Tender';
            const ready = row.status === 'ready_for_export';
            candidates.push({
              type: 'bid',
              title: ready ? `Ready for export: ${title}` : `Bid awaiting review: ${title}`,
              body: ready
                ? 'The approved bid is locked for export. Download the proposal when ready.'
                : 'A generated bid is waiting for a reviewer decision.',
              link: `/tenders/${tender ? tender._id : row.tenderId}?tab=bid`,
              dedupeKey: `bid:${row._id}:${row.status}:v${row.version || 1}`,
            });
          }
        })
    );
  }

  if (prefs.aiRecommendations !== false) {
    tasks.push(
      BidGeneration.find({ owner: user._id, status: 'needs_information' })
        .sort({ updatedAt: -1 })
        .limit(10)
        .populate('tenderId', 'title referenceNumber')
        .lean()
        .then((rows) => {
          for (const row of rows) {
            const tender = row.tenderId && typeof row.tenderId === 'object' ? row.tenderId : null;
            const title = tender?.title || 'Tender';
            candidates.push({
              type: 'ai',
              title: `AI needs more information: ${title}`,
              body: 'Some generated sections contain placeholders that need verified company evidence.',
              link: `/tenders/${tender ? tender._id : row.tenderId}?tab=bid`,
              dedupeKey: `ai:info:${row._id}:v${row.version || 1}`,
            });
          }
        })
    );
    tasks.push(
      DocumentFile.find({ owner: user._id, processingStatus: 'failed' })
        .sort({ uploadedAt: -1 })
        .limit(5)
        .select('originalName tenderId')
        .lean()
        .then((rows) => {
          for (const row of rows) {
            candidates.push({
              type: 'ai',
              title: `Document processing failed: ${row.originalName}`,
              body: 'Open the document to review the error and reprocess it.',
              link: row.tenderId ? `/tenders/${row.tenderId}?tab=documents` : '/documents',
              dedupeKey: `ai:doc:${row._id}`,
            });
          }
        })
    );
  }

  await Promise.allSettled(tasks);
  if (!candidates.length) return;

  const existing = await Notification.find({ user: user._id })
    .select('dedupeKey')
    .lean();
  const seen = new Set(existing.map((row) => row.dedupeKey));
  const fresh = candidates.filter((item) => !seen.has(item.dedupeKey));
  if (!fresh.length) return;

  await Notification.insertMany(
    fresh.map((item) => ({ ...item, user: user._id })),
    { ordered: false }
  ).catch(() => undefined);
}

export function visibleNotificationFilter(user) {
  const prefs = notificationPrefs(user);
  if (prefs.inApp === false) return null;
  const types = [];
  if (prefs.tenderAlerts !== false) types.push('deadline');
  if (prefs.bidDeadlines !== false) types.push('bid');
  if (prefs.aiRecommendations !== false) types.push('ai');
  if (prefs.security !== false) types.push('security', 'account');
  return { user: user._id, type: { $in: types } };
}
