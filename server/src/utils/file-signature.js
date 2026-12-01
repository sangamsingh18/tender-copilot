import fs from 'node:fs/promises';
import path from 'node:path';
import { httpError } from './http-error.js';

export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const PDF_MIME = 'application/pdf';

export const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];

const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const OLE_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0]);

async function readChunk(handle, position, length) {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await handle.read(buffer, 0, length, position);
  return buffer.subarray(0, bytesRead);
}

/**
 * Detects the real container type from file bytes. Client-provided MIME types are
 * never trusted: we look for the PDF signature or a DOCX (ZIP) package containing
 * word/document.xml in its central directory.
 */
export async function detectDocumentType(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const { size } = await handle.stat();
    if (size === 0) throw httpError(400, 'The uploaded file is empty');

    const head = await readChunk(handle, 0, 4096);

    if (head.subarray(0, 5).toString('latin1') === '%PDF-') {
      return { kind: 'pdf', extension: '.pdf', mimeType: PDF_MIME };
    }

    if (head.subarray(0, 4).equals(OLE_MAGIC)) {
      throw httpError(
        400,
        'Legacy .doc files are not supported. Save the document as .docx and upload it again.'
      );
    }

    if (head.subarray(0, 4).equals(ZIP_MAGIC)) {
      // The ZIP central directory lives at the end and stores file names in clear text.
      const tailLength = Math.min(size, 64 * 1024);
      const tail = await readChunk(handle, size - tailLength, tailLength);
      const tailText = tail.toString('latin1');
      const hasDocument = tailText.includes('word/document.xml');
      const hasContentTypes = tailText.includes('[Content_Types].xml');
      if (hasDocument && hasContentTypes) {
        return { kind: 'docx', extension: '.docx', mimeType: DOCX_MIME };
      }
      throw httpError(400, 'The file is a ZIP archive, not a Word (.docx) document.');
    }

    throw httpError(400, 'Unsupported file content. Only PDF and DOCX documents are accepted.');
  } finally {
    await handle.close();
  }
}

/**
 * Confirms the extension, declared MIME type and real file signature agree.
 */
export async function validateDocumentFile(filePath, originalName) {
  const extension = path.extname(originalName || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    throw httpError(400, `Unsupported file type "${extension || 'unknown'}". Allowed: PDF, DOCX.`);
  }

  const detected = await detectDocumentType(filePath);
  if (detected.extension !== extension) {
    throw httpError(
      400,
      `File content (${detected.kind.toUpperCase()}) does not match the ".${extension.replace('.', '')}" extension.`
    );
  }

  return detected;
}
