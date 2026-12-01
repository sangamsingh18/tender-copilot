import { Router } from 'express';
import mongoose from 'mongoose';
import { aiRateLimit } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/auth.js';
import { Conversation } from '../models/conversation.model.js';
import { Message } from '../models/message.model.js';
import {
  askQuestion,
  createConversation,
  listConversations,
  loadConversation,
  resolveScope,
  saveAssistantMessage,
  startStreamingAsk,
} from '../services/chat.service.js';
import { ragService } from '../services/rag.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';

const router = Router();
router.use(requireAuth);

function validateId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `Invalid ${label} id`);
  return value;
}

/** Semantic / hybrid search scoped to a tender or document. */
router.post(
  '/search',
  aiRateLimit,
  asyncHandler(async (req, res) => {
    const query = String(req.body?.query ?? '').trim();
    if (query.length < 2) throw httpError(400, 'Provide a search query of at least 2 characters');
    if (query.length > 2000) throw httpError(400, 'Search queries are limited to 2000 characters');

    if (req.body?.documentId) validateId(req.body.documentId, 'document');
    if (req.body?.tenderId) validateId(req.body.tenderId, 'tender');

    const scope = await resolveScope({
      user: req.user,
      tenderId: req.body?.tenderId,
      documentId: req.body?.documentId,
    });

    const topK = Math.min(25, Math.max(1, Number(req.body?.topK) || 6));
    const result = await ragService.search({
      query,
      owner: scope.resourceOwnerId,
      tenderId: String(scope.tenderId),
      documentIds: scope.documentId ? [String(scope.documentId)] : undefined,
      sectionTypes: Array.isArray(req.body?.sectionTypes) ? req.body.sectionTypes.slice(0, 5) : undefined,
      topK,
      hybrid: req.body?.hybrid,
    });

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      scope: {
        tenderId: String(scope.tenderId),
        documentId: scope.documentId ? String(scope.documentId) : null,
      },
      ...result,
    });
  })
);

router.post(
  '/conversations',
  asyncHandler(async (req, res) => {
    const { conversation, scope } = await createConversation({
      user: req.user,
      tenderId: req.body?.tenderId,
      documentId: req.body?.documentId,
      title: req.body?.title,
    });

    await logActivity({
      actor: req.user,
      action: 'chat.conversation_created',
      entityType: 'conversation',
      entityId: conversation._id,
      description: `Started an AI conversation (${scope.scope})`,
      req,
    });

    res.status(201).json({ conversation: conversation.toPublicJSON() });
  })
);

router.get(
  '/conversations',
  asyncHandler(async (req, res) => {
    if (req.query.tenderId) validateId(req.query.tenderId, 'tender');
    if (req.query.documentId) validateId(req.query.documentId, 'document');

    const result = await listConversations({
      user: req.user,
      tenderId: req.query.tenderId,
      documentId: req.query.documentId,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

router.get(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    validateId(req.params.id, 'conversation');
    const { conversation, messages } = await loadConversation({
      user: req.user,
      conversationId: req.params.id,
    });

    const tender = await mongoose
      .model('Tender')
      .findById(conversation.tenderId)
      .select('title referenceNumber owner')
      .lean();
    const document = conversation.documentId
      ? await mongoose
          .model('Document')
          .findById(conversation.documentId)
          .select('originalName pageCount processingStatus')
          .lean()
      : null;

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      conversation: conversation.toPublicJSON(),
      tender: tender ? { id: String(tender._id), title: tender.title, referenceNumber: tender.referenceNumber } : null,
      document: document
        ? {
            id: String(document._id),
            originalName: document.originalName,
            pageCount: document.pageCount || 0,
            processingStatus: document.processingStatus,
          }
        : null,
      messages: messages.map((message) => message.toPublicJSON()),
    });
  })
);

router.post(
  '/conversations/:id/messages',
  aiRateLimit,
  asyncHandler(async (req, res) => {
    validateId(req.params.id, 'conversation');
    const result = await askQuestion({
      user: req.user,
      conversationId: req.params.id,
      question: req.body?.content,
    });

    if (result.failed) {
      return res.status(result.status === 429 ? 429 : 502).json({
        error: result.message,
        userMessage: result.userMessage.toPublicJSON(),
        assistantMessage: result.assistantMessage.toPublicJSON(),
      });
    }

    await logActivity({
      actor: req.user,
      action: 'chat.question_answered',
      entityType: 'conversation',
      entityId: result.conversation._id,
      description: `Asked the tender AI (${result.answer?.citations?.length || 0} citation(s))`,
      req,
    });

    return res.status(201).json({
      userMessage: result.userMessage.toPublicJSON(),
      assistantMessage: result.assistantMessage.toPublicJSON(),
      conversation: result.conversation.toPublicJSON(),
    });
  })
);

/**
 * Streaming answer. Server-sent events are proxied from the AI service and the
 * final assistant message is persisted once the `done` event arrives, so the
 * conversation history stays consistent with the non-streaming endpoint.
 */
router.post(
  '/conversations/:id/messages/stream',
  aiRateLimit,
  asyncHandler(async (req, res) => {
    validateId(req.params.id, 'conversation');
    const { conversation, stream, userMessage } = await startStreamingAsk({
      user: req.user,
      conversationId: req.params.id,
      question: req.body?.content,
    });

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const send = (event) => {
      if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    send({ type: 'user-message', message: userMessage.toPublicJSON() });

    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let finalEvent = null;
    let streamError = '';

    try {
      const reader = stream.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        buffer += text;
        if (!res.writableEnded) res.write(text);

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const raw = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf('\n\n');
          for (const line of raw.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const json = line.slice(5).trim();
            if (!json) continue;
            let event;
            try {
              event = JSON.parse(json);
            } catch {
              continue;
            }
            if (event.type === 'delta') accumulated += event.text || '';
            if (event.type === 'done') finalEvent = event;
            if (event.type === 'error') streamError = event.error || 'The AI answer failed';
          }
        }
      }
    } catch (err) {
      streamError = err.message || 'The answer stream was interrupted';
      send({ type: 'error', error: 'The answer stream was interrupted. Please retry.' });
    } finally {
      const answer = finalEvent || {
        answer: accumulated || 'The answer stream ended before a response was produced.',
        citations: [],
        confidence: 'low',
        insufficientEvidence: true,
        error: streamError,
      };
      const saved = await saveAssistantMessage({ conversation, answer }).catch((err) => {
        console.warn(`[chat] could not persist streamed answer: ${err.message}`);
        return null;
      });
      if (!finalEvent && !streamError) {
        send({
          type: 'done',
          answer: answer.answer,
          citations: [],
          insufficientEvidence: true,
          confidence: 'low',
        });
      }
      send({
        type: 'persisted',
        message: saved ? saved.toPublicJSON() : null,
        conversation: conversation.toPublicJSON(),
      });
      if (!res.writableEnded) res.end();
    }

    if (streamError) {
      // Logged only; the client already received a safe error event.
      console.warn(`[chat] streaming answer failed: ${streamError}`);
    }
  })
);

router.delete(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    validateId(req.params.id, 'conversation');
    const { conversation } = await loadConversation({
      user: req.user,
      conversationId: req.params.id,
      withMessages: false,
    });

    await Message.deleteMany({ conversationId: conversation._id });
    await Conversation.deleteOne({ _id: conversation._id });

    await logActivity({
      actor: req.user,
      action: 'chat.conversation_deleted',
      entityType: 'conversation',
      entityId: conversation._id,
      description: 'Deleted an AI conversation',
      req,
    });

    res.json({ ok: true, id: conversation._id.toString() });
  })
);

export default router;
