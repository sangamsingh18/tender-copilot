import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { loginLocalUser, registerLocalUser } from '../services/local-auth.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';

const router = Router();

// Simple in-memory brute-force guard for local credentials.
const WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 20;
const attempts = new Map();
setInterval(() => {
  for (const [key, entry] of attempts) if (entry.resetAt <= Date.now()) attempts.delete(key);
}, WINDOW_MS).unref();

function throttle(req, key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    throw httpError(429, 'Too many attempts. Wait a few minutes and try again.');
  }
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    throttle(req, `register:${req.ip}`);
    res.setHeader('Cache-Control', 'private, no-store');
    const session = await registerLocalUser(req.body || {}, req);
    await logActivity({actor:{...session.user,_id:session.user.id}, action:'auth.register', entityType:'user',entityId:session.user.id,description:'Account registered',req});
    res.status(201).json(session);
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim();
    throttle(req, 'login-ip:' + req.ip);
    if (email.length > 254) throw httpError(400, 'Invalid email');
    throttle(req, `login:${req.ip}:${email}`);
    res.setHeader('Cache-Control', 'private, no-store');
    const session = await loginLocalUser(req.body || {}, req);
    attempts.delete(`login:${req.ip}:${email}`);
    await logActivity({actor:{...session.user,_id:session.user.id}, action:'auth.login', entityType:'user',entityId:session.user.id,description:'Signed in',req});
    res.json(session);
  })
);

// Passwords are managed locally; there is no email provider wired up, so the
// endpoint reports that instead of pretending a reset mail was sent.
router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    throttle(req, `forgot:${req.ip}`);
    res.json({
      ok: true,
      message:
        'Password resets are handled by your workspace administrator, who can set a new password for your account.',
    });
  })
);

router.use(requireAuth);

router.get('/me', (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.json({ user: req.user.toPublicJSON() });
});

// Kept for compatibility: the client calls this after sign-in to refresh the profile.
router.post('/sync', (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
});

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    if (req.auth?.sid) {
      await req.user.constructor.updateOne(
        { _id: req.user._id },
        { $pull: { sessions: { sid: req.auth.sid } } }
      );
    }
    await logActivity({
      actor: req.user,
      action: 'auth.logout',
      entityType: 'user',
      entityId: req.user._id,
      description: `${req.user.email} signed out`,
      req,
    });
    res.json({ ok: true });
  })
);

export default router;
