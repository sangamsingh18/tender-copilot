import crypto from 'node:crypto';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { userLimit } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/auth.js';
import { ActivityLog } from '../models/activity-log.model.js';
import { BidGeneration } from '../models/bid-generation.model.js';
import { DocumentFile } from '../models/document.model.js';
import { Note } from '../models/note.model.js';
import { Tender } from '../models/tender.model.js';
import { LANGUAGE_VALUES, THEME_VALUES, User } from '../models/user.model.js';
import {
  createSessionToken,
  hashPassword,
  issueSession,
  verifyPassword,
} from '../services/local-auth.service.js';
import { createNotification } from '../services/notification.service.js';
import { getStorage } from '../services/storage/index.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';

const router = Router();

const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_KEY_PREFIX = 'avatars/';
const AVATAR_FILE_RE = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NOTIFICATION_KEYS = [
  'inApp',
  'email',
  'tenderAlerts',
  'bidDeadlines',
  'aiRecommendations',
  'security',
  'productUpdates',
];

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: AVATAR_MAX_BYTES, files: 1, fields: 0 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(httpError(400, 'Profile photos must be JPG, PNG or WebP images.'));
    }
    return cb(null, true);
  },
});

function avatarUploadMiddleware(req, res, next) {
  avatarUpload.single('photo')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(httpError(413, 'Profile photos must be 2 MB or smaller.'));
      }
      return next(httpError(400, err.message));
    }
    return next(err);
  });
}

function detectImage(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function avatarFileName(photoURL) {
  const value = String(photoURL || '');
  const marker = '/api/avatars/';
  if (!value.includes(marker)) return '';
  const file = value.slice(value.indexOf(marker) + marker.length).split('?')[0];
  return AVATAR_FILE_RE.test(file) ? file : '';
}

async function safeDeleteAvatar(photoURL) {
  const file = avatarFileName(photoURL);
  if (!file) return;
  try {
    await getStorage().delete(`${AVATAR_KEY_PREFIX}${file}`);
  } catch {
    /* removing the database reference is enough; orphan cleanup is best effort */
  }
}

function profileText(value, field, max, { min = 0 } = {}) {
  if (value === undefined) return undefined;
  const text = String(value ?? '').trim();
  if (text.length < min) throw httpError(400, `${field} must be at least ${min} character(s)`);
  if (text.length > max) throw httpError(400, `${field} must be at most ${max} characters`);
  return text;
}

function validTimezone(value) {
  if (typeof value !== 'string' || value.length > 60) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

/** Public avatar delivery (random immutable file key, no user data in the URL). */
export const avatarPublicRouter = Router();

avatarPublicRouter.get('/:file', async (req, res, next) => {
  const file = req.params.file;
  if (!AVATAR_FILE_RE.test(file)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  res.set('Cache-Control', 'private, no-store');
  const owner = await User.findOne({ photoURL: '/api/avatars/' + file }).select('avatarBytes');
  if (!owner) return res.sendStatus(404);
  if (owner.avatarBytes?.length) return res.type('image/webp').send(Buffer.from(owner.avatarBytes));
  // Retain access to legacy uploads on hosts with a persistent volume.
  const mime = file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const key = `${AVATAR_KEY_PREFIX}${file}`;
  const storage = getStorage();
  storage
    .exists(key)
    .then((exists) => {
      if (!exists) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const stream = storage.createReadStream(key);
      stream.on('error', (err) => {
        if (!res.headersSent) next(httpError(404, 'Not found'));
        else res.destroy();
      });
      stream.pipe(res);
    })
    .catch(next);
});

router.use(requireAuth);

router.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.json({ user: req.user.toPublicJSON() });
});

router.patch(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const user = req.user;

    if (body.displayName !== undefined) {
      const name = profileText(body.displayName, 'Display name', 80, { min: 2 });
      if (!name) throw httpError(400, 'Display name is required');
      user.displayName = name;
    }

    if (body.username !== undefined) {
      const raw = String(body.username ?? '').trim().toLowerCase();
      if (raw === '') {
        user.username = undefined;
      } else {
        if (!USERNAME_RE.test(raw)) {
          throw httpError(
            400,
            'Username must be 3–30 characters and use lowercase letters, numbers, dots, dashes or underscores.'
          );
        }
        const taken = await User.findOne({ username: raw, _id: { $ne: user._id } }).select('_id').lean();
        if (taken) throw httpError(409, 'That username is already in use.');
        user.username = raw;
      }
    }

    const fields = [
      ['phone', 'Phone number', 30],
      ['designation', 'Designation', 100],
      ['organization', 'Organization', 120],
      ['department', 'Department', 100],
      ['location', 'Location', 120],
      ['bio', 'Biography', 1000],
    ];
    for (const [key, label, max] of fields) {
      if (body[key] !== undefined) {
        user[key] = profileText(body[key], label, max) ?? '';
      }
    }

    await user.save();
    await logActivity({
      actor: user,
      action: 'profile.updated',
      entityType: 'user',
      entityId: user._id,
      description: `${user.email} updated profile information`,
      req,
    });
    res.json({ user: user.toPublicJSON() });
  })
);

router.post(
  '/photo',
  userLimit('avatar',10),
  avatarUploadMiddleware,
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file?.buffer?.length) throw httpError(400, 'Attach an image in the "photo" field');
    if (file.buffer.length > AVATAR_MAX_BYTES) throw httpError(413, 'Profile photos must be 2 MB or smaller.');
    const detected = detectImage(file.buffer);
    if (!detected) throw httpError(400, 'The uploaded file is not a valid JPG, PNG or WebP image.');

    if (detected.mime !== file.mimetype) throw httpError(400, 'Image type does not match the file.');
    let avatarBytes;
    try {
      avatarBytes = await sharp(file.buffer, { limitInputPixels: 16000000, failOn: 'warning' })
        .rotate().resize(512, 512, { fit: 'cover' }).webp({ quality: 86 }).toBuffer();
    } catch {
      throw httpError(400, 'Choose a valid image of up to 16 megapixels.');
    }
    const previous = req.user.photoURL;
    const user = await User.findByIdAndUpdate(req.user._id, {
      $set: { avatarBytes, photoURL: '/api/avatars/' + crypto.randomUUID() + '.webp' },
    }, { returnDocument: 'after' });
    await safeDeleteAvatar(previous);

    await logActivity({
      actor: user,
      action: 'profile.photo_updated',
      entityType: 'user',
      entityId: user._id,
      description: `${user.email} updated their profile photo`,
      req,
    });
    res.status(201).json({ user: user.toPublicJSON() });
  })
);

router.delete(
  '/photo',
  asyncHandler(async (req, res) => {
    const user = req.user;
    const previous = user.photoURL;
    if (!previous) {
      res.json({ user: user.toPublicJSON() });
      return;
    }
    user.avatarBytes = undefined;
    user.markModified('avatarBytes');
    user.photoURL = '';
    await user.save();
    await safeDeleteAvatar(previous);
    await logActivity({
      actor: user,
      action: 'profile.photo_removed',
      entityType: 'user',
      entityId: user._id,
      description: `${user.email} removed their profile photo`,
      req,
    });
    res.json({ user: user.toPublicJSON() });
  })
);

router.patch(
  '/preferences',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const user = req.user;
    if (!user.preferences) user.preferences = {};

    if (body.theme !== undefined) {
      if (!THEME_VALUES.includes(body.theme)) throw httpError(400, 'theme must be light, dark or system');
      user.preferences.theme = body.theme;
    }
    if (body.reduceMotion !== undefined) {
      if (typeof body.reduceMotion !== 'boolean') throw httpError(400, 'reduceMotion must be a boolean');
      user.preferences.reduceMotion = body.reduceMotion;
    }
    if (body.language !== undefined) {
      if (!LANGUAGE_VALUES.includes(body.language)) {
        throw httpError(400, 'Only English (en) is available in this deployment');
      }
      user.preferences.language = body.language;
    }
    if (body.timezone !== undefined) {
      if (!validTimezone(body.timezone)) throw httpError(400, 'Select a valid time zone');
      user.preferences.timezone = body.timezone;
    }
    if (body.notifications !== undefined) {
      if (typeof body.notifications !== 'object' || body.notifications === null) {
        throw httpError(400, 'notifications must be an object');
      }
      if (!user.preferences.notifications) user.preferences.notifications = {};
      for (const key of NOTIFICATION_KEYS) {
        if (body.notifications[key] === undefined) continue;
        if (typeof body.notifications[key] !== 'boolean') {
          throw httpError(400, `notifications.${key} must be a boolean`);
        }
        // Email delivery has no configured mail provider in this deployment.
        if (key === 'email') {
          user.preferences.notifications.email = false;
          continue;
        }
        user.preferences.notifications[key] = body.notifications[key];
      }
    }

    user.markModified('preferences');
    await user.save();
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ user: user.toPublicJSON() });
  })
);

router.get(
  '/security',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const activity = await ActivityLog.find({
      actor: req.user._id,
      action: { $regex: '^(auth\\.|security\\.|profile\\.)' },
    })
      .sort({ createdAt: -1 })
      .limit(20);

    const currentSid = req.auth?.sid || '';
    res.json({
      security: {
        hasPassword: req.user.authProvider !== 'oauth',
        emailVerified: Boolean(req.user.emailVerified),
        passwordChangedAt: req.user.passwordChangedAt,
        lastLoginAt: req.user.lastLoginAt,
        createdAt: req.user.createdAt,
        activity: activity.map((entry) => entry.toPublicJSON()),
        sessions: (req.user.sessions || [])
          .slice()
          .sort((a, b) => new Date(b.lastSeenAt || b.createdAt) - new Date(a.lastSeenAt || a.createdAt))
          .map((session) => ({
            id: session.sid,
            current: currentSid ? session.sid === currentSid : false,
            ip: session.ip || '',
            userAgent: session.userAgent || '',
            createdAt: session.createdAt,
            lastSeenAt: session.lastSeenAt || session.createdAt,
          })),
      },
    });
  })
);

router.post(
  '/security/password',
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) throw httpError(401, 'Authentication required');

    if (!verifyPassword(String(currentPassword || ''), user.passwordHash)) {
      throw httpError(400, 'Current password is incorrect');
    }
    const next = String(newPassword || '');
    if (next.length < 8) throw httpError(400, 'New password must be at least 8 characters');
    if (next.length > 128) throw httpError(400, 'New password must be at most 128 characters');
    if (verifyPassword(next, user.passwordHash)) {
      throw httpError(400, 'New password must be different from your current password');
    }

    user.passwordHash = hashPassword(next);
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.sessions = [];
    const token = issueSession(user, req);
    await user.save();

    await logActivity({
      actor: user,
      action: 'security.password_changed',
      entityType: 'user',
      entityId: user._id,
      description: `${user.email} changed their password and signed out other sessions`,
      req,
    });
    await createNotification({
      user,
      type: 'security',
      title: 'Password changed',
      body: 'Your password was changed and all other sessions were signed out.',
      link: '/settings?section=security',
      dedupeKey: `security:password:${user.passwordChangedAt.getTime()}`,
    });

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ token, user: user.toPublicJSON() });
  })
);

router.post(
  '/security/email',
  asyncHandler(async (req, res) => {
    const { newEmail, password } = req.body || {};
    const email = String(newEmail || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) throw httpError(400, 'Enter a valid email address');

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) throw httpError(401, 'Authentication required');
    if (!verifyPassword(String(password || ''), user.passwordHash)) {
      throw httpError(400, 'Password is incorrect');
    }
    if (email === user.email) throw httpError(400, 'That is already your email address');

    const existing = await User.findOne({ email, _id: { $ne: user._id } }).select('_id').lean();
    if (existing || env.adminEmails.includes(email)) throw httpError(409, 'That email address is already in use');

    const previous = user.email;
    user.email = email;
    // No mail provider is configured in this deployment, so the new address
    // stays unverified until a verification channel is provisioned.
    user.emailVerified = false;
    await user.save();

    await logActivity({
      actor: user,
      action: 'security.email_changed',
      entityType: 'user',
      entityId: user._id,
      description: `${previous} changed account email to ${email}`,
      req,
    });
    await createNotification({
      user,
      type: 'security',
      title: 'Email address changed',
      body: `Your sign-in email changed from ${previous} to ${email}.`,
      link: '/settings?section=security',
      dedupeKey: `security:email:${Date.now()}`,
    });

    res.json({
      user: user.toPublicJSON(),
      note: 'Email updated. No email provider is configured, so address verification is not available yet.',
    });
  })
);

router.post(
  '/security/sessions/revoke',
  asyncHandler(async (req, res) => {
    const { sessionId, others } = req.body || {};
    const user = req.user;
    const currentSid = req.auth?.sid || '';
    const before = (user.sessions || []).length;
    let token;

    if (others === true) {
      user.sessions = currentSid
        ? (user.sessions || []).filter((session) => session.sid === currentSid)
        : [];
    } else if (sessionId) {
      user.sessions = (user.sessions || []).filter((session) => session.sid !== sessionId);
    } else {
      throw httpError(400, 'Specify a sessionId or set others=true');
    }

    const revoked = before - user.sessions.length;

    if (!others && sessionId && sessionId === currentSid) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.sessions = [];
      token = issueSession(user, req);
    }

    await user.save();
    await logActivity({
      actor: user,
      action: 'security.session_revoked',
      entityType: 'user',
      entityId: user._id,
      description: `${user.email} revoked ${revoked} session(s)`,
      req,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ ok: true, revoked, ...(token ? { token, user: user.toPublicJSON() } : {}) });
  })
);

router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const [notes, tenders, bids, documents] = await Promise.all([
      Note.find({ owner }).sort({ updatedAt: -1 }).lean(),
      Tender.find({ owner }).sort({ createdAt: -1 }),
      BidGeneration.find({ owner })
        .sort({ updatedAt: -1 })
        .select('status version progressPercent sectionCount requirementsMapped tenderId updatedAt createdAt')
        .populate('tenderId', 'title referenceNumber')
        .lean(),
      DocumentFile.find({ owner })
        .sort({ uploadedAt: -1 })
        .select('originalName scope processingStatus pageCount fileSize uploadedAt tenderId')
        .lean(),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      account: req.user.toPublicJSON(),
      notes: notes.map((note) => ({
        id: String(note._id),
        title: note.title,
        contentHtml: note.contentHtml,
        contentText: note.contentText,
        color: note.color,
        priority: note.priority,
        category: note.category,
        tags: note.tags,
        checklist: note.checklist,
        pinned: note.pinned,
        archived: note.archived,
        deletedAt: note.deletedAt,
        linkedTender: note.linkedTender ? String(note.linkedTender) : null,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
      })),
      tenders: tenders.map((tender) => tender.toPublicJSON()),
      bids: bids.map((bid) => ({
        id: String(bid._id),
        tenderId: bid.tenderId?._id ? String(bid.tenderId._id) : String(bid.tenderId || ''),
        tenderTitle: bid.tenderId?.title || '',
        status: bid.status,
        version: bid.version,
        progressPercent: bid.progressPercent,
        sectionCount: bid.sectionCount,
        requirementsMapped: bid.requirementsMapped,
        createdAt: bid.createdAt,
        updatedAt: bid.updatedAt,
      })),
      documents: documents.map((doc) => ({
        id: String(doc._id),
        originalName: doc.originalName,
        scope: doc.scope,
        processingStatus: doc.processingStatus,
        pageCount: doc.pageCount,
        fileSize: doc.fileSize,
        uploadedAt: doc.uploadedAt,
        tenderId: doc.tenderId ? String(doc.tenderId) : null,
      })),
    };

    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `attachment; filename="bidquiver-account-export-${stamp}.json"`);
    res.json(payload);
  })
);

export default router;
