import { env } from '../config/env.js';
import { resolveSessionUser, verifySessionToken } from '../services/local-auth.service.js';
import { syncUserFromToken } from '../services/user.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';

/**
 * Development-only compatibility token used by the automated API suites.
 * Disabled outside development (see env.authDevMode).
 */
function decodeDevToken(token) {
  const decoded = JSON.parse(Buffer.from(token.slice('dev_'.length), 'base64url').toString('utf8'));
  if (!decoded?.uid || !decoded?.email) throw new Error('Malformed development token');
  return {
    uid: String(decoded.uid),
    email: String(decoded.email).toLowerCase(),
    name: decoded.name || String(decoded.email).split('@')[0],
  };
}

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (!/^Bearer$/i.test(scheme || '') || !token) {
    throw httpError(401, 'Authentication required');
  }

  let user;
  let sid = '';
  try {
    if (env.authDevMode && token.startsWith('dev_')) {
      user = await syncUserFromToken(decodeDevToken(token));
    } else {
      const payload = verifySessionToken(token);
      if (!payload) throw new Error('Invalid session token');
      sid = payload.sid || '';
      user = await resolveSessionUser(payload);
    }
  } catch (err) {
    if (err?.statusCode === 401 || err?.status === 401) throw err;
    console.warn(`[auth] token rejected: ${err.message}`);
    throw httpError(401, 'Invalid or expired session');
  }

  if (user.status !== 'active') {
    throw httpError(403, 'Your account has been disabled. Please contact an administrator.');
  }

  req.user = user;
  req.auth = { uid: user._id.toString(), email: user.email, sid };
  next();
});

export function requireAdmin(req, res, next) {
  if (!req.user) return next(httpError(401, 'Authentication required'));
  if (req.user.role !== 'admin') {
    return next(httpError(403, 'Administrator access required'));
  }
  return next();
}
