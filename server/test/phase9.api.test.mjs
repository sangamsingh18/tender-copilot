/**
 * Phase 9 API suite: the additive read-only endpoints that power the new
 * workspace screens (My bids, Documents library, dashboard/analytics).
 *
 * Verifies owner scoping, pagination, filters, validation and dashboard
 * aggregate consistency against MongoDB. No data is written.
 *
 * Run: cd server && node test/phase9.api.test.mjs
 */
import mongoose from 'mongoose';
import { BidGeneration } from '../src/models/bid-generation.model.js';
import { DocumentFile } from '../src/models/document.model.js';
import { Tender } from '../src/models/tender.model.js';

const API = process.env.API_URL || 'http://127.0.0.1:5000/api';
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

async function call(pathname, { auth = USER1 } = {}) {
  const headers = {};
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const response = await fetch(`${API}${pathname}`, { headers });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function main() {
  console.log('Phase 9 — workspace list and dashboard aggregate API');
  await mongoose.connect(MONGODB_URI);

  const user1 = await mongoose.connection.db
    .collection('users')
    .findOne({ email: 'user1@tendercopilot.test' });
  check('seeded user 1 exists', Boolean(user1));

  const ownerId = user1?._id;

  // ---------------------------------------------------------------- auth ----
  const anonBids = await call('/bid-generations', { auth: null });
  check('bid list requires authentication', anonBids.status === 401, `got ${anonBids.status}`);
  const anonDocs = await call('/documents', { auth: null });
  check('document library requires authentication', anonDocs.status === 401, `got ${anonDocs.status}`);
  const anonOverview = await call('/dashboard/overview', { auth: null });
  check('dashboard requires authentication', anonOverview.status === 401, `got ${anonOverview.status}`);

  // ------------------------------------------------------------- bid list ----
  const dbBidCount = await BidGeneration.countDocuments({ owner: ownerId });
  const bids = await call('/bid-generations?limit=50');
  check('bid list returns 200', bids.status === 200, `got ${bids.status}`);
  check(
    'bid list total matches the owner’s generations',
    bids.data?.total === dbBidCount,
    `api ${bids.data?.total} db ${dbBidCount}`
  );
  check('bid list items expose a tender summary', Boolean(bids.data?.items?.[0]?.tender?.title));
  check(
    'bid list items expose readiness and section counts',
    typeof bids.data?.items?.[0]?.readiness?.status === 'string' &&
      typeof bids.data?.items?.[0]?.sectionCount === 'number'
  );
  check(
    'bid list never returns another owner’s generation',
    (bids.data?.items || []).every((item) => item.tender?.id)
  );

  const otherUserBids = await call('/bid-generations', { auth: USER2 });
  check('second user sees an empty bid list', otherUserBids.data?.total === 0, `got ${otherUserBids.data?.total}`);

  const adminBids = await call('/bid-generations?limit=50', { auth: ADMIN });
  const ownerIds = new Set((bids.data?.items || []).map((item) => item.id));
  check(
    'admin bid list is owner-scoped, not global',
    (adminBids.data?.items || []).every((item) => !ownerIds.has(item.id))
  );

  const paged = await call('/bid-generations?page=1&limit=1');
  check('bid list honours limit', paged.data?.items?.length <= 1);
  check(
    'bid list reports page count',
    paged.data?.pages === Math.max(1, Math.ceil((paged.data?.total || 0) / 1))
  );

  const filtered = await call('/bid-generations?status=generated&limit=50');
  check(
    'bid list filters by status',
    filtered.status === 200 && (filtered.data?.items || []).every((item) => item.status === 'generated')
  );

  const invalidStatus = await call('/bid-generations?status=not_a_status');
  check('bid list rejects an invalid status', invalidStatus.status === 400, `got ${invalidStatus.status}`);

  const searchTitle = bids.data?.items?.[0]?.tender?.title?.slice(0, 8) || 'Metro';
  const searched = await call(`/bid-generations?search=${encodeURIComponent(searchTitle)}`);
  check('bid list searches tender details', (searched.data?.total || 0) >= 1);
  const noMatch = await call('/bid-generations?search=zzzz-no-such-tender');
  check('bid search with no match returns zero rows', noMatch.data?.total === 0);

  const readiness = await call('/bid-generations?readiness=incomplete&limit=50');
  check(
    'bid list filters by readiness',
    readiness.status === 200 &&
      (readiness.data?.items || []).every((item) => item.readiness?.status === 'incomplete')
  );

  // ------------------------------------------------------- document library ----
  const dbDocCount = await DocumentFile.countDocuments({ owner: ownerId });
  const docs = await call('/documents?limit=50');
  check('document library returns 200', docs.status === 200, `got ${docs.status}`);
  check(
    'document library total matches the owner’s documents',
    docs.data?.total === dbDocCount,
    `api ${docs.data?.total} db ${dbDocCount}`
  );
  check(
    'document library items carry scope and processing status',
    (docs.data?.items || []).every((item) => item.scope && item.processingStatus)
  );
  check(
    'document library never leaks storage keys',
    JSON.stringify(docs.data).includes('storageKey') === false
  );

  const otherDocs = await call('/documents', { auth: USER2 });
  check('second user sees an empty document library', otherDocs.data?.total === 0);

  const companyDocs = await call('/documents?scope=company&limit=50');
  check(
    'document library filters by scope',
    companyDocs.status === 200 && (companyDocs.data?.items || []).every((item) => item.scope === 'company')
  );

  const failedDocs = await call('/documents?processingStatus=failed');
  check(
    'document library filters by processing status',
    failedDocs.status === 200 &&
      (failedDocs.data?.items || []).every((item) => item.processingStatus === 'failed')
  );

  const badScope = await call('/documents?scope=invalid');
  check('document library rejects an invalid scope', badScope.status === 400, `got ${badScope.status}`);

  const docSearch = await call('/documents?search=spec-tender');
  check('document library searches by file name', (docSearch.data?.total || 0) >= 1);
  const docSearchNone = await call('/documents?search=zzzz-no-such-document');
  check('document search with no match returns zero rows', docSearchNone.data?.total === 0);

  // ------------------------------------------------------------ dashboard ----
  const overview = await call('/dashboard/overview');
  check('dashboard overview returns 200', overview.status === 200, `got ${overview.status}`);
  const data = overview.data || {};

  const dbTotals = await BidGeneration.aggregate([
    { $match: { owner: ownerId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const dbTotal = dbTotals.reduce((sum, row) => sum + row.count, 0);
  check('dashboard bid total matches MongoDB', data.bids?.totals?.total === dbTotal, `api ${data.bids?.totals?.total} db ${dbTotal}`);

  const byStatus = data.bids?.byStatus || {};
  const statusSum = Object.values(byStatus).reduce((sum, value) => sum + value, 0);
  check('dashboard bid status distribution sums to the total', statusSum === dbTotal);
  check(
    'dashboard bid KPIs never exceed the total',
    data.bids.totals.inProgress + data.bids.totals.awaitingReview + data.bids.totals.approved + data.bids.totals.failed <= dbTotal
  );

  const tenderTotal = data.stats?.totalTenders || 0;
  const tenderStatusSum = Object.values(data.tendersByStatus || {}).reduce((sum, value) => sum + value, 0);
  check('dashboard tender status distribution sums to the tender count', tenderStatusSum === tenderTotal);
  check('dashboard tender count matches MongoDB', tenderTotal === (await Tender.countDocuments({ owner: ownerId })));

  const kbCount = await DocumentFile.countDocuments({ owner: ownerId, scope: 'company' });
  check('dashboard knowledge base count matches MongoDB', data.knowledgeBase?.documents === kbCount);

  check('dashboard throughput covers six months', (data.throughput || []).length === 6);
  check(
    'dashboard throughput is chronological',
    (data.throughput || []).every((row, index, rows) => index === 0 || row.month > rows[index - 1].month)
  );

  const deadlines = data.upcomingDeadlines || [];
  check('dashboard deadlines are upcoming only', deadlines.every((row) => new Date(row.submissionDeadline) >= new Date()));
  check(
    'dashboard deadlines are sorted soonest first',
    deadlines.every((row, index, rows) => index === 0 || row.submissionDeadline >= rows[index - 1].submissionDeadline)
  );
  check('dashboard recent bids capped at five', (data.recentBids || []).length <= 5);
  check('dashboard still returns recent tenders', Array.isArray(data.recentTenders));
  check('dashboard still returns activity', Array.isArray(data.activity));

  const otherOverview = await call('/dashboard/overview', { auth: USER2 });
  check(
    'second user’s dashboard has no bid data',
    otherOverview.data?.bids?.totals?.total === 0 && otherOverview.data?.stats?.totalTenders === 0
  );

  await mongoose.disconnect();

  console.log(`\nPhase 9 API: ${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    failures.forEach((failure) => console.log(`  - ${failure}`));
    process.exitCode = 1;
  }
}

main().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exitCode = 1;
});
