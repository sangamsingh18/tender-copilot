import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import { httpError } from '../utils/http-error.js';

const KEY_LEN = 64;
const SESSION_PREFIX = 'v1';
const MAX_SESSIONS = 10;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

function secret() {
  return env.auth.sessionSecret;
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

function sign(value) {
  return crypto.createHmac('sha256', secret()).update(value).digest('base64url');
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [scheme, salt, digest] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !digest) return false;
  const expected = Buffer.from(digest, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

export function createSessionToken(user, sid) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user._id.toString(),
    email: user.email,
    name: user.displayName || '',
    tv: user.tokenVersion || 0,
    ...(sid ? { sid } : {}),
    iat: issuedAt,
    exp: issuedAt + env.auth.tokenTtlDays * 24 * 60 * 60,
  };
  const body = base64url(JSON.stringify(payload));
  const unsigned = `${SESSION_PREFIX}.${body}`;
  return `${unsigned}.${sign(unsigned)}`;
}

export function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.startsWith(`${SESSION_PREFIX}.`)) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const unsigned = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(sign(unsigned));
  const provided = Buffer.from(parts[2]);
  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
    return null;
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!payload?.sub || !payload?.exp) return null;
  if (payload.exp * 1000 < Date.now()) return null;
  return payload;
}

const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

function assertCredentials(email, password) {
  if (!email || !email.includes('@')) throw httpError(400, 'Enter a valid email address');
  if (!password || String(password).length < 8) {
    throw httpError(400, 'Password must be at least 8 characters');
  }
}

function publicSession(user, token) {
  return { token, user: user.toPublicJSON() };
}

/** Adds a session record and returns its id. Old sessions beyond MAX_SESSIONS are dropped. */
export function appendSession(user, req) {
  const sid = crypto.randomUUID();
  const entry = {
    sid,
    ip: String(req?.ip || '').slice(0, 80),
    userAgent: String(req?.get?.('user-agent') || '').slice(0, 300),
    createdAt: new Date(),
    lastSeenAt: new Date(),
  };
  const existing = Array.isArray(user.sessions) ? user.sessions : [];
  user.sessions = [...existing.slice(-(MAX_SESSIONS - 1)), entry];
  return sid;
}

/** Creates a fresh token for the supplied user and registers its session record. */
export function issueSession(user, req) {
  const sid = appendSession(user, req);
  return createSessionToken(user, sid);
}

/**
 * Creates a local account. If an account with this email exists without a
 * password (for example one created by an earlier token-based build), the first
 * password set claims that account instead of failing.
 */
export async function registerLocalUser({ name, email, password }, req) {
  const normalized = normalizeEmail(email);
  assertCredentials(normalized, password);
  if (!String(name || '').trim()) throw httpError(400, 'Enter your full name');

  let user = await User.findOne({ email: normalized }).select('+passwordHash');
  if (user?.passwordHash) {
    throw httpError(409, 'An account with this email already exists. Sign in instead.');
  }

  const displayName = String(name).trim().slice(0, 80);
  if (user) {
    user.passwordHash = hashPassword(String(password));
    user.displayName = user.displayName || displayName;
    user.status = 'active';
  } else {
    user = new User({
      email: normalized,
      displayName,
      passwordHash: hashPassword(String(password)),
      role: env.adminEmails.includes(normalized) ? 'admin' : 'user',
    });
  }
  if (env.adminEmails.includes(normalized)) user.role = 'admin';
  user.lastLoginAt = new Date();
  const token = issueSession(user, req);
  await user.save();

  return publicSession(user, token);
}

export async function loginLocalUser({ email, password }, req) {
  const normalized = normalizeEmail(email);
  if (!normalized || !password) throw httpError(400, 'Enter your email and password');

  const user = await User.findOne({ email: normalized }).select('+passwordHash');
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    throw httpError(401, 'Incorrect email or password');
  }
  if (user.status !== 'active') {
    throw httpError(403, 'Your account has been disabled. Please contact an administrator.');
  }

  if (env.adminEmails.includes(normalized) && user.role !== 'admin') user.role = 'admin';
  user.lastLoginAt = new Date();
  const token = issueSession(user, req);
  await user.save();

  return publicSession(user, token);
}

/** Resolves the account for a verified session token, rejecting stale sessions. */
export async function resolveSessionUser(payload) {
  const user = await User.findById(payload.sub);
  if (!user) throw httpError(401, 'Invalid or expired session');
  if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    throw httpError(401, 'Session expired. Sign in again.');
  }
  if (payload.sid) {
    const session = (user.sessions || []).find((entry) => entry.sid === payload.sid);
    if (!session) throw httpError(401, 'Session expired. Sign in again.');
    const last = new Date(session.lastSeenAt || session.createdAt || 0).getTime();
    if (Date.now() - last > TOUCH_INTERVAL_MS) {
      await User.updateOne(
        { _id: user._id, 'sessions.sid': payload.sid },
        { $set: { 'sessions.$.lastSeenAt': new Date() } }
      ).catch(() => undefined);
    }
  }
  if (env.adminEmails.includes(user.email) && user.role !== 'admin') {
    user.role = 'admin';
    await user.save();
  }
  return user;
}
