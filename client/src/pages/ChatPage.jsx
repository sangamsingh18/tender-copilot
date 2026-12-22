import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  FileText,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { EmptyState, PageHeader, LoadingState } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import api from '../services/api.js';
import { readEventStream, streamChatMessage } from '../services/chat-stream.js';
import { apiErrorMessage } from '../utils/api-error.js';
import { formatDateTime } from '../utils/format.js';

const SUGGESTIONS = [
  'What are the eligibility requirements?',
  'What is the submission deadline?',
  'What is the minimum required experience?',
  'Explain the payment terms.',
  'What are the technical specifications?',
  'What are the penalty conditions?',
  'Which documents are mandatory?',
  'Summarize the scope of work.',
];

const CONFIDENCE_TONES = { high: 'success', medium: 'info', low: 'warning' };

function AnswerText({ text }) {
  return (
    <div className="whitespace-pre-wrap break-words text-sm leading-6 text-fg">{text}</div>
  );
}

function CitationCard({ citation, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(citation)}
      className="group w-full rounded-lg border border-line bg-surface-muted/70 px-3 py-2 text-left transition hover:border-primary/40 hover:bg-primary-soft"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-fg">
        <span className="rounded bg-primary-solid px-1.5 py-0.5 text-[10px] font-semibold text-ink-950">
          S{citation.index}
        </span>
        <FileText size={13} className="text-fg-subtle" />
        <span className="truncate" title={citation.documentName}>
          {citation.documentName || 'Document'}
        </span>
        <span className="ml-auto shrink-0 rounded bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-inset ring-primary/20">
          {citation.pageStart === citation.pageEnd
            ? `p. ${citation.pageStart}`
            : `pp. ${citation.pageStart}–${citation.pageEnd}`}
        </span>
      </div>
      {citation.sectionTitle && (
        <p className="mt-1 truncate text-[11px] uppercase tracking-wide text-fg-muted">
          {citation.sectionTitle}
        </p>
      )}
      <p className="mt-1 line-clamp-3 text-xs text-fg-muted">{citation.excerpt}</p>
      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
        Open source page →
      </span>
    </button>
  );
}

function MessageBubble({ message, onOpenCitation, onCopy, copied }) {
  const isUser = message.role === 'user';
  const citations = message.citations || [];

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <span
        className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
          isUser
            ? 'border-line bg-surface-elevated text-fg-muted'
            : 'border-primary/25 bg-primary-soft text-primary'
        }`}
      >
        {isUser ? <UserRound size={15} /> : <Bot size={15} />}
      </span>

      <div className={`min-w-0 max-w-3xl ${isUser ? 'items-end' : ''}`}>
        <div
          className={`rounded-xl px-4 py-3 ${
            isUser
              ? 'rounded-tr-sm border border-line-strong bg-surface-elevated text-fg'
              : 'rounded-tl-sm border border-line bg-surface shadow-xs'
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
          ) : (
            <AnswerText text={message.content} />
          )}

          {!isUser && (message.insufficientEvidence || message.error) && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-warning-soft px-2.5 py-1.5 text-xs text-warning">
              <TriangleAlert size={13} className="mt-0.5 shrink-0" />
              {message.error
                ? message.error
                : 'The documents provide insufficient evidence for a complete answer.'}
            </p>
          )}
        </div>

        {!isUser && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
            {message.confidence && (
              <Badge tone={CONFIDENCE_TONES[message.confidence] || 'neutral'}>
                {message.confidence} confidence
              </Badge>
            )}
            {citations.length > 0 && (
              <span>
                {citations.length} source{citations.length === 1 ? '' : 's'}
              </span>
            )}
            {message.retrieval?.chunksRetrieved != null && (
              <span>· {message.retrieval.chunksRetrieved} passages retrieved</span>
            )}
            {message.llm?.provider && (
              <span>
                · {message.llm.provider}
                {message.llm.model ? ` (${message.llm.model})` : ''}
                {message.llm.fallback ? ' · extractive mode' : ''}
              </span>
            )}
            <button
              type="button"
              onClick={() => onCopy(message.content)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-fg-muted hover:bg-bg-subtle hover:text-fg"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy answer'}
            </button>
            <span>· {formatDateTime(message.createdAt)}</span>
          </div>
        )}

        {!isUser && citations.length > 0 && (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {citations.map((citation) => (
              <CitationCard
                key={`${message.id}-${citation.index}`}
                citation={citation}
                onOpen={onOpenCitation}
              />
            ))}
          </div>
        )}

        {!isUser && message.llm?.notice && (
          <p className="mt-1 text-[11px] text-fg-subtle">{message.llm.notice}</p>
        )}
      </div>
    </div>
  );
}

export default function ChatPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { push } = useToast();
  const isDocument = location.pathname.startsWith('/documents/');

  const [scope, setScope] = useState({ data: null, loading: true, error: null });
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [streamStatus, setStreamStatus] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const endRef = useRef(null);
  const abortRef = useRef(null);

  const scopePayload = useMemo(
    () => (isDocument ? { documentId: id } : { tenderId: id }),
    [isDocument, id]
  );

  const loadScope = useCallback(async () => {
    setScope((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const { data } = await api.get(isDocument ? `/documents/${id}` : `/tenders/${id}`);
      setScope({ data, loading: false, error: null });
    } catch (err) {
      setScope({ data: null, loading: false, error: apiErrorMessage(err, 'Could not load this workspace.') });
    }
  }, [id, isDocument]);

  const loadConversations = useCallback(async () => {
    try {
      const params = isDocument ? { documentId: id } : { tenderId: id };
      const { data } = await api.get('/chat/conversations', { params });
      setConversations(data.items || []);
      setConversationId((current) => {
        if (current && data.items?.some((item) => item.id === current)) return current;
        return data.items?.[0]?.id || null;
      });
    } catch (err) {
      push({ tone: 'error', title: 'Could not load conversations', description: apiErrorMessage(err) });
    }
  }, [id, isDocument, push]);

  const loadMessages = useCallback(async (conversationIdValue) => {
    if (!conversationIdValue) {
      setMessages([]);
      return;
    }
    setMessagesLoading(true);
    try {
      const { data } = await api.get(`/chat/conversations/${conversationIdValue}`);
      setMessages(data.messages || []);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load this conversation.'));
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScope();
    loadConversations();
  }, [loadScope, loadConversations]);

  useEffect(() => {
    loadMessages(conversationId);
  }, [conversationId, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, streamText, sending]);

  useEffect(
    () => () => {
      abortRef.current?.abort?.();
    },
    []
  );

  const tender = scope.data?.tender;
  const document = scope.data?.document;
  const title = isDocument ? document?.originalName : tender?.title;
  const backTo = isDocument ? `/documents/${id}` : `/tenders/${id}`;
  const indexStatus = document?.indexing?.status;

  const ensureConversation = async () => {
    if (conversationId) return conversationId;
    const { data } = await api.post('/chat/conversations', scopePayload);
    setConversationId(data.conversation.id);
    await loadConversations();
    return data.conversation.id;
  };

  const copyAnswer = async (text, messageId) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      window.setTimeout(() => setCopiedId(''), 2000);
    } catch {
      push({ tone: 'error', title: 'Copy failed', description: 'Your browser blocked clipboard access.' });
    }
  };

  const openCitation = (citation) => {
    if (!citation?.documentId) return;
    navigate(`/documents/${citation.documentId}?page=${citation.pageStart || 1}`);
  };

  const send = async (questionOverride) => {
    const question = (questionOverride ?? draft).trim();
    if (!question || sending) return;

    setError('');
    setSending(true);
    setPendingQuestion(question);
    setStreamText('');
    setStreamStatus('Searching indexed passages…');
    setDraft('');
    abortRef.current = new AbortController();

    let conversationIdValue = conversationId;
    try {
      conversationIdValue = await ensureConversation();
    } catch (err) {
      setSending(false);
      setError(apiErrorMessage(err, 'Could not start a conversation.'));
      setDraft(question);
      return;
    }

    setMessages((current) => [
      ...current,
      {
        id: `pending-${Date.now()}`,
        role: 'user',
        content: question,
        createdAt: new Date().toISOString(),
        citations: [],
      },
    ]);

    let receivedDone = false;
    try {
      const response = await streamChatMessage(conversationIdValue, question, {
        signal: abortRef.current.signal,
      });

      if (!response.ok || !response.body) {
        let message = 'The answer stream could not be started.';
        try {
          const payload = await response.json();
          message = payload.error || message;
        } catch {
          /* keep the default */
        }
        throw new Error(message);
      }

      for await (const event of readEventStream(response)) {
        if (event.type === 'sources') setStreamStatus(`${event.sources?.length || 0} passages found`);
        if (event.type === 'delta') {
          setStreamStatus('Writing answer…');
          setStreamText((current) => current + (event.text || ''));
        }
        if (event.type === 'done') {
          receivedDone = true;
          setStreamStatus('Checking citations…');
        }
        if (event.type === 'error') throw new Error(event.error || 'The answer failed.');
      }

      if (!receivedDone) throw new Error('The answer stream ended unexpectedly.');
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'The AI answer failed. Please retry.');
        // Fall back to the non-streaming endpoint once, which also serves as the
        // retry path for proxies that buffer or block SSE.
        try {
          const { data } = await api.post(`/chat/conversations/${conversationIdValue}/messages`, {
            content: question,
          });
          setMessages((current) => [
            ...current.filter((message) => !String(message.id).startsWith('pending-')),
            data.userMessage,
            data.assistantMessage,
          ]);
          setError('');
        } catch (fallbackError) {
          setDraft(question);
          setError(apiErrorMessage(fallbackError, err.message || 'The AI answer failed. Please retry.'));
        }
      }
    } finally {
      setSending(false);
      setStreamText('');
      setStreamStatus('');
      setPendingQuestion('');
      await loadMessages(conversationIdValue);
      await loadConversations();
    }
  };

  const startNewConversation = async () => {
    if (sending) return;
    try {
      const { data } = await api.post('/chat/conversations', scopePayload);
      setConversationId(data.conversation.id);
      setMessages([]);
      setError('');
      await loadConversations();
    } catch (err) {
      push({ tone: 'error', title: 'Could not start a conversation', description: apiErrorMessage(err) });
    }
  };

  const removeConversation = async (conversation) => {
    setDeletingId(conversation.id);
    try {
      await api.delete(`/chat/conversations/${conversation.id}`);
      push({ tone: 'success', title: 'Conversation deleted' });
      if (conversation.id === conversationId) setConversationId(null);
      await loadConversations();
    } catch (err) {
      push({ tone: 'error', title: 'Could not delete conversation', description: apiErrorMessage(err) });
    } finally {
      setDeletingId('');
    }
  };

  if (scope.loading) return <LoadingState label="Loading AI workspace…" />;
  if (scope.error) {
    return (
      <div className="space-y-4">
        <PageHeader title="AI tender chat" />
        <div className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
          {scope.error}
        </div>
        <Button as={Link} to="/tenders" variant="secondary" icon={ArrowLeft}>
          Back to tenders
        </Button>
      </div>
    );
  }

  const conversation = conversations.find((item) => item.id === conversationId);
  const showEmpty = !messages.length && !sending;

  return (
    <div className="space-y-5">
      <Link
        to={backTo}
        className="inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeft size={16} /> Back to {isDocument ? 'document' : 'tender'}
      </Link>

      <PageHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Sparkles size={20} className="text-primary" /> AI tender chat
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge tone="teal">{isDocument ? 'Document scope' : 'Tender scope'}</Badge>
            <span>{title || 'Workspace'}</span>
            {tender?.referenceNumber && <span className="text-fg-subtle">· {tender.referenceNumber}</span>}
            {isDocument && indexStatus && (
              <Badge tone={indexStatus === 'indexed' ? 'success' : indexStatus === 'failed' ? 'danger' : 'warning'}>
                {indexStatus === 'indexed'
                  ? `${document.indexing.chunkCount} chunks indexed`
                  : `Index ${indexStatus}`}
              </Badge>
            )}
          </span>
        }
        action={
          <div className="flex gap-2">
            <Button variant="secondary" icon={MessageSquarePlus} onClick={startNewConversation} disabled={sending}>
              New chat
            </Button>
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() => {
                loadScope();
                loadConversations();
                loadMessages(conversationId);
              }}
              disabled={sending}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {isDocument && indexStatus && indexStatus !== 'indexed' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/25 bg-warning-soft px-4 py-2.5 text-sm text-warning">
          <span>
            This document is <strong>{indexStatus}</strong> for AI search. Answers require a completed
            vector index.
          </span>
          <Link to={`/documents/${id}`} className="font-medium underline">
            Open document
          </Link>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader title="Conversations" subtitle={`${conversations.length} in this workspace`} />
          <div className="max-h-[28rem] overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="px-5 py-6 text-sm text-fg-muted">
                No conversations yet. Ask your first question to start one.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {conversations.map((item) => (
                  <li key={item.id} className="flex items-start gap-1">
                    <button
                      type="button"
                      onClick={() => setConversationId(item.id)}
                      className={`min-w-0 flex-1 px-4 py-3 text-left transition ${
                        item.id === conversationId ? 'bg-primary-soft' : 'hover:bg-bg-subtle'
                      }`}
                    >
                      <p className="truncate text-sm font-medium text-fg">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-fg-muted">
                        {item.messageCount} message{item.messageCount === 1 ? '' : 's'} ·{' '}
                        {formatDateTime(item.lastMessageAt || item.updatedAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeConversation(item)}
                      disabled={deletingId === item.id}
                      aria-label={`Delete conversation ${item.title}`}
                      className="mr-2 mt-3 rounded p-1 text-fg-subtle hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="flex min-h-[34rem] flex-col">
          <CardHeader
            title={conversation?.title || 'New conversation'}
            subtitle="Answers are grounded in the indexed tender text and cite page numbers"
            action={
              conversation?.lastQuestion ? (
                <span className="max-w-[16rem] truncate text-xs text-fg-subtle" title={conversation.lastQuestion}>
                  Last: {conversation.lastQuestion}
                </span>
              ) : null
            }
          />

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
            {messagesLoading && !messages.length ? (
              <LoadingState label="Loading messages…" />
            ) : showEmpty ? (
              <div className="space-y-4">
                <EmptyState
                  icon={Sparkles}
                  title="Ask about this tender"
                  description="Questions are answered only from the indexed document text. Every answer cites the document and page it came from."
                />
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.slice(0, 6).map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => send(suggestion)}
                      className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-fg-muted transition hover:border-primary/45 hover:bg-primary-soft/50 hover:text-primary"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  onOpenCitation={openCitation}
                  onCopy={(text) => copyAnswer(text, message.id)}
                  copied={copiedId === message.id}
                />
              ))
            )}

            {sending && (
              <div className="space-y-3">
                {pendingQuestion && (
                  <MessageBubble
                    message={{
                      id: 'pending-question',
                      role: 'user',
                      content: pendingQuestion,
                      citations: [],
                    }}
                    onOpenCitation={openCitation}
                    onCopy={() => undefined}
                    copied={false}
                  />
                )}
                <div className="flex gap-3">
                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary-soft text-primary">
                    <Bot size={15} />
                  </span>
                  <div className="min-w-0 max-w-3xl rounded-xl rounded-tl-sm border border-line bg-surface px-4 py-3 shadow-xs">
                    {streamText ? (
                      <AnswerText text={streamText} />
                    ) : (
                      <p className="flex items-center gap-2 text-sm text-fg-muted">
                        <span className="flex gap-1">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                        </span>
                        {streamStatus || 'Thinking…'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {error && !sending && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-sm text-danger">
                <span className="flex items-center gap-2">
                  <TriangleAlert size={15} /> {error}
                </span>
                <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => send(draft || undefined)}>
                  Retry
                </Button>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-line px-4 py-3 sm:px-5">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                send();
              }}
              className="flex items-end gap-2"
            >
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
                rows={2}
                maxLength={2000}
                placeholder="Ask a question about this tender… (Enter to send, Shift+Enter for a new line)"
                className="field-base min-h-[3rem] flex-1 resize-y"
                disabled={sending}
              />
              <Button type="submit" icon={Send} loading={sending} disabled={!draft.trim()}>
                Send
              </Button>
            </form>
            <p className="mt-2 text-[11px] text-fg-subtle">
              Answers are limited to the retrieved document text. Dates, prices and clauses are never
              inferred — verify citations before relying on them in a bid.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
