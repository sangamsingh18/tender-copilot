import mongoose from 'mongoose';

export const RISK_CATEGORY_KEYS = [
  'financial',
  'legal',
  'technical',
  'compliance',
  'timeline',
  'penalty',
  'documentation',
];

export const DEFAULT_RISK_WEIGHTS = {
  financial: 0.18,
  legal: 0.2,
  technical: 0.12,
  compliance: 0.14,
  timeline: 0.12,
  penalty: 0.12,
  documentation: 0.12,
};

const weightFields = RISK_CATEGORY_KEYS.reduce((fields, key) => {
  fields[key] = { type: Number, default: DEFAULT_RISK_WEIGHTS[key], min: 0, max: 1 };
  return fields;
}, {});

/**
 * Singleton admin configuration for the risk scoring weights. Stored in MongoDB
 * so an administrator can retune the model without a redeploy; every assessment
 * snapshots the weights it used.
 */
const riskConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true, index: true },
    weights: weightFields,
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

riskConfigSchema.methods.toPublicJSON = function toPublicJSON() {
  const weights = {};
  for (const key of RISK_CATEGORY_KEYS) {
    weights[key] = Number(this.weights?.[key] ?? DEFAULT_RISK_WEIGHTS[key]);
  }
  return {
    weights,
    updatedBy: this.updatedBy ? String(this.updatedBy) : null,
    updatedAt: this.updatedAt,
  };
};

export const RiskConfig = mongoose.model('RiskConfig', riskConfigSchema);
