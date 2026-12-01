import mongoose from 'mongoose';

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    issuer: { type: String, default: '', maxlength: 200 },
    validUntil: { type: String, default: '', maxlength: 20 },
  },
  { _id: false }
);

const licenceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    authority: { type: String, default: '', maxlength: 200 },
    validUntil: { type: String, default: '', maxlength: 20 },
  },
  { _id: false }
);

const personnelSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, maxlength: 200 },
    count: { type: Number, default: 1, min: 1, max: 100000 },
    qualification: { type: String, default: '', maxlength: 300 },
  },
  { _id: false }
);

const equipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    quantity: { type: Number, default: 1, min: 0, max: 100000 },
    owned: { type: Boolean, default: true },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    reference: { type: String, default: '', maxlength: 200 },
  },
  { _id: false }
);

/**
 * Bidder information the compliance engine evaluates tender requirements against.
 * Every value is entered by the owner; nothing is inferred from the tender text.
 */
const bidderProfileSchema = new mongoose.Schema(
  {
    tenderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tender', required: true, unique: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyName: { type: String, default: '', maxlength: 300 },
    registrationNumber: { type: String, default: '', maxlength: 120 },
    taxId: { type: String, default: '', maxlength: 120 },
    yearsExperience: { type: Number, default: null, min: 0, max: 200 },
    annualTurnover: { type: Number, default: null, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true, maxlength: 8 },
    workforce: { type: Number, default: null, min: 0 },
    certifications: { type: [certificationSchema], default: [] },
    licences: { type: [licenceSchema], default: [] },
    keyPersonnel: { type: [personnelSchema], default: [] },
    equipment: { type: [equipmentSchema], default: [] },
    documents: { type: [documentSchema], default: [] },
    acceptsTenderTerms: { type: Boolean, default: false },
    notes: { type: String, default: '', maxlength: 2000 },
  },
  { timestamps: true }
);

bidderProfileSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    tenderId: this.tenderId?.toString?.() ?? String(this.tenderId),
    companyName: this.companyName || '',
    registrationNumber: this.registrationNumber || '',
    taxId: this.taxId || '',
    yearsExperience: this.yearsExperience ?? null,
    annualTurnover: this.annualTurnover ?? null,
    currency: this.currency || 'USD',
    workforce: this.workforce ?? null,
    certifications: (this.certifications || []).map((row) => ({
      name: row.name,
      issuer: row.issuer,
      validUntil: row.validUntil,
    })),
    licences: (this.licences || []).map((row) => ({
      name: row.name,
      authority: row.authority,
      validUntil: row.validUntil,
    })),
    keyPersonnel: (this.keyPersonnel || []).map((row) => ({
      role: row.role,
      count: row.count,
      qualification: row.qualification,
    })),
    equipment: (this.equipment || []).map((row) => ({
      name: row.name,
      quantity: row.quantity,
      owned: row.owned,
    })),
    documents: (this.documents || []).map((row) => ({ name: row.name, reference: row.reference })),
    acceptsTenderTerms: Boolean(this.acceptsTenderTerms),
    notes: this.notes || '',
    updatedAt: this.updatedAt,
  };
};

export const BidderProfile = mongoose.model('BidderProfile', bidderProfileSchema);
