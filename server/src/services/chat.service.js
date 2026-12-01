import { env } from '../config/env.js';
import { Conversation } from '../models/conversation.model.js';
import { Message } from '../models/message.model.js';
import { DocumentFile } from '../models/document.model.js';
import { DocumentIndex } from '../models/document-index.model.js';
import { Tender } from '../models/tender.model.js';
import {
  assertDocumentAccess,
  assertTenderAccess,
} from './document.service.js';
import { ragService } from './rag.service.js';
import { httpError } from '../utils/http-error.js';

const MAX_QUESTION_CHARS = 2000;
const MAX_HISTORY = 8;

function ownerIdOf(resource) {
  const owner = resource?.owner;
  return String(owner?._id ?? owner ?? '');
}

function cleanQuestion(value) {
  const question = String(value ?? '').trim();
  if (question.length < 2) throw httpError(400, 'Ask a question with at least 2 characters');
  if (question.length > MAX_QUESTION_CHARS) {
    throw httpError(400, `Questions are limited to ${MAX_QUESTION_CHARS} characters`);
  }
  return question;
}

function titleFrom(question) {
  const single = question.replace(/\s+/g, ' ').trim();
  return single.length <= 80 ? single : `${single.slice(0, 77)}…`;
}

/**
 * Resolves the chat scope and verifies access. Returns the *resource owner*, the
 * id the vector filter must use, which for an admin viewing another user's
 * tender is that user's id — never the admin's.
 */
export async function resolveScope({ user, tenderId, documentId }) {
  if (documentId) {
    const document = await DocumentFile.findById(documentId).populate('owner', 'email displayName');
    if (!document) throw httpError(404, 'Document not found');
    assertDocumentAccess(document, user);
    if (document.processingStatus !== 'completed' || !document.extractionVersion) {
      throw httpError(409, 'This document has not finished text extraction yet');
    }
    return {
      scope: 'document',
      document,
      tenderId: document.tenderId,
      documentId: document._id,
      resourceOwnerId: ownerIdOf(document),
      documentName: document.originalName,
    };
  }

  if (!tenderId) throw httpError(400, 'Provide a tenderId or documentId');
  const tender = await Tender.findById(tenderId).populate('owner', 'email displayName');
  if (!tender) throw httpError(404, 'Tender not found');
  await assertTenderAccess(tender, user);
  return {
    scope: 'tender',
    tender,
    tenderId: tender._id,
    documentId: null,
    resourceOwnerId: ownerIdOf(tender),
    documentName: '',
  };
}

export async function createConversation({ user, tenderId, documentId, title }) {
  const scope = await resolveScope({ user, tenderId, documentId });

  const total = await Conversation.countDocuments({ owner: user._id });
  if (total >= env.rag.maxConversationsPerUser) {
    throw httpError(
      409,
      `You have reached the limit of ${env.rag.maxConversationsPerUser} conversations. Delete an older one to continue.`
    );
  }

  const conversation = await Conversation.create({
    owner: user._id,
    tenderId: scope.tenderId,
    documentId: scope.documentId,
    scope: scope.scope,
    title: title?.trim()?.slice(0, 200) || 'New conversation',
  });

  return { conversation, scope };
}

export async function listConversations({ user, tenderId, documentId, page = 1, limit = 20 }) {
  const filter = { owner: user._id };
  if (tenderId) filter.tenderId = tenderId;
  if (documentId) filter.documentId = documentId;

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);

  const [items, total] = await Promise.all([
    Conversation.find(filter)
      .sort({ updatedAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
    Conversation.countDocuments(filter),
  ]);

  return {
    items: items.map((conversation) => conversation.toPublicJSON()),
    total,
    page: safePage,
    limit: safeLimit,
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function loadConversation({ user, conversationId, withMessages = true }) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw httpError(404, 'Conversation not found');
  if (String(conversation.owner) !== String(user._id) && user.role !== 'admin') {
    throw httpError(403, 'You do not have access to this conversation');
  }

  const messages = withMessages
    ? await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1 }).limit(300)
    : [];

  return { conversation, messages };
}

async function historyFor(conversationId) {
  const rows = await Message.find({ conversationId, role: { $in: ['user', 'assistant'] } })
    .sort({ createdAt: -1 })
    .limit(MAX_HISTORY)
    .select('role content')
    .lean();
  return rows.reverse().map((row) => ({ role: row.role, content: row.content.slice(0, 4000) }));
}

/**
 * Verifies the conversation's scope is still readable and returns the answer
 * request payload (question + trusted owner scope).
 */
async function prepareAsk({ user, conversation, question }) {
  const scope = await resolveScope({
    user,
    tenderId: conversation.scope === 'tender' ? conversation.tenderId : undefined,
    documentId: conversation.scope === 'document' ? conversation.documentId : undefined,
  });

  if (conversation.scope === 'document') {
    const index = await DocumentIndex.findOne({ documentId: conversation.documentId }).lean();
    if (!index) {
      throw httpError(
        409,
        'This document has not been indexed for AI search yet. Open the document and press "Index for AI".'
      );
    }
    if (index.status === 'failed') {
      throw httpError(
        409,
        `Indexing failed for this document: ${index.errorMessage || 'unknown error'}. Re-index it and try again.`
      );
    }
    if (index.status === 'stale') {
      throw httpError(409, 'This document was reprocessed; re-index it before asking questions.');
    }
  }

  const history = await historyFor(conversation._id);
  return {
    scope,
    payload: {
      question,
      owner: scope.resourceOwnerId,
      tenderId: String(scope.tenderId),
      documentIds: scope.documentId ? [String(scope.documentId)] : undefined,
      history,
    },
  };
}

/** Persists the user's question before the answer is generated. */
export async function saveUserMessage({ conversation, user, question }) {
  const count = await Message.countDocuments({ conversationId: conversation._id });
  if (count >= env.rag.maxMessagesPerConversation) {
    throw httpError(
      409,
      'This conversation has reached its message limit. Start a new conversation to continue.'
    );
  }

  const message = await Message.create({
    conversationId: conversation._id,
    owner: conversation.owner,
    tenderId: conversation.tenderId,
    documentId: conversation.documentId,
    role: 'user',
    content: question,
  });

  conversation.messageCount = count + 1;
  conversation.lastQuestion = question.slice(0, 500);
  conversation.lastMessageAt = new Date();
  if (conversation.title === 'New conversation') conversation.title = titleFrom(question);
  await conversation.save();

  return message;
}

/** Persists an assistant answer (used by both the JSON and streaming paths). */
export async function saveAssistantMessage({ conversation, answer }) {
  const citations = Array.isArray(answer.citations)
    ? answer.citations.filter((citation) => citation && citation.documentId)
    : [];
  const llm = answer.llm || {};
  const usage = {
    promptTokens: llm.usage?.input_tokens ?? llm.usage?.prompt_tokens ?? null,
    completionTokens: llm.usage?.output_tokens ?? llm.usage?.completion_tokens ?? null,
    totalTokens: llm.usage?.total_tokens ?? null,
  };

  const message = await Message.create({
    conversationId: conversation._id,
    owner: conversation.owner,
    tenderId: conversation.tenderId,
    documentId: conversation.documentId,
    role: 'assistant',
    content: answer.answer || 'No answer was produced.',
    citations,
    confidence: answer.confidence || 'low',
    insufficientEvidence: Boolean(answer.insufficientEvidence),
    retrieval: answer.retrieval || null,
    llm: llm || null,
    usage,
    latencyMs: answer.totalLatencyMs || 0,
    error: answer.error ? String(answer.error).slice(0, 300) : '',
  });

  conversation.messageCount = await Message.countDocuments({ conversationId: conversation._id });
  conversation.lastMessageAt = new Date();
  await conversation.save();
  return message;
}

/** Non-streaming ask. */
export async function askQuestion({ user, conversationId, question }) {
  const { conversation } = await loadConversation({ user, conversationId, withMessages: false });
  const cleaned = cleanQuestion(question);
  const { payload } = await prepareAsk({ user, conversation, question: cleaned });

  const userMessage = await saveUserMessage({ conversation, user, question: cleaned });

  let answer;
  try {
    answer = await ragService.answer(payload);
  } catch (err) {
    const failed = await Message.create({
      conversationId: conversation._id,
      owner: conversation.owner,
      tenderId: conversation.tenderId,
      documentId: conversation.documentId,
      role: 'assistant',
      content: 'The answer could not be generated. Please retry in a moment.',
      error: String(err.message || 'AI service error').slice(0, 300),
      insufficientEvidence: true,
    });
    conversation.messageCount = await Message.countDocuments({ conversationId: conversation._id });
    await conversation.save();
    return {
      conversation,
      userMessage,
      assistantMessage: failed,
      failed: true,
      status: err.status || 500,
      message: err.message,
    };
  }

  const assistantMessage = await saveAssistantMessage({
    conversation,
    answer: {
      answer: answer.answer,
      citations: answer.citations,
      confidence: answer.confidence,
      insufficientEvidence: answer.insufficientEvidence,
      retrieval: answer.retrieval,
      llm: answer.llm,
      totalLatencyMs: answer.totalLatencyMs,
    },
  });

  return { conversation, userMessage, assistantMessage, failed: false, answer };
}

/** Prepares a streamed ask: persists the question and returns the SSE stream. */
export async function startStreamingAsk({ user, conversationId, question }) {
  const { conversation } = await loadConversation({ user, conversationId, withMessages: false });
  const cleaned = cleanQuestion(question);
  const { payload } = await prepareAsk({ user, conversation, question: cleaned });
  const userMessage = await saveUserMessage({ conversation, user, question: cleaned });
  const stream = await ragService.openAnswerStream(payload);
  return { conversation, userMessage, stream };
}

export function publicMessage(message) {
  return message.toPublicJSON();
}
