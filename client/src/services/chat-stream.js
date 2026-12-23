import { authHeader } from './auth-session.js';
import { getApiBaseUrl } from '../utils/api-base.js';

const apiBase = getApiBaseUrl() || '/api';

/**
 * Opens the SSE answer stream. Returns the raw fetch Response so the caller can
 * parse `data:` events; the same bearer token as the axios client is attached.
 */
export async function streamChatMessage(conversationId, content, { signal } = {}) {
  const header = authHeader();
  return fetch(`${apiBase}/chat/conversations/${conversationId}/messages/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(header ? { Authorization: header } : {}),
    },
    body: JSON.stringify({ content }),
    signal,
  });
}

/**
 * Minimal SSE parser over a fetch body: yields one parsed event per `data:` line
 * group. Non-JSON keep-alive lines are ignored.
 */
export async function* readEventStream(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const raw = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf('\n\n');
      for (const line of raw.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        try {
          yield JSON.parse(payload);
        } catch {
          // Ignore malformed frames rather than aborting a valid answer.
        }
      }
    }
  }
}
