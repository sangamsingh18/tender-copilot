/**
 * Phase 4 end-to-end API tests (real MongoDB, real Python service, real files).
 * Requires MongoDB, the Node API and the Python service to be running.
 * Run from server/:  node test/phase4.api.test.mjs
 * Fixtures: run `python tests/make_fixtures.py` in ai-service/ first, or set PHASE4_FIXTURES.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const API = process.env.API_URL || 'http://127.0.0.1:5000/api';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIX = process.env.PHASE4_FIXTURES || path.resolve(HERE, '../../ai-service/tests/fixtures');
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tender_copilot';

const token = (uid, email, name) =>
  'dev_' + Buffer.from(JSON.stringify({ uid, email, name })).toString('base64url');

const OWNER = token('dev-user-1', 'user1@tendercopilot.test', 'Dev User');
const OTHER = token('dev-user-2', 'user2@tendercopilot.test', 'Other User');
const ADMIN = token('dev-admin-1', 'admin@tendercopilot.test', 'Dev Admin');

let passed = 0;
const failed = [];
const results = [];

function check(name, condition, detail = '') {
  const line = `${condition ? 'PASS' : 'FAIL'}  ${name}  [${String(detail).slice(0, 120)}]`;
  if (condition) passed += 1;
  else failed.push(name);
  results.push(line);
  console.log(`${new Date().toISOString().slice(11, 19)}  ${line}`);
}

async function request(path, { method = 'GET', token: bearer, body, headers = {} } = {}) {
  const options = { method, headers: { ...headers } };
  if (bearer) options.headers.Authorization = `Bearer ${bearer}`;
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${API}${path}`, options);
  const contentType = response.headers.get('content-type') || '';
  let payload = null;
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  } else {
    payload = await response.text().catch(() => '');
  }
  return { status: response.status, body: payload, headers: response.headers, contentType };
}

async function uploadFiles(tenderId, files, bearer = OWNER) {
  const form = new FormData();
  for (const file of files) {
    const buffer = await fs.readFile(`${FIX}/${file}`);
    form.append('files', new Blob([buffer]), file);
  }
  const response = await fetch(`${API}/tenders/${tenderId}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${bearer}` },
    body: form,
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

async function waitForDocument(documentId, { timeoutMs = 240_000 } = {}) {
  const started = Date.now();
  let last = null;
  console.log(`waiting for ${documentId}`);
  while (Date.now() - started < timeoutMs) {
    const { body } = await request(`/documents/${documentId}`, { token: OWNER });
    last = body?.document;
    if (!last) console.log('poll returned no document', JSON.stringify(body)?.slice(0, 160));
    if (last && ['completed', 'failed'].includes(last.processingStatus)) return last;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return last;
}

async function main() {
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;
  const pages = db.collection('documentpages');
  const requirements = db.collection('requirements');
  const sections = db.collection('documentsections');

  // ---------------------------------------------------------------- setup
  const tenderRes = await request('/tenders', {
    method: 'POST',
    token: OWNER,
    body: {
      title: `Phase 4 Intelligence ${Date.now()}`,
      buyer: 'Test Buyer',
      status: 'draft',
      submissionDeadline: '2027-06-30',
    },
  });
  check('create tender', tenderRes.status === 201, tenderRes.status);
  const tenderId = tenderRes.body?.tender?.id;
  check('tender id returned', Boolean(tenderId), tenderId);

  // ---------------------------------------------------------------- PDF
  const pdfUpload = await uploadFiles(tenderId, ['spec-tender.pdf']);
  check('PDF upload accepted', pdfUpload.status === 201 && pdfUpload.body?.uploaded === 1, pdfUpload.status);
  const pdfId = pdfUpload.body?.documents?.[0]?.id;
  check('PDF document queued', pdfUpload.body?.documents?.[0]?.processingStatus === 'pending', pdfUpload.body?.documents?.[0]?.processingStatus);

  const pdf = await waitForDocument(pdfId);
  check('PDF processing completed', pdf?.processingStatus === 'completed', pdf?.errorMessage);
  check('PDF page count 12', pdf?.pageCount === 12, pdf?.pageCount);
  check('PDF processor version', pdf?.processorVersion === '4.0.0', pdf?.processorVersion);
  check('PDF sections detected', (pdf?.sectionCount || 0) >= 12, pdf?.sectionCount);
  check('PDF requirements detected', (pdf?.requirementCount || 0) >= 18, pdf?.requirementCount);
  check('PDF tables detected', (pdf?.tableCount || 0) >= 2, pdf?.tableCount);
  check('PDF full text stored', (pdf?.content?.charCount || 0) > 1000, pdf?.content?.charCount);
  check('PDF preview capped at 4000', (pdf?.textPreview || '').length <= 4000, (pdf?.textPreview || '').length);
  check(
    'Document record holds no page text',
    !JSON.stringify(pdf?.extraction?.pages || []).includes('"text"'),
    'summary only'
  );
  check('PDF quality coverage', pdf?.quality?.textCoverage === 1, pdf?.quality?.textCoverage);

  const content1 = await request(`/documents/${pdfId}/content?page=1&limit=2`, { token: OWNER });
  check('content endpoint 200', content1.status === 200, content1.status);
  check('content returns full page text', content1.body?.pages?.[0]?.text?.includes('Executive Summary'), content1.body?.pages?.[0]?.charCount);
  check('content page numbering', content1.body?.pages?.[1]?.pageNumber === 2, content1.body?.pages?.[1]?.pageNumber);
  check('content pagination limit', content1.body?.pages?.length === 2, content1.body?.pages?.length);
  check('content reports page count', content1.body?.pageCount === 12, content1.body?.pageCount);

  const lastPage = await request(`/documents/${pdfId}/pages/12`, { token: OWNER });
  check('single page endpoint', lastPage.status === 200 && lastPage.body?.page?.pageNumber === 12, lastPage.status);
  check('single page text', lastPage.body?.page?.text?.includes('Page 12 of 12'), lastPage.body?.page?.text?.slice(0, 40));

  const missingPage = await request(`/documents/${pdfId}/pages/99`, { token: OWNER });
  check('missing page 404', missingPage.status === 404, missingPage.status);

  const fullText = await request(`/documents/${pdfId}/full-text`, { token: OWNER });
  check('full-text 200 text/plain', fullText.status === 200 && fullText.contentType.includes('text/plain'), fullText.contentType);
  check('full-text contains all 12 pages', ['Page 1 of 12', 'Page 7 of 12', 'Page 12 of 12'].every((m) => fullText.body.includes(m)), fullText.body.length);
  check('full-text attachment header', (fullText.headers.get('content-disposition') || '').includes('attachment'), fullText.headers.get('content-disposition'));

  const sectionsRes = await request(`/documents/${pdfId}/sections`, { token: OWNER });
  const sectionTypes = new Set((sectionsRes.body?.items || []).map((item) => item.type));
  check('sections endpoint', sectionsRes.status === 200 && sectionsRes.body.total >= 12, sectionsRes.body?.total);
  check(
    'all key section types detected',
    ['executive_summary', 'scope_of_work', 'eligibility_criteria', 'technical_specifications', 'financial_requirements', 'submission_requirements', 'important_deadlines', 'terms_and_conditions', 'penalty_clauses', 'payment_terms', 'warranty_requirements', 'evaluation_criteria'].every((type) => sectionTypes.has(type)),
    [...sectionTypes].slice(0, 6)
  );
  check('sections keep page references', (sectionsRes.body?.items || []).every((item) => item.startPage >= 1 && item.endPage >= item.startPage), '');
  const filteredSections = await request(`/documents/${pdfId}/sections?type=scope_of_work`, { token: OWNER });
  check('sections type filter', filteredSections.body?.items?.every((item) => item.type === 'scope_of_work'), filteredSections.body?.total);

  const reqRes = await request(`/documents/${pdfId}/requirements?limit=5`, { token: OWNER });
  check('requirements endpoint', reqRes.status === 200 && reqRes.body.total >= 18, reqRes.body?.total);
  check('requirements pagination', reqRes.body?.items?.length === 5, reqRes.body?.items?.length);
  check('requirements facets', Object.keys(reqRes.body?.categories || {}).length >= 4, JSON.stringify(reqRes.body?.categories));
  const first = reqRes.body?.items?.[0];
  check('requirement structure', Boolean(first?.title && first?.category && first?.sourcePage && first?.sourceText && first?.method), JSON.stringify(first)?.slice(0, 120));
  check('requirement confidence', first && first.confidence > 0 && first.confidence <= 0.95, first?.confidence);

  const techReq = await request(`/documents/${pdfId}/requirements?category=Technical`, { token: OWNER });
  check('requirements category filter', (techReq.body?.items || []).every((item) => item.category === 'Technical') && techReq.body.total > 0, techReq.body?.total);

  const reviewReq = await request(`/documents/${pdfId}/requirements?review=true&limit=50`, { token: OWNER });
  check('requirements needs-review filter', (reviewReq.body?.items || []).every((item) => item.needsReview === true), reviewReq.body?.total);

  const searchReq = await request(`/documents/${pdfId}/requirements?search=licence`, { token: OWNER });
  check('requirements search', searchReq.body?.total >= 1, searchReq.body?.total);

  const statusRes = await request(`/documents/${pdfId}/status`, { token: OWNER });
  check('status endpoint', statusRes.status === 200 && statusRes.body.processingStatus === 'completed', statusRes.body?.processingStatus);
  check('status reports counts', statusRes.body.requirementCount >= 18 && statusRes.body.pageCount === 12, `${statusRes.body.pageCount}/${statusRes.body.requirementCount}`);

  const dbPageCount = await pages.countDocuments({ documentId: new mongoose.Types.ObjectId(pdfId) });
  check('pages persisted in MongoDB', dbPageCount === 12, dbPageCount);
  const dbReqCount = await requirements.countDocuments({ documentId: new mongoose.Types.ObjectId(pdfId) });
  check('requirements persisted in MongoDB', dbReqCount >= 18, dbReqCount);

  // ---------------------------------------------------------------- DOCX
  const docxUpload = await uploadFiles(tenderId, ['spec-tender.docx']);
  const docxId = docxUpload.body?.documents?.[0]?.id;
  const docx = await waitForDocument(docxId);
  check('DOCX processing completed', docx?.processingStatus === 'completed', docx?.errorMessage);
  check('DOCX requirements', (docx?.requirementCount || 0) >= 6, docx?.requirementCount);
  check('DOCX tables', (docx?.tableCount || 0) >= 1, docx?.tableCount);
  check('DOCX metadata title', docx?.extraction?.metadata?.title === 'Bridge Rehabilitation Works', docx?.extraction?.metadata?.title);
  const docxText = await request(`/documents/${docxId}/full-text`, { token: OWNER });
  check('DOCX table cells in text', docxText.body.includes('Deck panels') && docxText.body.includes('Expansion joints'), '');
  check('DOCX header/footer in metadata', JSON.stringify(docx?.extraction?.metadata || {}).includes('CIB-2027-014'), '');

  // ---------------------------------------------------------------- large
  const largeUpload = await uploadFiles(tenderId, ['large.pdf']);
  const largeId = largeUpload.body?.documents?.[0]?.id;
  const large = await waitForDocument(largeId, { timeoutMs: 300_000 });
  check('large PDF completed', large?.processingStatus === 'completed', large?.errorMessage);
  check('large PDF 120 pages', large?.pageCount === 120, large?.pageCount);
  check('large PDF content not truncated', (large?.content?.charCount || 0) > 15000, large?.content?.charCount);
  const largePage = await request(`/documents/${largeId}/pages/120`, { token: OWNER });
  check('large PDF last page readable', largePage.status === 200 && largePage.body?.page?.pageNumber === 120, largePage.status);
  const largeDbPages = await pages.countDocuments({ documentId: new mongoose.Types.ObjectId(largeId) });
  check('large PDF all pages persisted', largeDbPages === 120, largeDbPages);

  // ---------------------------------------------------------------- mixed scan
  const mixedUpload = await uploadFiles(tenderId, ['mixed.pdf']);
  const mixed = await waitForDocument(mixedUpload.body?.documents?.[0]?.id);
  check('mixed PDF completed', mixed?.processingStatus === 'completed', mixed?.errorMessage);
  check('mixed PDF both pages', mixed?.pageCount === 2, mixed?.pageCount);
  check('mixed PDF scanned page flagged', JSON.stringify(mixed?.extraction?.pages || []).includes('"isScanned":true'), '');
  check('mixed PDF OCR unavailable reported', mixed?.ocr?.available === false, mixed?.ocr?.reason);

  // ---------------------------------------------------------------- OCR unavailable / scanned only
  const scannedUpload = await uploadFiles(tenderId, ['scanned.pdf']);
  const scannedId = scannedUpload.body?.documents?.[0]?.id;
  const scanned = await waitForDocument(scannedId);
  check('scanned-only PDF fails gracefully', scanned?.processingStatus === 'failed', scanned?.processingStatus);
  check('scanned-only error is explanatory', /No extractable text|OCR/i.test(scanned?.errorMessage || ''), scanned?.errorMessage);
  const scannedReprocess = await request(`/documents/${scannedId}/reprocess`, { method: 'POST', token: OWNER });
  check('scanned reprocess accepted', scannedReprocess.status === 202, scannedReprocess.status);
  const scannedAgain = await waitForDocument(scannedId);
  check('scanned reprocess fails again (no fake OCR)', scannedAgain?.processingStatus === 'failed', scannedAgain?.processingStatus);

  // ---------------------------------------------------------------- empty
  const emptyUpload = await uploadFiles(tenderId, ['empty.pdf']);
  const empty = await waitForDocument(emptyUpload.body?.documents?.[0]?.id);
  check('empty PDF fails clearly', empty?.processingStatus === 'failed' && /No extractable text/.test(empty?.errorMessage || ''), empty?.errorMessage);

  // ---------------------------------------------------------------- reprocess completed doc
  const reprocess = await request(`/documents/${pdfId}/reprocess`, { method: 'POST', token: OWNER });
  check('reprocess accepted', reprocess.status === 202, reprocess.status);
  const pdfAfter = await waitForDocument(pdfId);
  check('reprocess completed', pdfAfter?.processingStatus === 'completed', pdfAfter?.errorMessage);
  const pagesAfter = await pages.countDocuments({ documentId: new mongoose.Types.ObjectId(pdfId) });
  check('reprocess replaces pages (no duplicates)', pagesAfter === 12, pagesAfter);
  check('reprocess deepens extraction version', (pdfAfter?.extractionVersion || 0) >= 2, pdfAfter?.extractionVersion);

  // ---------------------------------------------------------------- permissions
  const otherContent = await request(`/documents/${pdfId}/content`, { token: OTHER });
  check('cross-user content 403', otherContent.status === 403, otherContent.status);
  const otherSections = await request(`/documents/${pdfId}/sections`, { token: OTHER });
  check('cross-user sections 403', otherSections.status === 403, otherSections.status);
  const otherText = await request(`/documents/${pdfId}/full-text`, { token: OTHER });
  check('cross-user full-text 403', otherText.status === 403, otherText.status);
  const otherReq = await request(`/documents/${pdfId}/requirements`, { token: OTHER });
  check('cross-user requirements 403', otherReq.status === 403, otherReq.status);
  const anon = await request(`/documents/${pdfId}/content`);
  check('unauthenticated content 401', anon.status === 401, anon.status);

  const adminContent = await request(`/documents/${pdfId}/content`, { token: ADMIN });
  check('admin content access', adminContent.status === 200, adminContent.status);
  const adminText = await request(`/documents/${pdfId}/full-text`, { token: ADMIN });
  check('admin full-text access', adminText.status === 200, adminText.status);
  const audit = await request('/admin/activity?action=document.text_viewed_by_admin&limit=5', { token: ADMIN });
  check('admin text access audited', (audit.body?.items || audit.body?.logs || []).length >= 1, JSON.stringify(audit.body)?.slice(0, 100));

  // ---------------------------------------------------------------- legacy doc upgrade
  const legacyId = '6b0c494844cf86ec61e476df';
  const legacyBefore = await request(`/documents/${legacyId}`, { token: OWNER });
  check('legacy document still readable', legacyBefore.status === 200, legacyBefore.status);
  const legacyReprocess = await request(`/documents/${legacyId}/reprocess`, { method: 'POST', token: OWNER });
  check('legacy document reprocess accepted', legacyReprocess.status === 202, legacyReprocess.status);
  const legacyAfter = await waitForDocument(legacyId);
  check('legacy document upgraded with content', legacyAfter?.processingStatus === 'completed' && (legacyAfter?.content?.charCount || 0) > 0, legacyAfter?.errorMessage);
  const legacyContent = await request(`/documents/${legacyId}/content`, { token: OWNER });
  check('legacy document page text retrievable', legacyContent.status === 200 && legacyContent.body?.pages?.length >= 1, legacyContent.status);

  // ---------------------------------------------------------------- deletion cascade
  const beforeDeletePages = await pages.countDocuments({ documentId: new mongoose.Types.ObjectId(mixedUpload.body?.documents?.[0]?.id) });
  check('mixed pages stored before delete', beforeDeletePages > 0, beforeDeletePages);
  const deleteRes = await request(`/documents/${mixedUpload.body?.documents?.[0]?.id}`, { method: 'DELETE', token: OWNER });
  check('document delete', deleteRes.status === 200, deleteRes.status);
  const afterDeletePages = await pages.countDocuments({ documentId: new mongoose.Types.ObjectId(mixedUpload.body?.documents?.[0]?.id) });
  const afterDeleteReqs = await requirements.countDocuments({ documentId: new mongoose.Types.ObjectId(mixedUpload.body?.documents?.[0]?.id) });
  check('delete removes stored pages', afterDeletePages === 0, afterDeletePages);
  check('delete removes stored requirements', afterDeleteReqs === 0, afterDeleteReqs);
  const deletedContent = await request(`/documents/${mixedUpload.body?.documents?.[0]?.id}/content`, { token: OWNER });
  check('deleted document content 404', deletedContent.status === 404, deletedContent.status);

  // ---------------------------------------------------------------- tender deletion cascade
  const docIds = [pdfId, docxId, largeId, scannedId, emptyUpload.body?.documents?.[0]?.id].filter(Boolean);
  const tenderDelete = await request(`/tenders/${tenderId}`, { method: 'DELETE', token: OWNER });
  check('tender delete', tenderDelete.status === 200, tenderDelete.status);
  const remainingPages = await pages.countDocuments({ tenderId: new mongoose.Types.ObjectId(tenderId) });
  const remainingReqs = await requirements.countDocuments({ tenderId: new mongoose.Types.ObjectId(tenderId) });
  const remainingSections = await sections.countDocuments({ tenderId: new mongoose.Types.ObjectId(tenderId) });
  check('tender delete removes pages', remainingPages === 0, remainingPages);
  check('tender delete removes requirements', remainingReqs === 0, remainingReqs);
  check('tender delete removes sections', remainingSections === 0, remainingSections);
  check('tender cascaded its documents', (await request(`/documents/${docIds[0]}`, { token: OWNER })).status === 404, '404 expected');

  console.log(results.join('\n'));
  console.log(`\n${passed}/${passed + failed.length} checks passed`);
  if (failed.length) {
    console.log('FAILED:', failed);
  }

  await mongoose.disconnect();
  process.exit(failed.length ? 1 : 0);
}

main().catch(async (err) => {
  console.error('TEST RUN ERROR', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
