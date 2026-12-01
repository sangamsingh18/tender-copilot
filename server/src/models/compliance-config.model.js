import mongoose from 'mongoose';

export const DEFAULT_COMPLIANCE_WEIGHTS = {
  mandatory: 3,
  important: 2,
  optional: 1,
};

const complianceConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true, index: true },
    weights: {
      mandatory: { type: Number, default: DEFAULT_COMPLIANCE_WEIGHTS.mandatory, min: 0, max: 10 },
      important: { type: Number, default: DEFAULT_COMPLIANCE_WEIGHTS.important, min: 0, max: 10 },
      optional: { type: Number, default: DEFAULT_COMPLIANCE_WEIGHTS.optional, min: 0, max: 10 },
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

complianceConfigSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    weights: {
      mandatory: Number(this.weights?.mandatory ?? DEFAULT_COMPLIANCE_WEIGHTS.mandatory),
      important: Number(this.weights?.important ?? DEFAULT_COMPLIANCE_WEIGHTS.important),
      optional: Number(this.weights?.optional ?? DEFAULT_COMPLIANCE_WEIGHTS.optional),
    },
    updatedBy: this.updatedBy ? String(this.updatedBy) : null,
    updatedAt: this.updatedAt,
  };
};

export const ComplianceConfig = mongoose.model('ComplianceConfig', complianceConfigSchema);
