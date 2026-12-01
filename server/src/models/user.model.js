import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    // scrypt hash of the local password. Never selected unless explicitly asked for.
    passwordHash: { type: String, default: '', select: false },
    displayName: { type: String, trim: true, default: '' },
    photoURL: { type: String, default: '' },
    // Retained for accounts created by the earlier token-based auth build.
    legacyUid: { type: String, default: '', index: true, sparse: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    status: { type: String, enum: ['active', 'disabled'], default: 'active', index: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    email: this.email,
    displayName: this.displayName || this.email.split('@')[0],
    photoURL: this.photoURL,
    role: this.role,
    status: this.status,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
