import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import { Notification } from '../models/notification.model.js';
import {
  syncDerivedNotifications,
  visibleNotificationFilter,
} from '../services/notification.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    await syncDerivedNotifications(req.user);
    const filter = visibleNotificationFilter(req.user);
    if (!filter) {
      res.json({ items: [], unread: 0 });
      return;
    }
    const [items, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(40),
      Notification.countDocuments({ ...filter, readAt: null }),
    ]);
    res.json({ items: items.map((item) => item.toPublicJSON()), unread });
  })
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const filter = visibleNotificationFilter(req.user);
    if (filter) {
      await Notification.updateMany({ ...filter, readAt: null }, { $set: { readAt: new Date() } });
    }
    res.json({ ok: true, unread: 0 });
  })
);

router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw httpError(400, 'Invalid notification id');
    const item = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: { readAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!item) throw httpError(404, 'Notification not found');
    res.json({ notification: item.toPublicJSON() });
  })
);

export default router;
