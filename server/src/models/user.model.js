import mongoose from 'mongoose';

export const THEME_VALUES = ['light', 'dark', 'system'];
export const LANGUAGE_VALUES = ['en'];

const notificationPreferencesSchema = new mongoose.Schema(
  {
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
    tenderAlerts: { type: Boolean, default: true },
    bidDeadlines: { type: Boolean, default: true },
    aiRecommendations: { type: Boolean, default: true },
    security: { type: Boolean, default: true },
    productUpdates: { type: Boolean, default: false },
  },
  { _id: false }
);

const preferencesSchema = new mongoose.Schema(
  {
    theme: { type: String, enum: THEME_VALUES, default: 'light' },
    reduceMotion: { type: Boolean, default: false },
    language: { type: String, default: 'en' },
    timezone: { type: String, default: 'UTC' },
    notifications: { type: notificationPreferencesSchema, default: () => ({}) },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    sid: { type: String, required: true },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    // scrypt hash of the local password. Never selected unless explicitly asked for.
    passwordHash: { type: String, default: '', select: false },
    authProvider: { type: String, enum: ['local'], default: 'local' },
    emailVerified: { type: Boolean, default: false },
    displayName: { type: String, trim: true, default: '' },
    username: { type: String, trim: true, lowercase: true, default: undefined },
    avatarBytes: { type: Buffer, select: false },
    photoURL: { type: String, default: '' },
    phone: { type: String, trim: true, default: '', maxlength: 30 },
    designation: { type: String, trim: true, default: '', maxlength: 100 },
    organization: { type: String, trim: true, default: '', maxlength: 120 },
    department: { type: String, trim: true, default: '', maxlength: 100 },
    location: { type: String, trim: true, default: '', maxlength: 120 },
    bio: { type: String, trim: true, default: '', maxlength: 1000 },
    preferences: { type: preferencesSchema, default: () => ({}) },
    // Retained for accounts created by the earlier token-based auth build.
    legacyUid: { type: String, default: '', index: true, sparse: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    status: { type: String, enum: ['active', 'disabled'], default: 'active', index: true },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0, min: 0 },
    sessions: { type: [sessionSchema], default: [] },
  },
  { timestamps: true }
);

userSchema.index({ photoURL: 1 }, { partialFilterExpression: { photoURL: { $gt: "" } } });
userSchema.index({ createdAt: -1 });
userSchema.index({ username: 1 }, { unique: true, sparse: true });

function publicPreferences(prefs) {
  const notifications = prefs?.notifications || {};
  return {
    theme: THEME_VALUES.includes(prefs?.theme) ? prefs.theme : 'light',
    reduceMotion: Boolean(prefs?.reduceMotion),
    language: prefs?.language || 'en',
    timezone: prefs?.timezone || 'UTC',
    notifications: {
      inApp: notifications.inApp !== false,
      email: Boolean(notifications.email),
      tenderAlerts: notifications.tenderAlerts !== false,
      bidDeadlines: notifications.bidDeadlines !== false,
      aiRecommendations: notifications.aiRecommendations !== false,
      security: notifications.security !== false,
      productUpdates: Boolean(notifications.productUpdates),
    },
  };
}

userSchema.methods.toPublicJSON = function toPublicJSON() {
  const email = this.email || '';
  const fallbackId = email.split('@')[0] || 'user';
  return {
    id: this._id.toString(),
    email,
    displayName: this.displayName || fallbackId,
    username: this.username || '',
    displayId: this.username || fallbackId,
    photoURL: this.photoURL || '',
    phone: this.phone || '',
    designation: this.designation || '',
    organization: this.organization || '',
    department: this.department || '',
    location: this.location || '',
    bio: this.bio || '',
    role: this.role,
    status: this.status,
    emailVerified: Boolean(this.emailVerified),
    hasPassword: this.authProvider !== 'oauth',
    preferences: publicPreferences(this.preferences),
    lastLoginAt: this.lastLoginAt,
    passwordChangedAt: this.passwordChangedAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
