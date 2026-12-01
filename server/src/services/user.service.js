import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import { httpError } from '../utils/http-error.js';

const LOGIN_TOUCH_MS = 5 * 60 * 1000;

/**
 * Resolves the local profile for a verified identity, creating it on first
 * sign-in. Local accounts authenticate by email + password; this helper is used
 * for development tokens and for first-time profile creation.
 */
export async function syncUserFromToken(decoded) {
  const email = String(decoded.email || '').toLowerCase().trim();
  if (!email) throw httpError(401, 'Verified identity is missing an email');

  let user = await User.findOne({ email });

  if (!user) {
    try {
      user = await User.create({
        email,
        displayName: decoded.name || email.split('@')[0],
        role: env.adminEmails.includes(email) ? 'admin' : 'user',
        lastLoginAt: new Date(),
      });
      return user;
    } catch (err) {
      if (err?.code !== 11000) throw err;
      user = await User.findOne({ email });
      if (!user) throw err;
    }
  }

  if (decoded.name && !user.displayName) user.displayName = decoded.name;
  if (env.adminEmails.includes(user.email) && user.role !== 'admin') {
    user.role = 'admin';
  }

  const last = user.lastLoginAt ? user.lastLoginAt.getTime() : 0;
  if (Date.now() - last > LOGIN_TOUCH_MS) user.lastLoginAt = new Date();

  await user.save();
  return user;
}
