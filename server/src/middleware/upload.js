import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { env, uploadMaxBytes } from '../config/env.js';
import { getStorage } from '../services/storage/index.js';
import { httpError } from '../utils/http-error.js';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx']);
const ALLOWED_DECLARED_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
  'application/zip',
  'application/msword',
]);

async function discardFiles(files = []) {
  await Promise.all(
    files
      .filter((file) => file?.path)
      .map((file) => fs.unlink(file.path).catch(() => undefined))
  );
}

function storageEngine() {
  const storage = getStorage();
  const tempDir = path.resolve(storage.baseDir, 'tmp');
  return multer.diskStorage({
    destination: (req, file, cb) => {
      fs.mkdir(tempDir, { recursive: true })
        .then(() => cb(null, tempDir))
        .catch(cb);
    },
    filename: (req, file, cb) => {
      const suffix = path.extname(file.originalname || '').toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomUUID()}${suffix || '.upload'}`);
    },
  });
}

const uploader = multer({
  storage: storageEngine(),
  limits: {
    fileSize: uploadMaxBytes(),
    files: env.maxUploadFiles,
    fields: 10,
  },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      return cb(
        httpError(400, `"${file.originalname}" is not supported. Upload PDF or DOCX files only.`)
      );
    }
    if (file.mimetype && !ALLOWED_DECLARED_TYPES.has(file.mimetype)) {
      return cb(
        httpError(400, `"${file.originalname}" has an unexpected content type (${file.mimetype}).`)
      );
    }
    return cb(null, true);
  },
});

/**
 * Accepts up to UPLOAD_MAX_FILES documents in the `files` field.
 * Real file signatures are validated after Multer writes the temp file.
 */
export function uploadTenderDocuments(req, res, next) {
  uploader.array('files', env.maxUploadFiles)(req, res, (err) => {
    if (!err) return next();

    discardFiles(req.files).finally(() => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(httpError(413, `Each file must be ${env.uploadMaxMb} MB or smaller.`));
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(
            httpError(400, `You can upload at most ${env.maxUploadFiles} files at a time.`)
          );
        }
        return next(httpError(400, err.message));
      }
      return next(err);
    });
  });
}
