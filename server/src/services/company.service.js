import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { CompanyProfile } from '../models/company-profile.model.js';
import { DocumentFile } from '../models/document.model.js';
import { DocumentIndex } from '../models/document-index.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';
import { validateDocumentFile } from '../utils/file-signature.js';
import { getStorage } from './storage/index.js';
import { scheduleDocumentProcessing } from './document-processing.service.js';
import { removeDocument } from './document.service.js';
import { ragService } from './rag.service.js';

const MAX_LIST_ITEMS = 60;
const MAX_COMPANY_DOCUMENTS = 40;

function isObjectId(value) {
  return mongoose.isValidObjectId(value);
}

function ownerIdOf(resource) {
  return String(resource?.owner?._id ?? resource?.owner ?? '');
}

function cleanString(value, max) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, max);
}

function optionalClean(value, max) {
  if (value === undefined) return undefined;
  return cleanString(value, max);
}

function cleanNumber(value, field, { min = 0, max = 1e12 } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw httpError(400, `${field} must be a number between ${min} and ${max}`);
  }
  return parsed;
}

function cleanList(value, field, fields, max = MAX_LIST_ITEMS) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw httpError(400, `${field} must be an array`);
  return value.slice(0, max).map((item, index) => {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (!trimmed) throw httpError(400, `${field}[${index}] cannot be empty`);
      return { [fields[0].key]: trimmed.slice(0, fields[0].max) };
    }
    if (!item || typeof item !== 'object') {
      throw httpError(400, `${field}[${index}] must be an object`);
    }
    const row = {};
    for (const spec of fields) {
      const raw = item[spec.key];
      if (spec.type === 'bool') {
        if (raw !== undefined) row[spec.key] = Boolean(raw);
        continue;
      }
      if (spec.type === 'number') {
        if (raw === undefined || raw === null || raw === '') continue;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0) {
          throw httpError(400, `${field}[${index}].${spec.key} must be a non-negative number`);
        }
        row[spec.key] = parsed;
        continue;
      }
      if (raw === undefined || raw === null) continue;
      const text = String(raw).trim();
      if (!text) continue;
      if (spec.max) row[spec.key] = text.slice(0, spec.max);
      else row[spec.key] = text;
    }
    if (!row[fields[0].key]) {
      throw httpError(400, `${field}[${index}].${fields[0].key} is required`);
    }
    return row;
  });
}

function cleanStringList(value, field) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw httpError(400, `${field} must be an array`);
  return value
    .slice(0, MAX_LIST_ITEMS)
    .map((item) => String(item || '').trim().slice(0, 200))
    .filter(Boolean);
}

const PROFILE_LISTS = {
  experience: [
    { key: 'projectName', max: 300 },
    { key: 'client', max: 200 },
    { key: 'value', type: 'number' },
    { key: 'currency', max: 8 },
    { key: 'completionDate', max: 20 },
    { key: 'description', max: 1000 },
    { key: 'documentId', max: 40 },
    { key: 'documentName', max: 300 },
  ],
  certifications: [
    { key: 'name', max: 200 },
    { key: 'issuer', max: 200 },
    { key: 'validUntil', max: 20 },
    { key: 'documentId', max: 40 },
  ],
  personnel: [
    { key: 'role', max: 200 },
    { key: 'count', type: 'number' },
    { key: 'qualification', max: 300 },
  ],
  equipment: [
    { key: 'name', max: 200 },
    { key: 'quantity', type: 'number' },
    { key: 'owned', type: 'bool' },
  ],
  documentsHeld: [
    { key: 'name', max: 200 },
    { key: 'reference', max: 200 },
    { key: 'documentId', max: 40 },
  ],
};

function profilePayload(body, { partial = false } = {}) {
  const payload = {};
  const has = (key) => body?.[key] !== undefined;

  if (!partial || has('name')) {
    const name = cleanString(body?.name, 300);
    if (!name) throw httpError(400, 'name is required');
    payload.name = name;
  }
  const strings = {
    legalName: 300,
    registrationNumber: 120,
    gstNumber: 60,
    panNumber: 60,
    address: 500,
    country: 100,
    yearEstablished: 10,
    businessProfile: 4000,
    notes: 2000,
  };
  for (const [field, max] of Object.entries(strings)) {
    const value = optionalClean(body?.[field], max);
    if (value !== undefined) payload[field] = value;
  }
  const workforce = cleanNumber(body?.workforce, 'workforce', { max: 10_000_000 });
  if (workforce !== undefined) payload.workforce = workforce ?? 0;

  if (body?.financials !== undefined) {
    const financials = body.financials || {};
    payload.financials = {
      annualTurnover: cleanNumber(financials.annualTurnover, 'financials.annualTurnover') ?? null,
      currency: cleanString(financials.currency || 'USD', 8).toUpperCase() || 'USD',
      auditedYear: cleanString(financials.auditedYear, 10),
      netWorth: cleanNumber(financials.netWorth, 'financials.netWorth') ?? null,
    };
  }
  if (body?.signatory !== undefined) {
    const signatory = body.signatory || {};
    payload.signatory = {
      name: cleanString(signatory.name, 200),
      designation: cleanString(signatory.designation, 200),
      email: cleanString(signatory.email, 200),
      phone: cleanString(signatory.phone, 60),
    };
  }
  if (body?.isDefault !== undefined) payload.isDefault = Boolean(body.isDefault);

  const expertise = cleanStringList(body?.expertise, 'expertise');
  if (expertise !== undefined) payload.expertise = expertise;

  for (const [field, spec] of Object.entries(PROFILE_LISTS)) {
    const cleaned = cleanList(body?.[field], field, spec);
    if (cleaned !== undefined) payload[field] = cleaned;
  }

  if (partial && Object.keys(payload).length === 0) {
    throw httpError(400, 'Provide at least one field to update');
  }
  return payload;
}

async function resolveProfile(user, profileId) {
  if (!isObjectId(profileId)) throw httpError(400, 'Invalid company profile id');
  const profile = await CompanyProfile.findById(profileId);
  if (!profile) throw httpError(404, 'Company profile not found');
  if (ownerIdOf(profile) !== String(user._id) && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this company profile');
  }
  return profile;
}

export async function listCompanyProfiles({ user }) {
  const profiles = await CompanyProfile.find({ owner: user._id })
    .sort({ isDefault: -1, updatedAt: -1 })
    .limit(env.bid.maxCompanyProfiles);
  const ids = profiles.map((profile) => profile._id);
  const documentCounts = await DocumentFile.aggregate([
    { $match: { companyProfileId: { $in: ids }, owner: new mongoose.Types.ObjectId(user._id) } },
    { $group: { _id: '$companyProfileId', count: { $sum: 1 }, processed: { $sum: { $cond: [{ $eq: ['$processingStatus', 'completed'] }, 1, 0] } } } },
  ]);
  const counts = new Map(documentCounts.map((row) => [String(row._id), row]));
  return {
    items: profiles.map((profile) => ({
      ...profile.toPublicJSON(),
      documentCount: counts.get(profile._id.toString())?.count || 0,
      processedDocuments: counts.get(profile._id.toString())?.processed || 0,
    })),
    total: profiles.length,
  };
}

export async function getCompanyProfile({ user, profileId }) {
  const profile = await resolveProfile(user, profileId);
  const documents = await listCompanyDocumentsForProfile(profile);
  return { profile: profile.toPublicJSON(), documents };
}

async function listCompanyDocumentsForProfile(profile) {
  const rows = await DocumentFile.find({ companyProfileId: profile._id, owner: profile.owner })
    .sort({ uploadedAt: -1 })
    .limit(MAX_COMPANY_DOCUMENTS);
  return rows.map((document) => document.toPublicJSON());
}

export async function createCompanyProfile({ user, body }) {
  const count = await CompanyProfile.countDocuments({ owner: user._id });
  if (count >= env.bid.maxCompanyProfiles) {
    throw httpError(
      409,
      `You can keep at most ${env.bid.maxCompanyProfiles} company profiles. Delete one first.`
    );
  }
  const profile = await CompanyProfile.create({
    ...profilePayload(body),
    owner: user._id,
    isDefault: count === 0 ? true : Boolean(body?.isDefault),
  });
  if (profile.isDefault) {
    await CompanyProfile.updateMany(
      { owner: user._id, _id: { $ne: profile._id } },
      { $set: { isDefault: false } }
    );
  }
  await logActivity({
    actor: user,
    action: 'company.profile_created',
    entityType: 'company-profile',
    entityId: profile._id,
    description: `Company profile "${profile.name}" created`,
  });
  return profile.toPublicJSON();
}

export async function updateCompanyProfile({ user, profileId, body }) {
  const profile = await resolveProfile(user, profileId);
  Object.assign(profile, profilePayload(body, { partial: true }));
  await profile.save();
  if (profile.isDefault) {
    await CompanyProfile.updateMany(
      { owner: profile.owner, _id: { $ne: profile._id } },
      { $set: { isDefault: false } }
    );
  }
  await logActivity({
    actor: user,
    action: 'company.profile_updated',
    entityType: 'company-profile',
    entityId: profile._id,
    description: `Company profile "${profile.name}" updated`,
  });
  return profile.toPublicJSON();
}

export async function deleteCompanyProfile({ user, profileId }) {
  const profile = await resolveProfile(user, profileId);
  const documents = await DocumentFile.find({ companyProfileId: profile._id, owner: profile.owner });
  for (const document of documents) {
    await removeDocument(document);
  }
  await profile.deleteOne();
  await logActivity({
    actor: user,
    action: 'company.profile_deleted',
    entityType: 'company-profile',
    entityId: profile._id,
    description: `Company profile "${profile.name}" deleted with ${documents.length} document(s)`,
  });
  return { ok: true, id: profile._id.toString(), documentsRemoved: documents.length };
}

// ---------------------------------------------------------------------------
// Company documents
// ---------------------------------------------------------------------------

function safeOriginalName(name) {
  const base = path.basename(String(name || 'document'));
  const cleaned = base.replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_').trim();
  return (cleaned || 'document').slice(0, 200);
}

async function checksumFile(filePath) {
  const hash = crypto.createHash('sha256');
  const handle = await fs.open(filePath, 'r');
  try {
    const stream = handle.createReadStream();
    for await (const chunk of stream) hash.update(chunk);
  } finally {
    await handle.close();
  }
  return hash.digest('hex');
}

export async function uploadCompanyDocuments({ user, profileId, files }) {
  const profile = await resolveProfile(user, profileId);
  if (user.role === 'admin' && ownerIdOf(profile) !== String(user._id)) {
    throw httpError(403, 'Admins can view another owner\'s company documents but cannot upload to them');
  }
  if (!files?.length) throw httpError(400, 'Attach at least one PDF or DOCX file');

  const existing = await DocumentFile.countDocuments({ companyProfileId: profile._id, owner: profile.owner });
  if (existing + files.length > MAX_COMPANY_DOCUMENTS) {
    throw httpError(409, `A company profile can hold at most ${MAX_COMPANY_DOCUMENTS} documents`);
  }

  const storage = getStorage();
  const documents = [];
  const errors = [];

  for (const file of files) {
    const originalName = safeOriginalName(file.originalname);
    try {
      const detected = await validateDocumentFile(file.path, originalName);
      const checksum = await checksumFile(file.path);
      const duplicate = await DocumentFile.findOne({
        owner: profile.owner,
        companyProfileId: profile._id,
        checksum,
      });
      if (duplicate) {
        throw httpError(409, `"${originalName}" has already been uploaded to this company profile`, {
          duplicate: true,
          documentId: duplicate._id.toString(),
        });
      }

      const storedName = `${crypto.randomUUID()}${detected.extension}`;
      const storageKey = `${profile.owner}/company/${profile._id}/${storedName}`;
      await storage.saveFile(file.path, storageKey);

      try {
        const document = await DocumentFile.create({
          originalName,
          storedName,
          mimeType: detected.mimeType,
          fileExtension: detected.extension,
          fileSize: file.size,
          storageKey,
          storageProvider: storage.name,
          tenderId: null,
          scope: 'company',
          companyProfileId: profile._id,
          owner: profile.owner,
          uploadStatus: 'uploaded',
          processingStatus: 'pending',
          uploadedAt: new Date(),
          checksum,
        });
        documents.push(document);
      } catch (err) {
        await storage.delete(storageKey).catch(() => undefined);
        throw err;
      }
    } catch (err) {
      await fs.unlink(file.path).catch(() => undefined);
      errors.push({
        fileName: originalName,
        status: err.status || 500,
        error: err.message,
        duplicate: Boolean(err.details?.duplicate),
      });
    }
  }

  for (const document of documents) {
    scheduleDocumentProcessing(document._id);
  }

  await logActivity({
    actor: user,
    action: 'company.document_uploaded',
    entityType: 'company-profile',
    entityId: profile._id,
    description: `Uploaded ${documents.length} company document(s) to "${profile.name}"`,
  });

  if (!documents.length) {
    const first = errors[0] || { status: 400, error: 'Upload failed' };
    throw httpError(first.status, first.error, errors);
  }
  return {
    documents: documents.map((document) => document.toPublicJSON()),
    errors,
    uploaded: documents.length,
    rejected: errors.length,
  };
}

export async function deleteCompanyDocument({ user, profileId, documentId }) {
  const profile = await resolveProfile(user, profileId);
  if (!isObjectId(documentId)) throw httpError(400, 'Invalid document id');
  const document = await DocumentFile.findOne({
    _id: documentId,
    companyProfileId: profile._id,
    owner: profile.owner,
  });
  if (!document) throw httpError(404, 'Company document not found');
  await removeDocument(document);
  await logActivity({
    actor: user,
    action: 'company.document_deleted',
    entityType: 'company-profile',
    entityId: profile._id,
    description: `Company document "${document.originalName}" deleted`,
  });
  return { ok: true, id: String(documentId) };
}

// ---------------------------------------------------------------------------
// Company knowledge context for bid generation
// ---------------------------------------------------------------------------

async function loadCompanyPages(documents) {
  const pages = [];
  let characters = 0;
  let truncated = false;
  for (const document of documents) {
    if (characters >= env.bid.maxCompanyPageChars) {
      truncated = true;
      break;
    }
    const rows = await DocumentPage.find({
      documentId: document._id,
      extractionVersion: document.extractionVersion,
    })
      .sort({ pageNumber: 1 })
      .select('pageNumber text')
      .lean();
    for (const row of rows) {
      if (characters >= env.bid.maxCompanyPageChars) {
        truncated = true;
        break;
      }
      const text = String(row.text || '');
      if (!text.trim()) continue;
      const remaining = env.bid.maxCompanyPageChars - characters;
      const slice = text.length > remaining ? text.slice(0, remaining) : text;
      pages.push({
        documentId: String(document._id),
        documentName: document.originalName,
        pageNumber: row.pageNumber,
        text: slice,
      });
      characters += slice.length;
    }
  }
  return { pages, truncated, characters };
}

async function retrieveCompanyEvidence({ owner, documentIds }) {
  if (!documentIds.length) return { rows: [], queryCount: 0, failed: 0 };
  const queries = [
    'company profile and legal identity',
    'certifications and registrations',
    'previous project experience and completion certificates',
    'annual turnover and financial statements',
    'key personnel and technical team',
    'quality assurance and safety procedures',
  ];
  const found = new Map();
  let failed = 0;
  let queryCount = 0;
  for (const query of queries) {
    try {
      const result = await ragService.search({
        query,
        owner,
        documentIds,
        topK: 3,
      });
      queryCount += 1;
      for (const row of result?.results || []) {
        const id = String(row.chunkId || `${row.documentId}:${row.pageStart}:${String(row.text).slice(0, 40)}`);
        if (!found.has(id)) found.set(id, row);
      }
    } catch {
      failed += 1;
    }
  }
  return { rows: Array.from(found.values()).slice(0, 24), queryCount, failed };
}

/** Resolves the company context a bid generation is allowed to use. */
export async function buildCompanyContext({ tender, profileId }) {
  const owner = ownerIdOf(tender);
  let profile = null;
  if (profileId) {
    if (!isObjectId(profileId)) throw httpError(400, 'Invalid companyProfileId');
    profile = await CompanyProfile.findOne({ _id: profileId, owner });
    if (!profile) {
      throw httpError(404, 'That company profile does not belong to this tender owner');
    }
  } else {
    profile = await CompanyProfile.findOne({ owner }).sort({ isDefault: -1, updatedAt: -1 });
  }

  const documents = profile
    ? await DocumentFile.find({
        companyProfileId: profile._id,
        owner,
        processingStatus: 'completed',
        extractionVersion: { $gt: 0 },
      })
        .select('originalName pageCount extractionVersion indexing')
        .sort({ uploadedAt: 1 })
        .lean()
    : [];

  const indexRows = documents.length
    ? await DocumentIndex.find({
        documentId: { $in: documents.map((document) => document._id) },
        status: 'indexed',
      })
        .select('documentId chunkCount')
        .lean()
    : [];
  const indexed = new Set(indexRows.map((row) => String(row.documentId)));

  const documentRows = documents.map((document) => ({
    documentId: String(document._id),
    documentName: document.originalName,
    pageCount: document.pageCount || 0,
    indexed: indexed.has(String(document._id)),
  }));

  const { pages, truncated } = await loadCompanyPages(documents);
  const indexedIds = documentRows.filter((row) => row.indexed).map((row) => row.documentId);
  const evidence = await retrieveCompanyEvidence({ owner, documentIds: indexedIds });

  return {
    profile: profile ? profile.toPublicJSON() : null,
    documents: documentRows,
    pages,
    pagesTruncated: truncated,
    evidence: evidence.rows.map((row) => ({
      documentId: String(row.documentId || ''),
      documentName: row.documentName || 'Company document',
      pageStart: row.pageStart || 1,
      text: String(row.text || row.excerpt || '').slice(0, 1200),
      score: row.score || 0,
    })),
    evidenceStats: { queries: evidence.queryCount, failed: evidence.failed },
  };
}

/** Owner-scoped company evidence search for the workspace evidence panel. */
export async function searchCompanyKnowledge({ user, profileId, query, limit = 8 }) {
  const profile = await resolveProfile(user, profileId);
  const term = String(query || '').trim().slice(0, 300);
  if (!term) throw httpError(400, 'query is required');
  const documents = await DocumentFile.find({
    companyProfileId: profile._id,
    owner: profile.owner,
    processingStatus: 'completed',
  })
    .select('_id originalName')
    .lean();
  if (!documents.length) return { query: term, results: [], total: 0 };

  const ids = documents.map((document) => String(document._id));
  try {
    const result = await ragService.search({ query: term, owner: ownerIdOf(profile), documentIds: ids, topK: limit });
    return {
      query: term,
      results: (result?.results || []).slice(0, limit).map((row) => ({
        documentId: String(row.documentId || ''),
        documentName: row.documentName || 'Company document',
        pageStart: row.pageStart || 1,
        pageEnd: row.pageEnd || row.pageStart || 1,
        sectionTitle: row.sectionTitle || '',
        score: row.score || 0,
        text: row.text || '',
      })),
      total: result?.results?.length || 0,
    };
  } catch {
    // Vector search can be unavailable; fall back to lexical page matching so
    // the panel still shows real page text instead of failing.
    const pages = await DocumentPage.find({ documentId: { $in: ids } })
      .sort({ pageNumber: 1 })
      .limit(400)
      .lean();
    const lowered = term.toLowerCase();
    const results = pages
      .filter((page) => String(page.text || '').toLowerCase().includes(lowered))
      .slice(0, limit)
      .map((page) => ({
        documentId: String(page.documentId),
        documentName:
          documents.find((document) => String(document._id) === String(page.documentId))?.originalName || 'Company document',
        pageStart: page.pageNumber,
        pageEnd: page.pageNumber,
        sectionTitle: '',
        score: 0,
        text: String(page.text || '').slice(0, 1200),
      }));
    return { query: term, results, total: results.length, fallback: 'lexical' };
  }
}

export async function companyAdminOverview() {
  const [profiles, documents, processed, failed] = await Promise.all([
    CompanyProfile.countDocuments(),
    DocumentFile.countDocuments({ scope: 'company' }),
    DocumentFile.countDocuments({ scope: 'company', processingStatus: 'completed' }),
    DocumentFile.countDocuments({ scope: 'company', processingStatus: 'failed' }),
  ]);
  return { profiles, documents, processedDocuments: processed, failedDocuments: failed };
}
