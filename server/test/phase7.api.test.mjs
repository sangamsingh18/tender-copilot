/**
 * Phase 7 API suite: compliance matrix, eligibility, evidence grounding,
 * review workflow, versioning, reports, admin statistics, RBAC, concurrency,
 * retries, rate limiting and cascade deletion.
 *
 * Requires MongoDB, the API (:5000) and the AI service (:8000). Assessments use
 * the real seeded tender, its extracted requirements and indexed pages; nothing
 * is mocked.
 *
 * Run: cd server && node test/phase7.api.test.mjs
 */
import mongoose from 'mongoose';
import { BidderProfile } from '../src/models/bidder-profile.model.js';
import { ComplianceAssessment } from '../src/models/compliance-assessment.model.js';
import { ComplianceConfig } from '../src/models/compliance-config.model.js';
import { ComplianceRequirement } from '../src/models/compliance-requirement.model.js';
import { DocumentPage } from '../src/models/document-page.model.js';
import { ActivityLog } from '../src/models/activity-log.model.js';
import { Tender } from '../src/models/tender.model.js';
import { User } from '../src/models/user.model.js';

const API = process.env.API_URL || 'http://127.0.0.1:5000/api';
const AI = process.env.AI_URL || 'http://127.0.0.1:8000';
const TENDER_ID = process.env.PHASE7_TENDER_ID || '6b0c494844cf86ec61e476dd';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tender_copilot';

let passed = 0;
const failures = [];

function check(label, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok  ${label}`);
  } else {
    failures.push(`${label}${extra ? ` — ${extra}` : ''}`);
    console.log(`FAIL  ${label}${extra ? ` — ${extra}` : ''}`);
  }
}

function token(uid, email, name) {
  return `dev_${Buffer.from(JSON.stringify({ uid, email, name })).toString('base64url')}`;
}

const USER1 = token('dev-user-1', 'user1@tendercopilot.test', 'User One');
const USER2 = token('dev-user-2', 'user2@tendercopilot.test', 'User Two');
const ADMIN = token('dev-admin-1', 'admin@tendercopilot.test', 'Admin');
const RATE_USER = token('dev-user-rate7', 'rate7@tendercopilot.test', 'Rate Probe');

async function call(pathname, { method = 'GET', body, auth = USER1, base = API } = {}) {
  const headers = {};
  if (auth) headers.Authorization = `Bearer ${auth}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data, headers: response.headers, raw: text };
}

async function binary(pathname, { auth = USER1 } = {}) {
  const headers = auth ? { Authorization: `Bearer ${auth}` } : {};
  const response = await fetch(`${API}${pathname}`, { headers });
  const buffer = Buffer.from(await response.arrayBuffer());
  return { status: response.status, headers: response.headers, buffer };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForAssessment(id, { auth = USER1, timeoutMs = 180_000 } = {}) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeoutMs) {
    const response = await call(`/compliance-assessments/${id}`, { auth });
    if (response.status !== 200) {
      await sleep(1500);
      continue;
    }
    last = response.data;
    const status = last?.assessment?.assessmentStatus;
    if (status === 'completed' || status === 'failed') return last;
    await sleep(2000);
  }
  return last;
}

const BIDDER = {
  companyName: 'BridgeWorks Ltd',
  registrationNumber: 'REG-2020-9911',
  taxId: 'TAX-7788',
  yearsExperience: 12,
  annualTurnover: 8000000,
  currency: 'USD',
  workforce: 120,
  certifications: [
    { name: 'ISO 9001:2015', issuer: 'SGS', validUntil: '2028-06-30' },
    { name: 'IEC 60794', issuer: 'SGS', validUntil: '2027-05-01' },
  ],
  licences: [
    { name: 'structural engineering licence', authority: 'Board of Engineers', validUntil: '2029-01-01' },
    { name: 'network installation licence', authority: 'Telecom Authority', validUntil: '2028-01-01' },
  ],
  keyPersonnel: [
    { role: 'Project Manager', count: 2, qualification: 'MSc Civil Engineering' },
    { role: 'Site Engineer', count: 4, qualification: 'BSc Civil Engineering' },
  ],
  equipment: [{ name: 'Bridge inspection equipment', quantity: 4 }],
  documents: [
    { name: 'certificate of incorporation', reference: 'Annex A' },
    { name: 'material certificates', reference: 'Annex C' },
  ],
  acceptsTenderTerms: true,
  notes: 'Phase 7 automated test profile',
};

const STATUS_KEYS = ['compliant', 'partially_compliant', 'non_compliant', 'needs_review', 'not_verifiable'];
const CATEGORY_KEYS = [
  'technical',
  'financial',
  'legal',
  'company_eligibility',
  'experience',
  'certifications',
  'manpower',
  'equipment',
  'documentation',
  'submission',
  'delivery',
  'other',
];

async function main() {
  await mongoose.connect(MONGODB_URI);

  // Clean baseline for this tender so versions and results are deterministic.
  await ComplianceRequirement.deleteMany({ tenderId: TENDER_ID });
  await ComplianceAssessment.deleteMany({ tenderId: TENDER_ID });
  await BidderProfile.deleteMany({ tenderId: TENDER_ID });

  console.log('\n== Phase 7: service health and capabilities ==');
  const health = await call('/health', { auth: null });
  check('API health responds', health.status === 200);
  check('API reports the AI service ok', health.data?.aiService === 'ok', health.data?.aiService);

  const aiHealth = await call('/health', { base: AI, auth: null });
  check('AI service exposes compliance capabilities', aiHealth.data?.complianceAssessment?.enabled === true);

  const caps = await call('/api/compliance/capabilities', { base: AI, auth: null });
  check('capabilities list twelve requirement categories', caps.data?.categories?.length === 12);
  check('capabilities list five compliance statuses', caps.data?.statuses?.length === 5);
  check('capabilities report configurable weights', caps.data?.scoring?.weightsConfigurable === true);
  check(
    'capabilities state missing evidence is not non-compliance',
    caps.data?.scoring?.missingInformationCountedAsNonCompliance === false
  );
  check('capabilities include the disclaimer', /not legal advice/i.test(caps.data?.disclaimer || ''));
  check('capabilities describe evidence grounding', caps.data?.evidence?.quoteVerifiedAgainstPageText === true);
  check('capabilities report the LLM role honestly', /explanation-only/i.test(caps.data?.llm?.role || ''));

  console.log('\n== Phase 7: authentication, ownership and validation ==');
  const anonPost = await call(`/tenders/${TENDER_ID}/compliance-assessment`, { method: 'POST', auth: null });
  check('starting an assessment requires authentication', anonPost.status === 401, String(anonPost.status));
  const anonGet = await call(`/tenders/${TENDER_ID}/compliance-assessment`, { auth: null });
  check('reading an assessment requires authentication', anonGet.status === 401);
  const foreignStart = await call(`/tenders/${TENDER_ID}/compliance-assessment`, { method: 'POST', auth: USER2 });
  check('another user cannot start an assessment', foreignStart.status === 403, String(foreignStart.status));
  const foreignGet = await call(`/tenders/${TENDER_ID}/compliance-assessment`, { auth: USER2 });
  check('another user cannot read the assessment', foreignGet.status === 403);
  const badTender = await call('/tenders/not-an-id/compliance-assessment', { method: 'POST' });
  check('an invalid tender id is rejected', badTender.status === 400, String(badTender.status));
  const foreignProfile = await call(`/tenders/${TENDER_ID}/bidder-profile`, { auth: USER2 });
  check('another user cannot read the bidder profile', foreignProfile.status === 403);
  const foreignProfileWrite = await call(`/tenders/${TENDER_ID}/bidder-profile`, {
    method: 'PUT',
    auth: USER2,
    body: { companyName: 'Intruder' },
  });
  check('another user cannot change the bidder profile', foreignProfileWrite.status === 403);

  console.log('\n== Phase 7: assessment without bidder information ==');
  const profileBefore = await call(`/tenders/${TENDER_ID}/bidder-profile`);
  check('no bidder profile is recorded initially', profileBefore.data?.profile === null);

  const emptyState = await call(`/tenders/${TENDER_ID}/compliance-assessment`);
  check('the tender reports extracted requirements', (emptyState.data?.extractedRequirements || 0) >= 20);
  check('the tender reports indexed documents', (emptyState.data?.indexedDocuments || 0) >= 1);
  check('assessment is available', emptyState.data?.canAssess === true);
  check('no assessment exists yet', emptyState.data?.assessment === null);

  const [first, second] = await Promise.all([
    call(`/tenders/${TENDER_ID}/compliance-assessment`, { method: 'POST' }),
    call(`/tenders/${TENDER_ID}/compliance-assessment`, { method: 'POST' }),
  ]);
  const accepted = [first, second].filter((response) => response.status === 202);
  const rejected = [first, second].filter((response) => response.status === 409);
  check('one concurrent request is accepted', accepted.length === 1, `${first.status}/${second.status}`);
  check('the duplicate concurrent request is rejected', rejected.length === 1);
  check('the accepted request queues an assessment', accepted[0]?.data?.assessment?.assessmentStatus === 'queued');

  const firstId = accepted[0]?.data?.assessment?.id;
  check('the assessment id is returned', Boolean(firstId));

  const firstDetail = await waitForAssessment(firstId);
  const firstAssessment = firstDetail?.assessment;
  check('the assessment completes', firstAssessment?.assessmentStatus === 'completed', firstAssessment?.errorMessage);
  if (!firstAssessment || firstAssessment.assessmentStatus !== 'completed') {
    await finish();
    return;
  }

  const firstRequirements = firstDetail.requirements ?? [];
  check('every extracted requirement is assessed', firstRequirements.length >= 20, firstRequirements.length);
  check('the version is one', firstAssessment.analysisVersion === 1, firstAssessment.analysisVersion);
  check('the evaluation mode is deterministic', firstAssessment.evaluationMode === 'rules');
  check('no LLM key is reported honestly', /No LLM API key/.test(firstAssessment.llm?.notice || ''));
  check('the overall compliance score is bounded', firstAssessment.overallCompliance >= 0 && firstAssessment.overallCompliance <= 100);
  check('mandatory compliance is reported separately', typeof firstAssessment.mandatoryCompliance === 'number');
  check('eligibility readiness is reported', ['eligible', 'not_eligible', 'incomplete_evidence'].includes(firstAssessment.eligibility?.status));
  check('missing bidder information is not marked eligible', firstAssessment.eligibility?.eligible === false);
  check('the totals add up', firstAssessment.totals?.total === firstRequirements.length);
  check(
    'status counts add up',
    firstAssessment.totals.total ===
      firstAssessment.totals.compliant +
        firstAssessment.totals.partiallyCompliant +
        firstAssessment.totals.nonCompliant +
        firstAssessment.totals.needsReview +
        firstAssessment.totals.notVerifiable
  );
  check(
    'with no bidder information nothing is marked compliant',
    firstRequirements.every((row) => row.status === 'not_verifiable'),
    firstRequirements.map((row) => row.status).join(',')
  );
  check(
    'missing evidence is reported for every unverifiable requirement',
    firstRequirements.every((row) => (row.missingEvidence || []).length >= 1)
  );
  check('an executive summary is stored', (firstAssessment.executiveSummary || '').length > 80);
  check('recommended actions are produced', (firstAssessment.recommendedActions || []).length > 0);
  check('the scoring formula is snapshotted', /statusValue/.test(firstAssessment.scoring?.formula || ''));
  check('the documents used are recorded', (firstAssessment.documents || []).length > 0);
  check('attempts are counted', firstAssessment.attempts >= 1);
  check('the duration is recorded', firstAssessment.durationMs >= 0);
  check('the disclaimer is present in the report', /not legal advice/i.test((await call(`/compliance-assessments/${firstId}/report`)).data?.report?.disclaimer || ''));

  console.log('\n== Phase 7: requirement classification and matrix ==');
  check(
    'every requirement has one of twelve categories',
    firstRequirements.every((row) => CATEGORY_KEYS.includes(row.category))
  );
  check(
    'every requirement has a valid status',
    firstRequirements.every((row) => STATUS_KEYS.includes(row.status))
  );
  check(
    'every requirement has a priority',
    firstRequirements.every((row) => ['mandatory', 'important', 'optional'].includes(row.priority))
  );
  check('mandatory flags match priority', firstRequirements.every((row) => row.mandatory === (row.priority === 'mandatory')));
  check('requirement ids are unique', new Set(firstRequirements.map((row) => row.requirementId)).size === firstRequirements.length);
  check('dedupe keys are unique', new Set(firstRequirements.map((row) => row.dedupeKey)).size === firstRequirements.length);
  check('every requirement has a title', firstRequirements.every((row) => row.title?.length > 0));
  check('every requirement has the original clause', firstRequirements.every((row) => row.sourceText?.length >= 15));
  check('every requirement cites a document', firstRequirements.every((row) => row.sourceDocumentId));
  check('every requirement cites a page', firstRequirements.every((row) => row.sourcePage >= 1));
  check('every requirement has evaluation criteria', firstRequirements.every((row) => row.evaluationCriteria?.length > 10));
  check('every requirement has required evidence', firstRequirements.every((row) => row.requiredEvidence?.length > 10));
  check('every requirement has recommended action', firstRequirements.every((row) => row.recommendedAction?.length > 10));
  check('confidence is bounded', firstRequirements.every((row) => row.confidence >= 0 && row.confidence <= 1));
  check(
    'categories cover technical, financial, legal and documentation',
    ['technical', 'financial', 'legal', 'documentation'].every((key) =>
      firstRequirements.some((row) => row.category === key)
    ),
    Array.from(new Set(firstRequirements.map((row) => row.category))).join(',')
  );
  check(
    'category scores are stored',
    (firstAssessment.categoryScores || []).length >= 6,
    (firstAssessment.categoryScores || []).length
  );
  check(
    'category scores are bounded',
    firstAssessment.categoryScores.every((row) => row.score >= 0 && row.score <= 100)
  );

  // Every quoted clause must exist on its cited page.
  let clauseCitationsChecked = 0;
  let clauseCitationsValid = 0;
  for (const row of firstRequirements.slice(0, 12)) {
    const page = await DocumentPage.findOne({
      documentId: row.sourceDocumentId,
      pageNumber: row.sourcePage,
    })
      .sort({ extractionVersion: -1 })
      .select('text')
      .lean();
    clauseCitationsChecked += 1;
    const normalise = (value) => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (page && normalise(page.text).includes(normalise(row.sourceText))) clauseCitationsValid += 1;
  }
  check(
    'every checked clause quote exists on its cited page',
    clauseCitationsChecked > 0 && clauseCitationsValid === clauseCitationsChecked,
    `${clauseCitationsValid}/${clauseCitationsChecked}`
  );

  console.log('\n== Phase 7: filters, search, sorting and pagination ==');
  const matrix = await call(`/compliance-assessments/${firstId}/matrix`);
  check('the matrix endpoint returns every row', matrix.data?.items?.length === firstRequirements.length);
  check('the matrix documents its twelve columns', matrix.data?.columns?.length === 12);
  check('the matrix aggregates by status', Object.keys(matrix.data?.byStatus || {}).length >= 1);

  const filtered = await call(`/compliance-assessments/${firstId}/requirements?status=not_verifiable&limit=5&page=1`);
  check('filtering by status works', filtered.data?.items?.every((row) => row.status === 'not_verifiable'));
  check('pagination limits the page', filtered.data?.items?.length <= 5);
  check('pagination reports the total', filtered.data?.total === firstRequirements.length);
  check('pagination returns counts by status', typeof filtered.data?.counts?.not_verifiable === 'number');

  const categoryFilter = await call(`/compliance-assessments/${firstId}/requirements?category=experience`);
  check('filtering by category works', categoryFilter.data?.items?.every((row) => row.category === 'experience'));
  check('the experience category is populated', (categoryFilter.data?.items?.length || 0) >= 1);

  const priorityFilter = await call(`/compliance-assessments/${firstId}/requirements?priority=mandatory`);
  check('filtering by priority works', priorityFilter.data?.items?.every((row) => row.priority === 'mandatory'));

  const documentId = firstRequirements[0].sourceDocumentId;
  const documentFilter = await call(`/compliance-assessments/${firstId}/requirements?documentId=${documentId}`);
  check(
    'filtering by document works',
    documentFilter.data?.items?.every((row) => row.sourceDocumentId === documentId)
  );

  const searchTerm = encodeURIComponent(firstRequirements[0].title.split(' ').slice(0, 3).join(' '));
  const search = await call(`/compliance-assessments/${firstId}/requirements?search=${searchTerm}`);
  check('search finds matching requirements', (search.data?.items?.length || 0) >= 1);

  const sorted = await call(`/compliance-assessments/${firstId}/requirements?sort=confidence&order=desc&limit=10`);
  const confidences = (sorted.data?.items || []).map((row) => row.confidence);
  check(
    'sorting by confidence descending works',
    confidences.every((value, index) => index === 0 || confidences[index - 1] >= value)
  );
  const badFilter = await call(`/compliance-assessments/${firstId}/requirements?status=unknown`);
  check('an invalid status filter is rejected', badFilter.status === 400);
  const badDocument = await call(`/compliance-assessments/${firstId}/requirements?documentId=nope`);
  check('an invalid document filter is rejected', badDocument.status === 400);

  console.log('\n== Phase 7: assessment with bidder information ==');
  const profileSave = await call(`/tenders/${TENDER_ID}/bidder-profile`, { method: 'PUT', body: BIDDER });
  check('the bidder profile is saved', profileSave.status === 200 && profileSave.data?.profile?.companyName === BIDDER.companyName);
  check('the profile records certifications', (profileSave.data?.profile?.certifications || []).length === 2);

  const profileRead = await call(`/tenders/${TENDER_ID}/bidder-profile`, { auth: ADMIN });
  check('an admin can read the bidder profile', profileRead.status === 200);

  const secondStart = await call(`/tenders/${TENDER_ID}/compliance-assessment`, { method: 'POST' });
  check('a new assessment is accepted', secondStart.status === 202, String(secondStart.status));
  const secondId = secondStart.data?.assessment?.id;
  const secondDetail = await waitForAssessment(secondId);
  const assessment = secondDetail?.assessment;
  check('the second assessment completes', assessment?.assessmentStatus === 'completed', assessment?.errorMessage);
  if (!assessment || assessment.assessmentStatus !== 'completed') {
    await finish();
    return;
  }

  const requirements = secondDetail.requirements ?? [];
  check('the second version is two', assessment.analysisVersion === 2, assessment.analysisVersion);
  check('compliant requirements now exist', requirements.some((row) => row.status === 'compliant'), assessment.totals?.compliant);
  check('non-compliant requirements are identified', requirements.some((row) => row.status === 'non_compliant'));
  check(
    'not-verifiable requirements remain where evidence is missing',
    requirements.some((row) => row.status === 'not_verifiable')
  );
  check('overall compliance increased', assessment.overallCompliance > firstAssessment.overallCompliance);
  check('mandatory compliance is reported', assessment.mandatoryCompliance > 0);
  check('eligibility still reflects blockers', assessment.eligibility?.eligible === false);
  check('blocking requirements are listed', (assessment.eligibility?.reasons || []).length >= 1);
  check('the scoring snapshot is stored', assessment.scoring?.importanceWeights?.mandatory === 3);
  check(
    'status totals are consistent with rows',
    assessment.totals.compliant === requirements.filter((row) => row.status === 'compliant').length
  );

  const experienceRow = requirements.find((row) => row.category === 'experience' && row.status === 'compliant');
  check('a compliant experience requirement is evaluated', Boolean(experienceRow));
  if (experienceRow) {
    check('the experience evidence cites the bidder profile', experienceRow.evidence?.[0]?.source === 'bidder-profile');
    check('the evidence quotes the recorded years', /12 years/.test(experienceRow.evidence?.[0]?.text || ''));
  }
  const nonCompliant = requirements.find((row) => row.status === 'non_compliant');
  check('a non-compliant requirement explains the gap', (nonCompliant?.explanation || '').length > 20);
  check('a non-compliant requirement lists missing evidence', (nonCompliant?.missingEvidence || []).length >= 1);

  // Explanation numbers must come from the clause or its evidence.
  const numberWords = {
    one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8',
    nine: '9', ten: '10', eleven: '11', twelve: '12', fifteen: '15', twenty: '20', thirty: '30',
    forty: '40', sixty: '60', ninety: '90', hundred: '100',
  };
  const digitise = (value) =>
    String(value || '').replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|sixty|ninety|hundred)\b/gi, (word) => numberWords[word.toLowerCase()]);
  const numericLeak = requirements.find((row) => {
    const allowed = new Set(
      digitise(`${row.sourceText} ${(row.evidence || []).map((item) => item.text).join(' ')}`).match(/\b\d+(?:\.\d+)?\b/g) || []
    );
    const mentioned = row.explanation.match(/\b\d+(?:\.\d+)?\b/g) || [];
    return mentioned.some((value) => !allowed.has(value));
  });
  check('explanations contain no invented numbers', !numericLeak, numericLeak?.title);

  console.log('\n== Phase 7: review workflow and audit trail ==');
  const reviewTarget = requirements.find((row) => row.status === 'not_verifiable') || requirements[0];
  const approve = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'approve', note: 'Checked against the bid file.' },
  });
  check('a finding can be approved', approve.status === 200 && approve.data?.requirement?.reviewerStatus === 'approved');
  check('approval keeps the AI status distinct', approve.data?.requirement?.aiStatus === reviewTarget.aiStatus);
  check('approval records the reviewer', Boolean(approve.data?.requirement?.reviewedBy));
  check('approval appends to the audit history', (approve.data?.requirement?.reviewHistory || []).length === 1);

  const rejectNoNote = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'reject' },
  });
  check('rejecting without a note is rejected', rejectNoNote.status === 400);
  const reject = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'reject', note: 'Evidence does not support this finding.' },
  });
  check('a finding can be rejected', reject.status === 200 && reject.data?.requirement?.reviewerStatus === 'rejected');
  check('rejection moves the row to needs review', reject.data?.requirement?.status === 'needs_review');
  check('the AI status is preserved after rejection', reject.data?.requirement?.aiStatus === reviewTarget.aiStatus);

  const setStatus = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'set_status', status: 'partially_compliant', note: 'Partial evidence supplied.' },
  });
  check('a reviewer can change the status', setStatus.data?.requirement?.status === 'partially_compliant');
  check('an override is recorded as such', setStatus.data?.requirement?.reviewerStatus === 'overridden');
  const invalidStatus = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'set_status', status: 'unknown' },
  });
  check('an invalid status is rejected', invalidStatus.status === 400);

  const comment = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'comment', note: 'Bid team to confirm with the buyer.' },
  });
  check('a reviewer comment is stored', comment.data?.requirement?.reviewerComment?.includes('confirm with the buyer'));
  check('the audit history grows', (comment.data?.requirement?.reviewHistory || []).length === 4);

  // Attach evidence that really exists on a page, then reject a fabricated quote.
  const evidenceRow = requirements.find(
    (row) => row.sourceDocumentId && row.status === 'not_verifiable' && row.id !== reviewTarget.id
  ) || reviewTarget;
  const pageResponse = await call(`/documents/${evidenceRow.sourceDocumentId}/pages/${evidenceRow.sourcePage}`);
  const pageText = pageResponse.data?.page?.text || '';
  const quote = (pageText.match(/[A-Z][^.\n]{40,160}\./) || [])[0] || evidenceRow.sourceText;
  const attach = await call(`/compliance-requirements/${evidenceRow.id}/review`, {
    method: 'PATCH',
    body: {
      action: 'attach_evidence',
      evidence: {
        documentId: evidenceRow.sourceDocumentId,
        page: evidenceRow.sourcePage,
        text: quote,
        label: 'Bid evidence',
      },
    },
  });
  check('evidence can be attached and is verified', attach.status === 200, String(attach.status));
  check('the attachment is stored', (attach.data?.requirement?.attachments || []).length === 1);
  check('the reviewer status reflects the attachment', attach.data?.requirement?.reviewerStatus === 'evidence_added');

  const fakeQuote = await call(`/compliance-requirements/${evidenceRow.id}/review`, {
    method: 'PATCH',
    body: {
      action: 'attach_evidence',
      evidence: {
        documentId: evidenceRow.sourceDocumentId,
        page: evidenceRow.sourcePage,
        text: 'This sentence was never printed anywhere in the tender document at all.',
      },
    },
  });
  check('a quote that is not on the cited page is rejected', fakeQuote.status === 400, String(fakeQuote.status));

  const foreignReview = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    auth: USER2,
    body: { action: 'approve', note: 'Not my tender' },
  });
  check('another user cannot review the finding', foreignReview.status === 403);
  const adminReview = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    auth: ADMIN,
    body: { action: 'comment', note: 'Admin audit note.' },
  });
  check('an admin can review another user\'s finding', adminReview.status === 200);
  const invalidAction = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'invent_status' },
  });
  check('an unknown review action is rejected', invalidAction.status === 400);
  const badRequirement = await call('/compliance-requirements/not-an-id/review', {
    method: 'PATCH',
    body: { action: 'approve' },
  });
  check('an invalid requirement id is rejected', badRequirement.status === 400);

  const audit = await ActivityLog.findOne({ action: 'compliance.approve' }).lean();
  check('review actions are written to the audit log', Boolean(audit));

  const reassessmentRequest = await call(`/compliance-requirements/${reviewTarget.id}/review`, {
    method: 'PATCH',
    body: { action: 'request_reassessment', note: 'Please re-run after new evidence.' },
  });
  check('a reassessment can be requested', reassessmentRequest.data?.requirement?.reassessmentRequested === true);

  console.log('\n== Phase 7: reports ==');
  const reportJson = await call(`/compliance-assessments/${secondId}/report`);
  check('the JSON report includes the summary', reportJson.data?.report?.summary?.overall?.score >= 0);
  check('the JSON report includes sections', (reportJson.data?.report?.sections || []).length >= 5);
  check('the JSON report cites sources', (reportJson.data?.report?.sources || []).length >= 1);
  check('the JSON report lists every requirement', reportJson.data?.report?.requirements?.length === requirements.length);
  check('the report includes the eligibility state', Boolean(reportJson.data?.report?.summary?.eligibility?.status));

  const pdf = await binary(`/compliance-assessments/${secondId}/report?format=pdf`);
  check('the PDF report is produced', pdf.status === 200 && pdf.buffer.subarray(0, 4).toString() === '%PDF');
  check('the PDF has content', pdf.buffer.length > 5000, String(pdf.buffer.length));
  check('the PDF is served as a download', /attachment/.test(pdf.headers.get('content-disposition') || ''));

  const csv = await call(`/compliance-assessments/${secondId}/report?format=csv`);
  check('the CSV matrix is produced', csv.status === 200);
  check('the CSV includes the twelve matrix columns', /Requirement ID/.test(csv.raw) && /Reviewer Status/.test(csv.raw));
  check('the CSV includes every requirement row', csv.raw.split('\r\n').filter(Boolean).length >= requirements.length + 1);
  check('the CSV quotes the original clause', csv.raw.includes(requirements[0].sourceText.slice(0, 20)));

  console.log('\n== Phase 7: versioning ==');
  const history = await call(`/tenders/${TENDER_ID}/compliance-assessment/history`);
  check('history lists both versions', (history.data?.items || []).length === 2);
  check('history is newest first', history.data?.items?.[0]?.analysisVersion === 2);
  check('history carries scores', typeof history.data?.items?.[0]?.overallCompliance === 'number');

  const versionOne = await call(`/tenders/${TENDER_ID}/compliance-assessment?version=1`);
  check('an earlier version can be read', versionOne.data?.assessment?.analysisVersion === 1);
  check('the earlier version keeps its own score', versionOne.data?.assessment?.overallCompliance === firstAssessment.overallCompliance);
  check('the earlier version keeps its own rows', versionOne.data?.requirements?.length === firstRequirements.length);
  const invalidVersion = await call(`/tenders/${TENDER_ID}/compliance-assessment?version=0`);
  check('an invalid version is rejected', invalidVersion.status === 400);

  const reassess = await call(`/compliance-assessments/${secondId}/reassess`, { method: 'POST' });
  check('a reassessment is accepted', reassess.status === 202, String(reassess.status));
  const thirdDetail = await waitForAssessment(reassess.data?.assessment?.id);
  check('the reassessment completes', thirdDetail?.assessment?.assessmentStatus === 'completed', thirdDetail?.assessment?.errorMessage);
  check('the reassessment creates version three', thirdDetail?.assessment?.analysisVersion === 3);

  console.log('\n== Phase 7: retries and duplicate protection ==');
  await ComplianceAssessment.updateOne(
    { _id: reassess.data.assessment.id },
    { $set: { assessmentStatus: 'failed', errorMessage: 'Forced failure for the retry test', completedAt: new Date() } }
  );
  const retry = await call(`/compliance-assessments/${reassess.data.assessment.id}/retry`, { method: 'POST' });
  check('a failed assessment can be retried', retry.status === 202, String(retry.status));
  const retried = await waitForAssessment(reassess.data.assessment.id);
  check('the retried assessment completes', retried?.assessment?.assessmentStatus === 'completed', retried?.assessment?.errorMessage);
  check('the retry count increased', retried?.assessment?.attempts >= 2);
  const retryCompleted = await call(`/compliance-assessments/${reassess.data.assessment.id}/retry`, { method: 'POST' });
  check('a completed assessment cannot be retried', retryCompleted.status === 409);

  const duplicateCount = await ComplianceRequirement.aggregate([
    { $match: { assessmentId: new mongoose.Types.ObjectId(reassess.data.assessment.id) } },
    { $group: { _id: '$dedupeKey', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  check('no duplicate requirement rows exist', duplicateCount.length === 0);
  const documentCount = await ComplianceRequirement.countDocuments({ tenderId: TENDER_ID });
  check('requirements are persisted for every retained version', documentCount >= requirements.length);

  console.log('\n== Phase 7: admin statistics and scoring configuration ==');
  const adminCompliance = await call('/admin/compliance', { auth: ADMIN });
  check('admin compliance statistics are available', adminCompliance.status === 200);
  check(
    'admin totals come from the database',
    adminCompliance.data?.assessments?.total === (await ComplianceAssessment.countDocuments())
  );
  check(
    'admin counted the assessed tenders',
    adminCompliance.data?.assessments?.assessedTenders === 1,
    adminCompliance.data?.assessments?.assessedTenders
  );
  check('admin reports requirement totals', adminCompliance.data?.assessments?.totalRequirements > 0);
  check('admin reports category statistics', (adminCompliance.data?.categoryStats || []).length >= 5);
  check('admin reports recent assessments', (adminCompliance.data?.recent || []).length >= 1);
  check('admin reports the scoring configuration', adminCompliance.data?.config?.weights?.mandatory === 3);

  const userAdmin = await call('/admin/compliance', { auth: USER1 });
  check('a non-admin cannot read admin compliance statistics', userAdmin.status === 403);

  const configGet = await call('/admin/compliance-config', { auth: ADMIN });
  check('the compliance configuration is readable', configGet.data?.weights?.mandatory === 3);
  check('the configuration documents its defaults', configGet.data?.defaults?.mandatory === 3);

  const configBadMissing = await call('/admin/compliance-config', {
    method: 'PATCH',
    auth: ADMIN,
    body: { weights: { mandatory: 3 } },
  });
  check('partial weights are rejected', configBadMissing.status === 400);
  const configBadRange = await call('/admin/compliance-config', {
    method: 'PATCH',
    auth: ADMIN,
    body: { weights: { mandatory: 3, important: 12, optional: 1 } },
  });
  check('weights above the range are rejected', configBadRange.status === 400);
  const configBadMandatory = await call('/admin/compliance-config', {
    method: 'PATCH',
    auth: ADMIN,
    body: { weights: { mandatory: 0, important: 2, optional: 1 } },
  });
  check('a zero mandatory weight is rejected', configBadMandatory.status === 400);
  const configUser = await call('/admin/compliance-config', {
    method: 'PATCH',
    auth: USER1,
    body: { weights: { mandatory: 4, important: 2, optional: 1 } },
  });
  check('a non-admin cannot change compliance weights', configUser.status === 403);

  const configUpdate = await call('/admin/compliance-config', {
    method: 'PATCH',
    auth: ADMIN,
    body: { weights: { mandatory: 4, important: 2, optional: 1 } },
  });
  check('an admin can change compliance weights', configUpdate.data?.config?.weights?.mandatory === 4);
  const weightRun = await call(`/tenders/${TENDER_ID}/compliance-assessment`, { method: 'POST' });
  const weightDetail = await waitForAssessment(weightRun.data?.assessment?.id);
  check('the new assessment snapshots the configured weights', weightDetail?.assessment?.scoring?.importanceWeights?.mandatory === 4);

  await call('/admin/compliance-config', {
    method: 'PATCH',
    auth: ADMIN,
    body: { weights: { mandatory: 3, important: 2, optional: 1 } },
  });
  const stats = await call('/admin/stats', { auth: ADMIN });
  check('the admin overview embeds compliance statistics', Boolean(stats.data?.compliance?.assessments));

  console.log('\n== Phase 7: cascade deletion ==');
  const created = await call('/tenders', {
    method: 'POST',
    body: { title: 'Phase 7 cascade tender', referenceNumber: 'P7-CASCADE', currency: 'USD' },
  });
  const tempTenderId = created.data?.tender?.id;
  check('a temporary tender is created', created.status === 201 || created.status === 200, String(created.status));
  if (tempTenderId) {
    await BidderProfile.create({ tenderId: tempTenderId, owner: created.data.tender.owner.id });
    await ComplianceAssessment.create({
      tenderId: tempTenderId,
      owner: created.data.tender.owner.id,
      analysisVersion: 1,
      assessmentStatus: 'completed',
    });
    const deleted = await call(`/tenders/${tempTenderId}`, { method: 'DELETE' });
    check('the temporary tender is deleted', deleted.status === 200);
    check(
      'compliance assessments are removed with the tender',
      (await ComplianceAssessment.countDocuments({ tenderId: tempTenderId })) === 0
    );
    check(
      'compliance requirements are removed with the tender',
      (await ComplianceRequirement.countDocuments({ tenderId: tempTenderId })) === 0
    );
    check(
      'the bidder profile is removed with the tender',
      (await BidderProfile.countDocuments({ tenderId: tempTenderId })) === 0
    );
  }

  console.log('\n== Phase 7: rate limiting ==');
  let rateLimited = 0;
  let limitedAt = 0;
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    const response = await call(`/tenders/${TENDER_ID}/compliance-assessment`, {
      method: 'POST',
      auth: RATE_USER,
    });
    if (response.status === 429) {
      rateLimited += 1;
      if (!limitedAt) limitedAt = attempt;
    }
    if (response.status === 202) {
      await waitForAssessment(response.data?.assessment?.id, { auth: USER1, timeoutMs: 60_000 });
    }
  }
  check('the per-user rate limit triggers', rateLimited >= 1, String(rateLimited));
  check('the limit allows the configured budget first', limitedAt >= 10, String(limitedAt));
  const rateUser = await User.findOne({ email: 'rate7@tendercopilot.test' }).lean();
  if (rateUser) {
    await ComplianceAssessment.deleteMany({ owner: rateUser._id });
    await ComplianceRequirement.deleteMany({ owner: rateUser._id });
    await User.deleteOne({ _id: rateUser._id });
  }

  await finish();
}

async function finish() {
  const config = await ComplianceConfig.findOne({ key: 'global' });
  if (config && config.weights) {
    config.weights.mandatory = 3;
    config.weights.important = 2;
    config.weights.optional = 1;
    await config.save();
  }
  await mongoose.disconnect();
  console.log(`\n${passed} checks passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const failure of failures) console.log(` - ${failure}`);
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => undefined);
  process.exitCode = 1;
});
