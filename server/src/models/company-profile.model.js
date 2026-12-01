import mongoose from 'mongoose';

const experienceSchema = new mongoose.Schema(
  {
    projectName: { type: String, required: true, maxlength: 300 },
    client: { type: String, default: '', maxlength: 200 },
    value: { type: Number, default: null, min: 0 },
    currency: { type: String, default: '', uppercase: true, maxlength: 8 },
    completionDate: { type: String, default: '', maxlength: 20 },
    description: { type: String, default: '', maxlength: 1000 },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
    documentName: { type: String, default: '', maxlength: 300 },
  },
  { _id: false }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    issuer: { type: String, default: '', maxlength: 200 },
    validUntil: { type: String, default: '', maxlength: 20 },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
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

const heldDocumentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 200 },
    reference: { type: String, default: '', maxlength: 200 },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
  },
  { _id: false }
);

const signatorySchema = new mongoose.Schema(
  {
    name: { type: String, default: '', maxlength: 200 },
    designation: { type: String, default: '', maxlength: 200 },
    email: { type: String, default: '', maxlength: 200 },
    phone: { type: String, default: '', maxlength: 60 },
  },
  { _id: false }
);

const financialsSchema = new mongoose.Schema(
  {
    annualTurnover: { type: Number, default: null, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true, maxlength: 8 },
    auditedYear: { type: String, default: '', maxlength: 10 },
    netWorth: { type: Number, default: null, min: 0 },
  },
  { _id: false }
);

/**
 * Reusable company knowledge base. Every value is entered by the owner and
 * nothing is inferred from a tender. Uploaded company documents are stored as
 * Document records with `scope: 'company'` and referenced here.
 */
const companyProfileSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 300 },
    legalName: { type: String, default: '', maxlength: 300 },
    registrationNumber: { type: String, default: '', maxlength: 120 },
    gstNumber: { type: String, default: '', maxlength: 60 },
    panNumber: { type: String, default: '', maxlength: 60 },
    address: { type: String, default: '', maxlength: 500 },
    country: { type: String, default: '', maxlength: 100 },
    yearEstablished: { type: String, default: '', maxlength: 10 },
    businessProfile: { type: String, default: '', maxlength: 4000 },
    expertise: { type: [String], default: [] },
    financials: { type: financialsSchema, default: () => ({}) },
    experience: { type: [experienceSchema], default: [] },
    certifications: { type: [certificationSchema], default: [] },
    personnel: { type: [personnelSchema], default: [] },
    equipment: { type: [equipmentSchema], default: [] },
    documentsHeld: { type: [heldDocumentSchema], default: [] },
    workforce: { type: Number, default: 0, min: 0 },
    signatory: { type: signatorySchema, default: () => ({}) },
    notes: { type: String, default: '', maxlength: 2000 },
    isDefault: { type: Boolean, default: true },
  },
  { timestamps: true }
);

companyProfileSchema.index({ owner: 1, updatedAt: -1 });
companyProfileSchema.index({ owner: 1, name: 1 });

companyProfileSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    legalName: this.legalName || '',
    registrationNumber: this.registrationNumber || '',
    gstNumber: this.gstNumber || '',
    panNumber: this.panNumber || '',
    address: this.address || '',
    country: this.country || '',
    yearEstablished: this.yearEstablished || '',
    businessProfile: this.businessProfile || '',
    expertise: this.expertise || [],
    financials: {
      annualTurnover: this.financials?.annualTurnover ?? null,
      currency: this.financials?.currency || 'USD',
      auditedYear: this.financials?.auditedYear || '',
      netWorth: this.financials?.netWorth ?? null,
    },
    experience: (this.experience || []).map((row) => ({
      projectName: row.projectName,
      client: row.client,
      value: row.value ?? null,
      currency: row.currency || '',
      completionDate: row.completionDate || '',
      description: row.description || '',
      documentId: row.documentId ? String(row.documentId) : '',
      documentName: row.documentName || '',
    })),
    certifications: (this.certifications || []).map((row) => ({
      name: row.name,
      issuer: row.issuer || '',
      validUntil: row.validUntil || '',
      documentId: row.documentId ? String(row.documentId) : '',
    })),
    personnel: (this.personnel || []).map((row) => ({
      role: row.role,
      count: row.count,
      qualification: row.qualification || '',
    })),
    equipment: (this.equipment || []).map((row) => ({
      name: row.name,
      quantity: row.quantity,
      owned: Boolean(row.owned),
    })),
    documentsHeld: (this.documentsHeld || []).map((row) => ({
      name: row.name,
      reference: row.reference || '',
      documentId: row.documentId ? String(row.documentId) : '',
    })),
    workforce: this.workforce || 0,
    signatory: {
      name: this.signatory?.name || '',
      designation: this.signatory?.designation || '',
      email: this.signatory?.email || '',
      phone: this.signatory?.phone || '',
    },
    notes: this.notes || '',
    isDefault: Boolean(this.isDefault),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const CompanyProfile = mongoose.model('CompanyProfile', companyProfileSchema);
