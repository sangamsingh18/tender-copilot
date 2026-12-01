/**
 * Phase 5 API suite: indexing, retrieval, RAG chat, streaming, permissions,
 * admin statistics and vector cleanup.
 *
 * Requires MongoDB, the API (:5000) and the AI service (:8000) with an embedding
 * provider configured (the local MiniLM model needs no key). Real extracted
 * document text is indexed; no retrieval result or citation is mocked.
 *
 * Run: cd server && node test/phase5.api.test.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const API = process.env.API_URL || 'http://127.0.0.1:5000/api';
const AI = process.env.AI_URL || 'http://127.0.0.1:8000';
const TENDER_ID = process.env.PHASE5_TENDER_ID || '6b0c494844cf86ec61e476dd';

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
  const payload = Buffer.from(JSON.stringify({ uid, email, name })).toString('base64url');
  return `dev_${payload}`;
}

const USER1 = token('dev-user-1', 'user1@tendercopilot.test', 'User One');
const USER2 = token('dev-user-2', 'user2@tendercopilot.test', 'User Two');
const ADMIN = token('dev-admin-1', 'admin@tendercopilot.test', 'Admin');

async function call(pathname, { method = 'GET', body, auth = USER1, base = API } = {}) {
  const headers = {};
  if (auth) headers.Authorization = `Bearer ${auth}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await response.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data, headers: response.headers };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makeDocx(filePath, paragraphs) {
  const script = `
from docx import Document
import sys
doc = Document()
for line in sys.argv[2:]:
    doc.add_paragraph(line)
doc.save(sys.argv[1])
`;
  execFileSync('python', ['-c', script, filePath, ...paragraphs], { stdio: 'pipe' });
}

async function main() {
  console.log('\n== Phase 5: RAG engine, vector store and chat ==');

  // ---------------------------------------------------------------- health --
  const health = await call('/health', { auth: null });
  check('health responds', health.status === 200);
  check('API reports AI service ok', health.data?.aiService === 'ok', health.data?.aiService);

  const aiHealth = await call('/health', { base: AI, auth: null });
  check('AI service exposes RAG capabilities', aiHealth.data?.rag?.enabled === true);
  check(
    'embedding provider is configured with a model',
    Boolean(aiHealth.data?.rag?.embedding?.provider && aiHealth.data?.rag?.embedding?.model),
    JSON.stringify(aiHealth.data?.rag?.embedding)
  );
  check(
    'vector store is available',
    aiHealth.data?.rag?.vectorStore?.available === true,
    JSON.stringify(aiHealth.data?.rag?.vectorStore)
  );
  const caps = await call('/api/rag/capabilities', { base: AI, auth: null });
  check('chunking is configurable', caps.data?.chunking?.chunkSize > 0 && caps.data?.chunking?.chunkOverlap >= 0);
  check('chunking is section/page aware', caps.data?.chunking?.strategy === 'section-page-aware');
  check('LLM reports its provider honestly', typeof caps.data?.llm?.provider === 'string');

  // ------------------------------------------------------- authentication --
  const anonList = await call('/chat/conversations', { auth: null });
  check('conversations require authentication', anonList.status === 401);
  const anonSearch = await call('/chat/search', { method: 'POST', body: { query: 'deadline' }, auth: null });
  check('search requires authentication', anonSearch.status === 401);
  const anonIndex = await call('/documents/000000000000000000000000/index', { method: 'POST', auth: null });
  check('indexing requires authentication', anonIndex.status === 401);

  // ------------------------------------------------------------ index docs --
  const tender = await call(`/tenders/${TENDER_ID}`);
  check('seeded tender is readable', tender.status === 200, String(tender.status));
  const docs = await call(`/tenders/${TENDER_ID}/documents`);
  const completed = (docs.data?.items || []).filter((doc) => doc.processingStatus === 'completed');
  check('seeded tender has completed documents', completed.length > 0, `${completed.length}`);

  const indexed = [];
  for (const doc of completed) {
    const result = await call(`/documents/${doc.id}/index`, { method: 'POST' });
    check(
      `index document ${doc.originalName}`,
      result.status === 200 && (result.data?.index?.chunkCount || 0) > 0,
      `${result.status} ${JSON.stringify(result.data?.index || result.data)}`
    );
    if (result.status === 200) indexed.push({ doc, index: result.data.index });
  }
  const primary = indexed[0];
  check('at least one document is indexed', Boolean(primary));
  check(
    'chunks carry the embedding model',
    Boolean(primary?.index?.embeddingModel),
    primary?.index?.embeddingModel
  );
  check('chunk size and overlap are recorded', primary?.index?.chunkSize >= 200);

  const status = await call(`/documents/${primary.doc.id}/index-status`);
  check('index status reports indexed', status.data?.index?.status === 'indexed', status.data?.index?.status);
  check('index status reports chunks', status.data?.index?.chunkCount > 0);

  // Duplicate prevention: indexing again must not create chunks twice.
  const again = await call(`/documents/${primary.doc.id}/index`, { method: 'POST' });
  check(
    're-indexing unchanged content is idempotent',
    again.status === 200 &&
      (again.data?.index?.createdChunks || 0) === 0 &&
      (again.data?.index?.skippedChunks || 0) > 0,
    JSON.stringify(again.data?.index)
  );
  check(
    'chunk count stays stable after re-index',
    again.data?.index?.chunkCount === primary.index.chunkCount,
    `${again.data?.index?.chunkCount} vs ${primary.index.chunkCount}`
  );

  // ------------------------------------------------------------- isolation --
  const foreignStatus = await call(`/documents/${primary.doc.id}/index-status`, { auth: USER2 });
  check('another user cannot read index status', foreignStatus.status === 403, String(foreignStatus.status));
  const foreignIndex = await call(`/documents/${primary.doc.id}/index`, { method: 'POST', auth: USER2 });
  check('another user cannot index a document', foreignIndex.status === 403, String(foreignIndex.status));
  const foreignDoc = await call(`/documents/${primary.doc.id}`, { auth: USER2 });
  check('another user cannot open the document', foreignDoc.status === 403);
  const foreignChat = await call('/chat/conversations', {
    method: 'POST',
    body: { tenderId: TENDER_ID },
    auth: USER2,
  });
  check('another user cannot start a chat on the tender', foreignChat.status === 403, String(foreignChat.status));
  const foreignSearch = await call('/chat/search', {
    method: 'POST',
    body: { query: 'payment terms', tenderId: TENDER_ID },
    auth: USER2,
  });
  check('another user cannot search the tender', foreignSearch.status === 403, String(foreignSearch.status));

  // -------------------------------------------------------------- retrieval --
  const search = await call('/chat/search', {
    method: 'POST',
    body: { query: 'What are the payment terms?', tenderId: TENDER_ID, topK: 5 },
  });
  check('semantic search succeeds', search.status === 200, String(search.status));
  check('semantic search returns chunks', (search.data?.results?.length || 0) > 0);
  check(
    'search results carry page and document metadata',
    (search.data?.results || []).every(
      (row) => row.documentId && row.documentName && row.pageStart >= 1 && row.score >= 0
    )
  );
  check('search results expose scores', (search.data?.results || []).every((row) => typeof row.score === 'number'));
  check('search reports the embedding used', Boolean(search.data?.embedding?.model));

  const docSearch = await call('/chat/search', {
    method: 'POST',
    body: { query: 'requirements', documentId: primary.doc.id, topK: 4 },
  });
  check(
    'document-scoped search only returns that document',
    (docSearch.data?.results || []).every((row) => row.documentId === primary.doc.id) &&
      (docSearch.data?.results?.length || 0) > 0
  );

  // --------------------------------------------------------------- chatting --
  const created = await call('/chat/conversations', {
    method: 'POST',
    body: { tenderId: TENDER_ID },
  });
  check('conversation is created', created.status === 201, String(created.status));
  const conversationId = created.data?.conversation?.id;
  check('conversation has an id', Boolean(conversationId));
  check('conversation scope is tender', created.data?.conversation?.scope === 'tender');

  const list = await call(`/chat/conversations?tenderId=${TENDER_ID}`);
  check('conversation appears in the list', (list.data?.items || []).some((row) => row.id === conversationId));

  const emptyDetail = await call(`/chat/conversations/${conversationId}`);
  check('new conversation has no messages', (emptyDetail.data?.messages || []).length === 0);
  check('conversation detail includes its tender', emptyDetail.data?.tender?.id === TENDER_ID);

  const ask = await call(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { content: 'What are the eligibility requirements?' },
  });
  check('question is answered', ask.status === 201, `${ask.status} ${JSON.stringify(ask.data)?.slice(0, 200)}`);
  const answer = ask.data?.assistantMessage;
  check('assistant message is stored', Boolean(answer?.id));
  check('assistant answer is not empty', (answer?.content || '').length > 20);
  check('answer includes citations', (answer?.citations || []).length > 0);
  check(
    'citations carry document, page and excerpt',
    (answer?.citations || []).every(
      (citation) =>
        citation.documentId && citation.documentName && citation.pageStart >= 1 && citation.excerpt
    )
  );
  check(
    'citations belong to the indexed documents',
    (answer?.citations || []).every((citation) => completed.some((doc) => doc.id === citation.documentId))
  );
  check('answer records the LLM provider', Boolean(answer?.llm?.provider));
  check('answer records retrieval metadata', answer?.retrieval?.chunksRetrieved >= 1);

  const detail = await call(`/chat/conversations/${conversationId}`);
  check('conversation history has both messages', (detail.data?.messages || []).length === 2);
  check('conversation title is updated from the question', /eligibility/i.test(detail.data?.conversation?.title || ''));
  check('conversation counts messages', detail.data?.conversation?.messageCount === 2);

  // Follow-up in the same conversation.
  const followUp = await call(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { content: 'And what is the submission deadline?' },
  });
  check('follow-up question is answered', followUp.status === 201, String(followUp.status));
  check('follow-up produces its own citations', (followUp.data?.assistantMessage?.citations || []).length > 0);
  const detail2 = await call(`/chat/conversations/${conversationId}`);
  check('conversation keeps all messages', (detail2.data?.messages || []).length === 4);

  // Grounding: an unrelated question must not produce fabricated facts.
  const unrelated = await call(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { content: 'What is the warranty period for the lunar rover landing pad?' },
  });
  const unrelatedAnswer = unrelated.data?.assistantMessage;
  check('out-of-scope question is answered', unrelated.status === 201, String(unrelated.status));
  check(
    'insufficient evidence is flagged',
    unrelatedAnswer?.insufficientEvidence === true,
    JSON.stringify(unrelatedAnswer?.citations)
  );
  check(
    'insufficient evidence cites nothing invented',
    (unrelatedAnswer?.citations || []).length === 0 ||
      unrelatedAnswer.content.includes('not contain enough information')
  );

  // --------------------------------------------------------- document scope --
  const docConversation = await call('/chat/conversations', {
    method: 'POST',
    body: { documentId: primary.doc.id },
  });
  check('document conversation is created', docConversation.status === 201, String(docConversation.status));
  check('document conversation scope is document', docConversation.data?.conversation?.scope === 'document');

  const docAsk = await call(`/chat/conversations/${docConversation.data?.conversation?.id}/messages`, {
    method: 'POST',
    body: { content: 'What does this document say about payment?' },
  });
  check('document-scoped question is answered', docAsk.status === 201, String(docAsk.status));
  check(
    'document-scoped citations stay in that document',
    (docAsk.data?.assistantMessage?.citations || []).every(
      (citation) => citation.documentId === primary.doc.id
    )
  );

  // --------------------------------------------------------- admin + access --
  const adminRead = await call(`/chat/conversations/${conversationId}`, { auth: ADMIN });
  check('admin can read another user conversation', adminRead.status === 200, String(adminRead.status));
  const foreignConversation = await call(`/chat/conversations/${conversationId}`, { auth: USER2 });
  check('another user cannot read the conversation', foreignConversation.status === 403);

  const stats = await call('/admin/stats', { auth: ADMIN });
  check('admin stats include AI figures', stats.status === 200 && Boolean(stats.data?.ai));
  check('admin stats report indexed documents', (stats.data?.ai?.indexedDocuments || 0) >= 1);
  check('admin stats report indexed chunks', (stats.data?.ai?.totalChunks || 0) > 0);
  check('admin stats include recent indexing activity', Array.isArray(stats.data?.ai?.recentIndexing));
  check('admin stats include failed indexing jobs', Array.isArray(stats.data?.ai?.failedJobs));
  check('admin stats count AI queries', (stats.data?.ai?.queries?.total || 0) >= 3);
  const aiStats = await call('/admin/ai', { auth: ADMIN });
  check('admin AI endpoint responds', aiStats.status === 200 && Boolean(aiStats.data?.indexing));
  const userStats = await call('/admin/stats');
  check('non-admins cannot read AI statistics', userStats.status === 403);

  // --------------------------------------------------------------- streaming --
  const streamConversation = await call('/chat/conversations', {
    method: 'POST',
    body: { tenderId: TENDER_ID },
  });
  const streamId = streamConversation.data?.conversation?.id;
  const streamResponse = await fetch(`${API}/chat/conversations/${streamId}/messages/stream`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${USER1}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: 'Summarize the scope of work.' }),
  });
  check('stream endpoint responds with SSE', streamResponse.status === 200 &&
    (streamResponse.headers.get('content-type') || '').includes('text/event-stream'));
  const streamText = await streamResponse.text();
  check('stream emits source events', /"type":\s*"sources"/.test(streamText));
  check('stream emits answer deltas', /"type":\s*"delta"/.test(streamText));
  check('stream emits a done event', /"type":\s*"done"/.test(streamText));
  check('stream persists the assistant message', /"type":\s*"persisted"/.test(streamText));
  const streamDetail = await call(`/chat/conversations/${streamId}`);
  check('streamed answer is stored in MongoDB', (streamDetail.data?.messages || []).length === 2);
  check(
    'streamed answer keeps citations',
    (streamDetail.data?.messages?.find((message) => message.role === 'assistant')?.citations || []).length > 0
  );

  // ------------------------------------------------------- auto index on upload --
  const tempTender = await call('/tenders', {
    method: 'POST',
    body: { title: `Phase 5 indexing check ${Date.now()}`, buyer: 'Test Buyer' },
  });
  const tempTenderId = tempTender.data?.tender?.id;
  check('temporary tender created', tempTender.status === 201, String(tempTender.status));

  const docxPath = path.join(os.tmpdir(), `phase5-${Date.now()}.docx`);
  makeDocx(docxPath, [
    'Warranty Terms',
    'The warranty period for signalling cabinets is thirty-six (36) months from final acceptance.',
    'The support hotline operates twenty-four hours a day, seven days a week.',
  ]);
  const form = new FormData();
  form.append(
    'files',
    new Blob([fs.readFileSync(docxPath)], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }),
    'warranty-terms.docx'
  );
  const upload = await call(`/tenders/${tempTenderId}/documents`, { method: 'POST', body: form });
  check('temporary document uploads', upload.status === 201, `${upload.status} ${JSON.stringify(upload.data)}`);
  const tempDocumentId = upload.data?.documents?.[0]?.id;

  let autoIndex = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const probe = await call(`/documents/${tempDocumentId}/index-status`);
    if (probe.data?.index?.status === 'indexed') {
      autoIndex = probe.data.index;
      break;
    }
    await sleep(1500);
  }
  check('extraction automatically triggers indexing', Boolean(autoIndex), JSON.stringify(autoIndex));
  check('auto-indexed document has chunks', (autoIndex?.chunkCount || 0) > 0);

  const warrantyConversation = await call('/chat/conversations', {
    method: 'POST',
    body: { documentId: tempDocumentId },
  });
  const warrantyAsk = await call(
    `/chat/conversations/${warrantyConversation.data?.conversation?.id}/messages`,
    { method: 'POST', body: { content: 'What is the warranty period for signalling cabinets?' } }
  );
  check('newly indexed document answers questions', warrantyAsk.status === 201, String(warrantyAsk.status));
  const warrantyCitations = warrantyAsk.data?.assistantMessage?.citations || [];
  check('warranty citation points at the right document', warrantyCitations[0]?.documentId === tempDocumentId);
  check('warranty citation keeps the page number', warrantyCitations[0]?.pageStart === 1);
  check(
    'warranty answer quotes the document date/value',
    /thirty-six|36/i.test(warrantyAsk.data?.assistantMessage?.content || ''),
    (warrantyAsk.data?.assistantMessage?.content || '').slice(0, 160)
  );

  // ------------------------------------------------------ deletion cleanup --
  const deleteDoc = await call(`/documents/${tempDocumentId}`, { method: 'DELETE' });
  check('temporary document is deleted', deleteDoc.status === 200, String(deleteDoc.status));
  await sleep(800);
  const statusAfterDelete = await call(`/api/rag/status?owner=${tender.data?.tender?.owner?.id || ''}`, {
    base: AI,
    auth: null,
  });
  const stillIndexed = (statusAfterDelete.data?.documents || []).some(
    (row) => row.documentId === tempDocumentId
  );
  check('vectors are removed with the document', !stillIndexed);
  const chatAfterDelete = await call(`/chat/conversations/${warrantyConversation.data?.conversation?.id}`);
  check('document conversations are removed with it', chatAfterDelete.status === 404);
  await call(`/tenders/${tempTenderId}`, { method: 'DELETE' });

  // ------------------------------------------------------------- validation --
  const badId = await call('/chat/conversations/not-an-id');
  check('invalid conversation id is rejected', badId.status === 400);
  const missing = await call('/chat/conversations/000000000000000000000000');
  check('unknown conversation is a 404', missing.status === 404);
  const noScope = await call('/chat/conversations', { method: 'POST', body: {} });
  check('conversation requires a scope', noScope.status === 400);
  const emptyQuestion = await call(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { content: ' ' },
  });
  check('empty question is rejected', emptyQuestion.status === 400);
  const longQuestion = await call(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { content: 'x'.repeat(2100) },
  });
  check('over-long question is rejected', longQuestion.status === 400);

  // ------------------------------------------------------ deletion of chat --
  const beforeDelete = await call(`/chat/conversations?tenderId=${TENDER_ID}`);
  const deleteChat = await call(`/chat/conversations/${conversationId}`, { method: 'DELETE' });
  check('conversation is deleted', deleteChat.status === 200);
  const afterDelete = await call(`/chat/conversations?tenderId=${TENDER_ID}`);
  check(
    'deleted conversation leaves the list',
    (afterDelete.data?.items || []).length === (beforeDelete.data?.items || []).length - 1
  );
  const gone = await call(`/chat/conversations/${conversationId}`);
  check('deleted conversation is gone', gone.status === 404);

  await call(`/chat/conversations/${streamId}`, { method: 'DELETE' });
  await call(`/chat/conversations/${docConversation.data?.conversation?.id}`, { method: 'DELETE' });

  // ----------------------------------------------------------------- result --
  console.log(`\n${passed} checks passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const failure of failures) console.log(` - ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('\nSuite aborted:', err);
  process.exitCode = 1;
});
