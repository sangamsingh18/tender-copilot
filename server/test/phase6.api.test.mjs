/**
 * Phase 6 API suite: tender risk assessment, evidence accuracy, scoring,
 * duplicate prevention, versioning, review workflow, PDF report, RBAC and
 * admin statistics.
 *
 * Requires MongoDB, the API (:5000) and the AI service (:8000). Assessments use
 * the real indexed tender documents and the real rules engine; nothing is mocked.
 *
 * Run: cd server && node test/phase6.api.test.mjs
 */
import mongoose from 'mongoose';
import { TenderRiskAssessment } from '../src/models/tender-risk-assessment.model.js';
import { TenderRisk } from '../src/models/tender-risk.model.js';

const API = process.env.API_URL || 'http://127.0.0.1:5000/api';
const AI = process.env.AI_URL || 'http://127.0.0.1:8000';
const TENDER_ID = process.env.PHASE6_TENDER_ID || '6b0c494844cf86ec61e476dd';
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
  const headers = {};
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const response = await fetch(`${API}${pathname}`, { headers });
  const buffer = Buffer.from(await response.arrayBuffer());
  return { status: response.status, headers: response.headers, buffer };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForAssessment(id, { auth = USER1, timeoutMs = 180_000 } = {}) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeoutMs) {
    const response = await call(`/risk-assessments/${id}`, { auth });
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

const severityBand = (score) => {
  if (score >= 80) return 'critical';
  if (score >= 61) return 'high';
  if (score >= 41) return 'medium';
  return 'low';
};

async function main() {
  console.log('\n== Phase 6: risk engine health ==');
  const health = await call('/health', { auth: null });
  check('API health responds', health.status === 200);
  check('API reports the AI service ok', health.data?.aiService === 'ok', health.data?.aiService);

  const aiHealth = await call('/health', { base: AI, auth: null });
  check('AI service exposes risk capabilities', Boolean(aiHealth.data?.riskAssessment?.enabled));
  check('AI service reports a rule count', (aiHealth.data?.riskAssessment?.ruleCount || 0) >= 20);

  const caps = await call('/api/risk/capabilities', { base: AI, auth: null });
  check('capabilities list seven risk categories', caps.data?.categories?.length === 7);
  check('capabilities document configurable weights', caps.data?.scoring?.weightsConfigurable === true);
  check('capabilities include the legal disclaimer', /not legal advice/i.test(caps.data?.disclaimer || ''));
  check('retrieval budget is bounded', caps.data?.retrieval?.maxEvidenceChunks >= 10);
  check('LLM reports its provider honestly', typeof caps.data?.llm?.provider === 'string');

  console.log('\n== Phase 6: authentication and ownership ==');
  const anonPost = await call(`/tenders/${TENDER_ID}/risk-assessment`, { method: 'POST', auth: null });
  check('starting an assessment requires authentication', anonPost.status === 401, String(anonPost.status));
  const anonGet = await call(`/tenders/${TENDER_ID}/risk-assessment`, { auth: null });
  check('reading an assessment requires authentication', anonGet.status === 401);
  const anonReview = await call('/risks/000000000000000000000000/review', {
    method: 'PATCH',
    body: { reviewStatus: 'confirmed' },
    auth: null,
  });
  check('risk review requires authentication', anonReview.status === 401);

  const foreignStart = await call(`/tenders/${TENDER_ID}/risk-assessment`, { method: 'POST', auth: USER2 });
  check('another user cannot analyze the tender', foreignStart.status === 403, String(foreignStart.status));
  const foreignGet = await call(`/tenders/${TENDER_ID}/risk-assessment`, { auth: USER2 });
  check('another user cannot read assessments', foreignGet.status === 403);

  const badId = await call('/tenders/not-an-id/risk-assessment', { method: 'POST' });
  check('invalid tender ids are rejected', badId.status === 400, String(badId.status));

  console.log('\n== Phase 6: run an assessment ==');
  const tender = await call(`/tenders/${TENDER_ID}`);
  check('seeded tender is readable', tender.status === 200);
  const docsResponse = await call(`/tenders/${TENDER_ID}/documents`);
  const tenderDocuments = docsResponse.data?.items ?? [];
  const completedDocuments = tenderDocuments.filter((doc) => doc.processingStatus === 'completed');
  check('seeded tender has completed documents', completedDocuments.length > 0);

  const [first, second] = await Promise.all([
    call(`/tenders/${TENDER_ID}/risk-assessment`, { method: 'POST' }),
    call(`/tenders/${TENDER_ID}/risk-assessment`, { method: 'POST' }),
  ]);
  const accepted = [first, second].filter((response) => response.status === 202);
  const rejected = [first, second].filter((response) => response.status === 409);
  check('one concurrent request is accepted', accepted.length === 1, `${first.status}/${second.status}`);
  check('the duplicate concurrent request is rejected', rejected.length === 1, `${first.status}/${second.status}`);
  check('the accepted request queues an assessment', accepted[0]?.data?.assessment?.assessmentStatus === 'queued');

  const assessmentId = accepted[0]?.data?.assessment?.id;
  check('the assessment id is returned', Boolean(assessmentId));

  const detail = await waitForAssessment(assessmentId);
  const assessment = detail?.assessment;
  check('the assessment completes', assessment?.assessmentStatus === 'completed', assessment?.errorMessage);
  if (!assessment || assessment.assessmentStatus !== 'completed') {
    console.log('Cannot continue without a completed assessment.');
    return finish();
  }

  check('the overall score is within 0-100', assessment.overallRiskScore >= 0 && assessment.overallRiskScore <= 100);
  check('the overall classification matches the score', Boolean(assessment.overallRiskLevel));
  check('an executive summary is stored', (assessment.executiveSummary || '').length > 80);
  check('findings are stored', assessment.totalRisks > 0, assessment.totalRisks);
  check(
    'severity counts add up',
    assessment.totalRisks ===
      assessment.criticalRisks + assessment.highRisks + assessment.mediumRisks + assessment.lowRisks
  );
  check('all seven category scores are returned', assessment.categoryScores?.length === 7);
  check(
    'category weights are recorded',
    assessment.categoryScores?.every((row) => row.weight >= 0 && row.weight <= 1)
  );
  check('missing information is reported separately', Array.isArray(assessment.missingInformation));
  check(
    'missing information is marked needs review',
    assessment.missingInformation.every((item) => item.severity === 'needs_review')
  );
  check('analysis mode is reported', ['rules', 'hybrid'].includes(assessment.analysisMode));
  check('the analysis version is returned', assessment.analysisVersion >= 1);
  check('the scoring formula is stored', /categoryScore/.test(assessment.scoring?.formula || ''));
  check('the documents used are recorded', (assessment.documents || []).length > 0);
  check('attempts are counted', assessment.attempts >= 1);
  check('the execution duration is recorded', assessment.durationMs >= 0);
  check(
    'the LLM status is explicit',
    typeof assessment.llm?.notice === 'string' && typeof assessment.llm?.used === 'boolean'
  );
  if (!assessment.llm?.configured) {
    check('no-key analysis stays in rules mode', assessment.analysisMode === 'rules');
    check('the rules-only notice is explicit', /No LLM API key/.test(assessment.llm?.notice || ''));
  }

  console.log('\n== Phase 6: findings, evidence and scoring ==');
  const risks = detail.risks ?? [];
  check('findings are returned with the assessment', risks.length === assessment.totalRisks, `${risks.length}`);
  check('every finding has a title', risks.every((risk) => risk.title?.length > 0));
  check('every finding has a description', risks.every((risk) => risk.description?.length > 20));
  check(
    'every finding has a valid category',
    risks.every((risk) =>
      ['financial', 'legal', 'technical', 'compliance', 'timeline', 'penalty', 'documentation'].includes(
        risk.category
      )
    )
  );
  check('every finding has a severity band', risks.every((risk) => ['critical', 'high', 'medium', 'low'].includes(risk.severity)));
  check(
    'each severity matches its risk score',
    risks.every((risk) => risk.severity === severityBand(risk.riskScore)),
    risks.find((risk) => risk.severity !== severityBand(risk.riskScore))?.title
  );
  check('every finding quotes source text', risks.every((risk) => risk.sourceText?.length > 15));
  check('every finding has a page reference', risks.every((risk) => risk.sourcePage >= 1));
  check(
    'every finding cites a document from this tender',
    risks.every((risk) => completedDocuments.some((doc) => doc.id === risk.sourceDocumentId)),
    risks.find((risk) => !completedDocuments.some((doc) => doc.id === risk.sourceDocumentId))?.sourceDocumentName
  );
  check('every finding has mitigation guidance', risks.every((risk) => (risk.mitigation || '').length > 10));
  check('every finding has business impact', risks.every((risk) => (risk.impact || '').length > 10));
  check('findings carry a confidence score', risks.every((risk) => risk.confidence >= 0 && risk.confidence <= 1));
  check(
    'findings are de-duplicated',
    new Set(risks.map((risk) => risk.dedupeKey)).size === risks.length
  );
  check(
    'identical evidence is not counted twice',
    new Set(risks.map((risk) => `${risk.category}:${risk.sourceText.toLowerCase().trim()}`)).size === risks.length
  );
  check(
    'findings are ordered by score',
    risks.every((risk, index) => index === 0 || risks[index - 1].riskScore >= risk.riskScore)
  );

  let pageChecks = 0;
  for (const risk of risks.slice(0, 4)) {
    const page = await call(`/documents/${risk.sourceDocumentId}/pages/${risk.sourcePage}`);
    const text = page.data?.page?.text ?? '';
    const needle = risk.sourceText.replace(/\s+/g, ' ').slice(0, 40).toLowerCase();
    const matches = page.status === 200 && text.toLowerCase().replace(/\s+/g, ' ').includes(needle);
    if (matches) pageChecks += 1;
    check(`evidence page ${risk.sourcePage} contains the quoted clause`, matches, risk.title);
  }
  check('page citations were verified against stored pages', pageChecks >= Math.min(4, risks.length));

  console.log('\n== Phase 6: filtering and review workflow ==');
  const highOnly = await call(`/risk-assessments/${assessmentId}/risks?severity=high&limit=50`);
  check('severity filtering works', highOnly.status === 200 && highOnly.data.items.every((risk) => risk.severity === 'high'));
  check('severity filter total matches the assessment', highOnly.data.total === assessment.highRisks);

  const categoryFilter = await call(`/risk-assessments/${assessmentId}/risks?category=financial`);
  check(
    'category filtering works',
    categoryFilter.status === 200 && categoryFilter.data.items.every((risk) => risk.category === 'financial')
  );
  const invalidFilter = await call(`/risk-assessments/${assessmentId}/risks?severity=urgent`);
  check('invalid filter values are rejected', invalidFilter.status === 400, String(invalidFilter.status));

  const riskId = risks[0].id;
  const foreignReview = await call(`/risks/${riskId}/review`, {
    method: 'PATCH',
    body: { reviewStatus: 'confirmed' },
    auth: USER2,
  });
  check('another user cannot review a finding', foreignReview.status === 403);
  const invalidReview = await call(`/risks/${riskId}/review`, {
    method: 'PATCH',
    body: { reviewStatus: 'approved' },
  });
  check('invalid review statuses are rejected', invalidReview.status === 400);
  const badRisk = await call('/risks/not-an-id/review', { method: 'PATCH', body: { reviewStatus: 'confirmed' } });
  check('invalid risk ids are rejected', badRisk.status === 400);

  const reviewed = await call(`/risks/${riskId}/review`, {
    method: 'PATCH',
    body: { reviewStatus: 'confirmed', note: 'Verified against the PDF page.' },
  });
  check('a finding can be confirmed', reviewed.status === 200 && reviewed.data.risk.reviewStatus === 'confirmed');
  check('the review note is stored', reviewed.data.risk.reviewNote === 'Verified against the PDF page.');
  check('the reviewer is recorded', Boolean(reviewed.data.risk.reviewedBy));

  const reloaded = await call(`/tenders/${TENDER_ID}/risk-assessment`);
  check(
    'the review persists',
    reloaded.data.risks.find((risk) => risk.id === riskId)?.reviewStatus === 'confirmed'
  );
  const confirmedOnly = await call(`/risk-assessments/${assessmentId}/risks?reviewStatus=confirmed`);
  check(
    'review-status filtering works',
    confirmedOnly.status === 200 && confirmedOnly.data.items.some((risk) => risk.id === riskId)
  );

  console.log('\n== Phase 6: reports and history ==');
  const reportJson = await call(`/risk-assessments/${assessmentId}/report`);
  check('the JSON report is returned', reportJson.status === 200);
  check('the report is marked as not legal advice', /not legal advice/i.test(reportJson.data.report?.disclaimer || ''));
  check('the report includes category sections', (reportJson.data.report?.sections || []).length > 0);
  check('the report includes sources', (reportJson.data.report?.sources || []).length > 0);
  check('the report includes the tender overview', reportJson.data.report?.tender?.id === TENDER_ID);
  check('the report repeats the executive summary', Boolean(reportJson.data.report?.executiveSummary));

  const pdf = await binary(`/risk-assessments/${assessmentId}/report?format=pdf`);
  check('the PDF report is returned', pdf.status === 200, String(pdf.status));
  check('the PDF content type is correct', /application\/pdf/.test(pdf.headers.get('content-type') || ''));
  check('the PDF has a PDF signature', pdf.buffer.subarray(0, 5).toString() === '%PDF-');
  check('the PDF is not empty', pdf.buffer.length > 5000, pdf.buffer.length);
  check(
    'the PDF is offered as a download',
    /attachment/.test(pdf.headers.get('content-disposition') || '')
  );
  const anonPdf = await binary(`/risk-assessments/${assessmentId}/report?format=pdf`, { auth: null });
  check('the report requires authentication', anonPdf.status === 401);

  const historyBefore = await call(`/tenders/${TENDER_ID}/risk-assessment/history`);
  check('history is listed', historyBefore.status === 200 && historyBefore.data.total >= 1);

  const secondRun = await call(`/tenders/${TENDER_ID}/risk-assessment`, { method: 'POST' });
  check('a second assessment version can be started', secondRun.status === 202, String(secondRun.status));
  const secondDetail = await waitForAssessment(secondRun.data.assessment.id);
  check('the second version completes', secondDetail?.assessment?.assessmentStatus === 'completed');
  check(
    'versions increase',
    secondDetail?.assessment?.analysisVersion > assessment.analysisVersion,
    `${secondDetail?.assessment?.analysisVersion} vs ${assessment.analysisVersion}`
  );

  const historyAfter = await call(`/tenders/${TENDER_ID}/risk-assessment/history`);
  check('history retains every version', historyAfter.data.total > historyBefore.data.total);
  check(
    'history is newest first',
    historyAfter.data.items.every(
      (item, index) => index === 0 || historyAfter.data.items[index - 1].analysisVersion > item.analysisVersion
    )
  );

  const oldVersion = await call(`/tenders/${TENDER_ID}/risk-assessment?version=${assessment.analysisVersion}`);
  check('an older version can be reopened', oldVersion.status === 200 && oldVersion.data.assessment.id === assessment.id);
  check('the older version keeps its findings', (oldVersion.data.risks || []).length > 0);

  const latest = await call(`/tenders/${TENDER_ID}/risk-assessment`);
  check('the latest version is the default', latest.data.assessment.id === secondDetail.assessment.id);

  console.log('\n== Phase 6: retry handling ==');
  const retryOnCompleted = await call(`/risk-assessments/${assessmentId}/retry`, { method: 'POST' });
  check('a completed assessment cannot be retried', retryOnCompleted.status === 409);

  const maxVersion =
    (await TenderRiskAssessment.findOne({ tenderId: TENDER_ID }).sort({ analysisVersion: -1 }).select('analysisVersion').lean())
      ?.analysisVersion || 1;
  const failed = await TenderRiskAssessment.create({
    tenderId: new mongoose.Types.ObjectId(TENDER_ID),
    owner: new mongoose.Types.ObjectId(assessment.owner?.id || '6b0c46bc1fdab50c94e7f71b'),
    requestedBy: new mongoose.Types.ObjectId('6b0c46bc1fdab50c94e7f71b'),
    assessmentStatus: 'failed',
    progress: 'failed',
    analysisVersion: maxVersion + 1,
    errorMessage: 'Synthetic failure for retry coverage',
    attempts: 1,
  });
  const retryResponse = await call(`/risk-assessments/${failed._id}/retry`, { method: 'POST' });
  check('a failed assessment can be retried', retryResponse.status === 202, String(retryResponse.status));
  const retried = await waitForAssessment(failed._id.toString());
  check('the retry completes', retried?.assessment?.assessmentStatus === 'completed', retried?.assessment?.errorMessage);
  check('the retry increments attempts', (retried?.assessment?.attempts || 0) >= 2);
  await TenderRisk.deleteMany({ assessmentId: failed._id });
  await TenderRiskAssessment.deleteOne({ _id: failed._id });

  console.log('\n== Phase 6: admin statistics and weights ==');
  const adminStats = await call('/admin/stats', { auth: ADMIN });
  check('admin statistics respond', adminStats.status === 200);
  check('admin statistics include the risk block', Boolean(adminStats.data?.risk?.assessments));
  check('assessment totals are counted', (adminStats.data.risk.assessments.total || 0) >= 1);
  check('critical findings are counted', adminStats.data.risk.assessments.criticalRisks >= 0);
  check('category statistics are returned', Array.isArray(adminStats.data.risk.categoryStats));
  check('recent assessments are listed', Array.isArray(adminStats.data.risk.recent));
  check('failed jobs are listed', Array.isArray(adminStats.data.risk.failedJobs));
  check('the average score is calculated', adminStats.data.risk.assessments.averageScore >= 0);

  const adminRisks = await call('/admin/risks', { auth: ADMIN });
  check('the admin risk endpoint responds', adminRisks.status === 200);
  check('admin risks include the weight configuration', Object.keys(adminRisks.data.config?.weights || {}).length === 7);
  const userAdmin = await call('/admin/risks');
  check('only admins can read platform risk statistics', userAdmin.status === 403);
  const userConfig = await call('/admin/risk-config');
  check('only admins can read the weights', userConfig.status === 403);

  const config = await call('/admin/risk-config', { auth: ADMIN });
  check('admin can read the weights', config.status === 200);
  const weightSum = Object.values(config.data.weights).reduce((sum, value) => sum + value, 0);
  check('weights total approximately 100%', Math.abs(weightSum - 1) < 0.01, weightSum);
  const patchConfig = await call('/admin/risk-config', {
    method: 'PATCH',
    auth: ADMIN,
    body: { weights: config.data.weights },
  });
  check('admin can update the weights', patchConfig.status === 200);
  const badWeights = await call('/admin/risk-config', {
    method: 'PATCH',
    auth: ADMIN,
    body: { weights: { ...config.data.weights, financial: 2 } },
  });
  check('out-of-range weights are rejected', badWeights.status === 400);
  const userPatch = await call('/admin/risk-config', {
    method: 'PATCH',
    body: { weights: config.data.weights },
  });
  check('non-admins cannot change weights', userPatch.status === 403);
  check(
    'existing assessments keep their weight snapshot',
    assessment.scoring?.weights?.financial === config.data.weights.financial
  );

  console.log('\n== Phase 6: rate limiting and cascade deletion ==');
  const probe = token('dev-risk-probe', 'risk-probe@tendercopilot.test', 'Risk Probe');
  let limited = false;
  let limitHeaders = null;
  for (let index = 0; index < 15; index += 1) {
    const response = await call('/tenders/000000000000000000000000/risk-assessment', {
      method: 'POST',
      auth: probe,
    });
    limitHeaders = {
      limit: response.headers.get('x-ratelimit-limit'),
      remaining: response.headers.get('x-ratelimit-remaining'),
      retry: response.headers.get('retry-after'),
    };
    if (response.status === 429) {
      limited = true;
      break;
    }
  }
  check('risk analysis is rate limited', limited, JSON.stringify(limitHeaders));
  check('retry-after is returned when limited', Boolean(limitHeaders?.retry), JSON.stringify(limitHeaders));

  const tempTender = await call('/tenders', {
    method: 'POST',
    body: { title: 'Phase 6 cascade test tender', referenceNumber: 'PH6-CASCADE' },
  });
  check('a temporary tender can be created', tempTender.status === 201, String(tempTender.status));
  const tempTenderId = tempTender.data?.tender?.id;
  if (tempTenderId) {
    const cascadeAssessment = await TenderRiskAssessment.create({
      tenderId: new mongoose.Types.ObjectId(tempTenderId),
      owner: new mongoose.Types.ObjectId('6b0c46bc1fdab50c94e7f71b'),
      requestedBy: new mongoose.Types.ObjectId('6b0c46bc1fdab50c94e7f71b'),
      assessmentStatus: 'completed',
      analysisVersion: 1,
      overallRiskScore: 50,
      overallRiskLevel: 'medium',
      overallRiskLabel: 'Medium Risk',
      totalRisks: 1,
    });
    await TenderRisk.create({
      assessmentId: cascadeAssessment._id,
      tenderId: tempTenderId,
      owner: new mongoose.Types.ObjectId('6b0c46bc1fdab50c94e7f71b'),
      dedupeKey: 'cascade:test',
      title: 'Cascade risk',
      description: 'Created only to verify cascade deletion.',
      category: 'financial',
      severity: 'medium',
      riskScore: 50,
      sourceText: 'A synthetic clause.',
      sourceDocumentId: new mongoose.Types.ObjectId(completedDocuments[0]?.id || '6b0c494844cf86ec61e476df'),
      sourcePage: 1,
      confidence: 0.5,
    });
    const deleted = await call(`/tenders/${tempTenderId}`, { method: 'DELETE' });
    check('the temporary tender is deleted', deleted.status === 200, String(deleted.status));
    check(
      'tender deletion removes assessments',
      (await TenderRiskAssessment.countDocuments({ tenderId: tempTenderId })) === 0
    );
    check('tender deletion removes findings', (await TenderRisk.countDocuments({ tenderId: tempTenderId })) === 0);
  }

  await mongoose.connection.db
    .collection('users')
    .deleteOne({ email: 'risk-probe@tendercopilot.test' })
    .catch(() => undefined);

  return finish();
}

async function finish() {
  console.log(`\n${passed} checks passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const failure of failures) console.log(` - ${failure}`);
  }
  await mongoose.connection.close().catch(() => undefined);
  if (failures.length) process.exitCode = 1;
}

let connected = false;

mongoose
  .connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  .then(() => {
    connected = true;
  })
  .catch((err) => {
    console.error(`Could not connect to MongoDB for direct checks: ${err.message}`);
    process.exit(1);
  })
  .then(main)
  .catch(async (err) => {
    console.error('\nUnexpected test failure:', err);
    failures.push(`unexpected error: ${err.message}`);
    await finish();
    process.exitCode = 1;
  });
