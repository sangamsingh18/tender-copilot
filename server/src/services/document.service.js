import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DocumentFile, PROCESSING_STATUSES } from '../models/document.model.js';
import { DocumentPage } from '../models/document-page.model.js';
import { DocumentSection } from '../models/document-section.model.js';
import { DocumentTable } from '../models/document-table.model.js';
import { Requirement } from '../models/requirement.model.js';
import { Tender } from '../models/tender.model.js';
import { httpError } from '../utils/http-error.js';
import { validateDocumentFile } from '../utils/file-signature.js';
import { escapeRegex, optionalEnum, pagination } from '../utils/validate.js';
import { getStorage } from './storage/index.js';
import { removeDocumentIndex, removeTenderIndex } from './indexing.service.js';

function ownerIdOf(resource) {
  const owner = resource?.owner;
  return String(owner?._id ?? owner ?? '');
}

export async function assertTenderAccess(tender, user) {
  const isOwner = ownerIdOf(tender) === user._id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this tender');
  }
  return { isOwner, isAdmin: user.role === 'admin' && !isOwner };
}

export function assertDocumentAccess(document, user) {
  const isOwner = ownerIdOf(document) === user._id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this document');
  }
  return { isOwner, isAdmin: user.role === 'admin' && !isOwner };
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

function safeOriginalName(name) {
  const base = path.basename(String(name || 'document'));
  const cleaned = base.replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_').trim();
  return (cleaned || 'document').slice(0, 200);
}

/**
 * Recomputes the tender's document counters from the Document collection so
 * dashboard statistics always match reality.
 */
export async function syncTenderDocumentCounts(tenderId) {
  if (!tenderId) return { total: 0, processed: 0 };
  const [total, processed] = await Promise.all([
    DocumentFile.countDocuments({ tenderId }),
    DocumentFile.countDocuments({ tenderId, processingStatus: 'completed' }),
  ]);
  await Tender.updateOne(
    { _id: tenderId },
    { $set: { documentsTotal: total, documentsProcessed: processed } }
  );
  return { total, processed };
}

/**
 * Validates, stores and records one uploaded file. The temp file is always
 * removed when validation, duplicate detection or persistence fails.
 */
export async function createDocumentFromUpload({ file, tender, user }) {
  const storage = getStorage();
  const originalName = safeOriginalName(file.originalname);
  const tempPath = file.path;

  try {
    const detected = await validateDocumentFile(tempPath, originalName);
    const checksum = await checksumFile(tempPath);

    const duplicate = await DocumentFile.findOne({
      owner: user._id,
      tenderId: tender._id,
      checksum,
    });
    if (duplicate) {
      throw httpError(409, `"${originalName}" has already been uploaded to this tender.`, {
        duplicate: true,
        documentId: duplicate._id.toString(),
      });
    }

    const storedName = `${crypto.randomUUID()}${detected.extension}`;
    const storageKey = `${user._id}/${tender._id}/${storedName}`;
    await storage.saveFile(tempPath, storageKey);

    try {
      const document = await DocumentFile.create({
        originalName,
        storedName,
        mimeType: detected.mimeType,
        fileExtension: detected.extension,
        fileSize: file.size,
        storageKey,
        storageProvider: storage.name,
        tenderId: tender._id,
        owner: user._id,
        uploadStatus: 'uploaded',
        processingStatus: 'pending',
        uploadedAt: new Date(),
        checksum,
      });
      await syncTenderDocumentCounts(tender._id);
      return document;
    } catch (err) {
      await storage.delete(storageKey).catch(() => undefined);
      throw err;
    }
  } catch (err) {
    await fs.unlink(tempPath).catch(() => undefined);
    throw err;
  }
}

export async function removeDocument(document) {
  const storage = getStorage();
  await storage.delete(document.storageKey).catch((err) => {
    console.warn(`[storage] could not delete ${document.storageKey}: ${err.message}`);
  });
  // Extracted pages, sections, tables and requirements belong to the document.
  const owned = { documentId: document._id };
  await Promise.all([
    DocumentPage.deleteMany(owned),
    DocumentSection.deleteMany(owned),
    DocumentTable.deleteMany(owned),
    Requirement.deleteMany(owned),
  ]).catch((err) => {
    console.warn(`[documents] could not remove extracted content: ${err.message}`);
  });
  await document.deleteOne();
  // Phase 5: vectors, index record and document-scoped chats go with the file.
  await removeDocumentIndex(document._id);
  await syncTenderDocumentCounts(document.tenderId);
}

/**
 * Deletes every stored file for a tender, then the document records.
 * Used by tender deletion so no orphaned binaries remain on disk.
 */
export async function removeTenderDocuments(tenderId) {
  const documents = await DocumentFile.find({ tenderId });
  for (const document of documents) {
    await removeDocument(document);
  }
  // Also clears tender-wide conversations and any orphaned vectors.
  await removeTenderIndex(tenderId);
  return documents.length;
}

/** Owner-scoped document library across tenders and company knowledge. */
export async function listDocumentsForUser({ user, query = {} }) {
  const { page, limit, skip } = pagination(query);
  const filter = { owner: user._id };

  if (query.scope) filter.scope = optionalEnum(query.scope, 'scope', ['tender', 'company']);
  if (query.processingStatus) {
    filter.processingStatus = optionalEnum(query.processingStatus, 'processingStatus', PROCESSING_STATUSES);
  }
  if (query.search) {
    filter.originalName = new RegExp(escapeRegex(String(query.search).slice(0, 120)), 'i');
  }

  const [rows, total] = await Promise.all([
    DocumentFile.find(filter)
      .sort({ uploadedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-storageKey')
      .populate('tenderId', 'title referenceNumber')
      .lean(),
    DocumentFile.countDocuments(filter),
  ]);

  return {
    items: rows.map((row) => {
      const tender = row.tenderId && typeof row.tenderId === 'object' ? row.tenderId : null;
      return {
        id: String(row._id),
        originalName: row.originalName,
        mimeType: row.mimeType,
        fileExtension: row.fileExtension,
        fileSize: row.fileSize,
        scope: row.scope || 'tender',
        companyProfileId: row.companyProfileId ? String(row.companyProfileId) : null,
        tender: tender
          ? {
              id: String(tender._id),
              title: tender.title,
              referenceNumber: tender.referenceNumber || '',
            }
          : null,
        processingStatus: row.processingStatus,
        pageCount: row.pageCount || 0,
        sectionCount: row.sectionCount || 0,
        requirementCount: row.requirementCount || 0,
        uploadedAt: row.uploadedAt,
        errorMessage: row.errorMessage || '',
      };
    }),
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}
