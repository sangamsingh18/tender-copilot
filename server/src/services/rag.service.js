import { env } from '../config/env.js';
import { httpError } from '../utils/http-error.js';

/**
 * Thin client for the Python RAG service.
 *
 * The AI service is internal-only. Every call carries the trusted `owner` scope
 * resolved by the Node API from the tender/document record, so the vector search
 * can never widen beyond that owner. Errors are mapped to safe HTTP statuses;
 * provider keys and stack traces never reach the browser.
 */
const baseUrl = () => env.aiServiceUrl.replace(/\/$/, '');

function internalHeaders(extra = {}) {
  const headers = { ...extra };
  if (env.processing.apiKey) headers['x-internal-api-key'] = env.processing.apiKey;
  return headers;
}

async function readDetail(response) {
  try {
    const payload = await response.json();
    return payload?.detail || payload?.error || '';
  } catch {
    return response.text().catch(() => '');
  }
}

function mapError(error, fallbackMessage) {
  if (error.status) return error;
  const isTimeout = error.name === 'TimeoutError' || error.name === 'AbortError';
  const mapped = httpError(
    isTimeout ? 504 : 503,
    isTimeout ? 'The AI service timed out. Please try again.' : fallbackMessage
  );
  mapped.details = String(error.message || '').slice(0, 300);
  return mapped;
}

async function request(path, { method = 'POST', body, timeoutMs, retries } = {}) {
  const attempts = Math.max(1, (retries ?? env.rag.retries) + 1);
  const url = `${baseUrl()}${path}`;
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        method,
        headers: internalHeaders(body ? { 'content-type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs ?? env.rag.timeoutMs),
      });

      if (response.ok) return await response.json();

      const detail = await readDetail(response);
      const error = httpError(
        response.status === 422 ? 422 : response.status >= 500 ? 503 : response.status,
        detail || 'The AI service rejected the request'
      );
      error.status = error.status;
      const retryable = response.status >= 500 || response.status === 429 || response.status === 408;
      if (!retryable || attempt === attempts) throw error;
      lastError = error;
    } catch (err) {
      if (err.status) {
        lastError = err;
        const retryable = err.status >= 500 || err.status === 429 || err.status === 408;
        if (!retryable || attempt === attempts) throw err;
      } else {
        lastError = mapError(err, 'The AI service is unreachable');
        if (attempt === attempts) throw lastError;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
  }

  throw lastError ?? httpError(503, 'The AI service is unreachable');
}

export const ragService = {
  capabilities: () => request('/api/rag/capabilities', { method: 'GET', timeoutMs: 10_000, retries: 0 }),

  status: (owner) =>
    request(`/api/rag/status?owner=${encodeURIComponent(owner)}`, {
      method: 'GET',
      timeoutMs: 15_000,
      retries: 0,
    }),

  indexDocument: (payload, { force = false } = {}) =>
    request('/api/rag/index', {
      method: 'POST',
      body: { ...payload, force },
      timeoutMs: env.rag.indexTimeoutMs,
      retries: 0,
    }),

  search: (payload) => request('/api/rag/search', { method: 'POST', body: payload }),

  answer: (payload) =>
    request('/api/rag/answer', { method: 'POST', body: payload, timeoutMs: env.rag.timeoutMs, retries: 0 }),

  /** Phase 6: full risk assessment over the tender's indexed evidence. */
  analyzeRisk: (payload) =>
    request('/api/risk/analyze', {
      method: 'POST',
      body: payload,
      timeoutMs: env.risk.timeoutMs,
      retries: 0,
    }),

  riskCapabilities: () =>
    request('/api/risk/capabilities', { method: 'GET', timeoutMs: 10_000, retries: 0 }),

  /** Phase 7: compliance matrix over the tender's extracted requirements. */
  analyzeCompliance: (payload) =>
    request('/api/compliance/analyze', {
      method: 'POST',
      body: payload,
      timeoutMs: env.compliance.timeoutMs,
      retries: 0,
    }),

  complianceCapabilities: () =>
    request('/api/compliance/capabilities', { method: 'GET', timeoutMs: 10_000, retries: 0 }),

  /** Phase 8: deterministic, evidence-grounded bid generation. */
  generateBid: (payload) =>
    request('/api/bid/generate', {
      method: 'POST',
      body: payload,
      timeoutMs: env.bid.timeoutMs,
      retries: 0,
    }),

  bidCapabilities: () =>
    request('/api/bid/capabilities', { method: 'GET', timeoutMs: 10_000, retries: 0 }),

  deleteDocument: (documentId) =>
    request(`/api/rag/documents/${encodeURIComponent(documentId)}`, {
      method: 'DELETE',
      timeoutMs: 20_000,
      retries: 0,
    }),

  deleteTender: (tenderId) =>
    request(`/api/rag/tenders/${encodeURIComponent(tenderId)}`, {
      method: 'DELETE',
      timeoutMs: 20_000,
      retries: 0,
    }),

  /** Opens the streaming answer request; the caller pipes the SSE body through. */
  openAnswerStream: async (payload) => {
    try {
      const response = await fetch(`${baseUrl()}/api/rag/answer/stream`, {
        method: 'POST',
        headers: internalHeaders({ 'content-type': 'application/json', accept: 'text/event-stream' }),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(env.rag.timeoutMs),
      });
      if (!response.ok) {
        const detail = await readDetail(response);
        throw httpError(503, detail || 'The AI answer stream could not be started');
      }
      return response;
    } catch (err) {
      throw mapError(err, 'The AI service is unreachable');
    }
  },
};
