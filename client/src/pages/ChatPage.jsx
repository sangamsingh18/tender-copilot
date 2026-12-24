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
  ArrowUp,
  History,
  X,
  ArrowDown,
  Square,
  Sparkles,
  Trash2,
  TriangleAlert,
} from 'lucide-react';

import Button from '../components/ui/Button.jsx';
import { PageHeader, LoadingState } from '../components/ui/States.jsx';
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

function AnswerText({ text }) {
  return (
    <div className="space-y-3 text-[15px] leading-7 text-fg [overflow-wrap:anywhere] sm:text-base">
      {text.split(/\n{2,}/).map((paragraph, i) => (
        <p key={i} className="whitespace-pre-wrap">
          {paragraph
            .replace(/^#{1,4} (.+)$/gm, '**$1**')
            .split(/(\*\*[^*]+\*\*)/g)
            .map((part, j) => (j % 2 ? <strong key={j}>{part.slice(2, -2)}</strong> : part))}
        </p>
      ))}
    </div>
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
        <span className="rounded bg-primary-solid px-1.5 py-0.5 font-mono text-[10px] font-semibold text-on-primary">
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

function MessageBubble({ message, onOpenCitation, onCopy, copied, retry }) {
  if (message.role === 'user') {
    return (
      <div className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap rounded-[22px] bg-surface-muted px-5 py-3 text-[15px] leading-6 text-fg [overflow-wrap:anywhere] sm:max-w-[78%]">
        {message.content}
      </div>
    );
  }
  const citations = message.citations || [];
  const failed =
    message.error ||
    /answer provider is (currently )?unavailable|stream ended before|invalid api key/i.test(message.content);
  return (
    <article className="min-w-0">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Sparkles size={17} className="text-accent" /> BidQuiver
      </div>
      {failed ? (
        <p className="text-sm leading-6 text-fg-muted">
          I couldn’t generate an answer this time.{' '}
          {citations.length ? 'You can still review the matching passages below.' : 'Please try again later.'}
        </p>
      ) : (
        <>
          <AnswerText text={message.content || ''} />
          {(message.insufficientEvidence || message.confidence === 'low') && (
            <p className="mt-2 text-xs text-warning">
              Limited evidence. Verify this answer against the original document.
            </p>
          )}
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-fg-muted">
        {!failed && (
          <button
            type="button"
            onClick={() => onCopy(message.content)}
            className="inline-flex items-center gap-1.5 py-1 hover:text-fg"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
        {retry && (
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-1.5 py-1 hover:text-fg"
          >
            <RefreshCw size={13} />
            {failed ? 'Try again' : 'Ask again'}
          </button>
        )}
        {message.llm?.fallback && !failed && <span>Extracted from documents</span>}
      </div>
      {citations.length > 0 && (
        <details className="mt-2">
          <summary className="w-fit cursor-pointer rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-accent">
            {citations.length} source{citations.length === 1 ? '' : 's'}
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {citations.map((citation) => (
              <CitationCard key={citation.index} citation={citation} onOpen={onOpenCitation} />
            ))}
          </div>
        </details>
      )}
    </article>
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const scrollRef = useRef(null);
  const follow = useRef(true);
  const editor = useRef(null);
  const request = useRef(0);
  const jump = () => {
    const list = scrollRef.current;
    if (list) list.scrollTop = list.scrollHeight;
    follow.current = true;
    setShowJump(false);
  };
  const abortRef = useRef(null);

  const scopePayload = useMemo(() => (isDocument ? { documentId: id } : { tenderId: id }), [isDocument, id]);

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
    const version = ++request.current;
    if (!conversationIdValue) {
      setMessagesLoading(false);
      setMessages([]);
      return;
    }
    setMessagesLoading(true);
    try {
      const { data } = await api.get(`/chat/conversations/${conversationIdValue}`);
      if (version !== request.current) return;
      setMessages(data.messages || []);
    } catch (err) {
      if (version === request.current) setError('Could not load this conversation.');
    } finally {
      if (version === request.current) setMessagesLoading(false);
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
    if (follow.current) jump();
  }, [messages, streamText, sending, scope.loading]);

  useEffect(() => {
    const input = editor.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
  }, [draft]);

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
    if (!question || sending || messagesLoading) return;

    setError('');
    follow.current = true;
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

    let receivedDone = false;
    let streamStarted = false;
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
        streamStarted = true;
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
        if (streamStarted) {
          setDraft(question);
          return;
        }
        // Fall back to the non-streaming endpoint once, which also serves as the
        // retry path for proxies that buffer or block SSE.
        try {
          const { data } = await api.post(
            `/chat/conversations/${conversationIdValue}/messages`,
            {
              content: question,
            },
            { signal: abortRef.current.signal }
          );
          setPendingQuestion('');
          setMessages((current) => [...current, data.userMessage, data.assistantMessage]);
          setError('');
        } catch {
          if (abortRef.current.signal.aborted) return;
          setDraft(question);
          setError('Could not send your question.');
        }
      }
    } finally {
      await loadMessages(conversationIdValue);
      setStreamText('');
      setStreamStatus('');
      setPendingQuestion('');
      setSending(false);
      editor.current?.focus();
      await loadConversations();
    }
  };

  const startNewConversation = async () => {
    if (sending) return;
    try {
      const { data } = await api.post('/chat/conversations', scopePayload);
      setConversationId(data.conversation.id);
      setMessages([]);
      setDraft('');
      setHistoryOpen(false);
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
        <div
          className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
          role="alert"
        >
          {scope.error}
        </div>
        <Button as={Link} to="/tenders" variant="secondary" icon={ArrowLeft}>
          Back to tenders
        </Button>
      </div>
    );
  }

  const showEmpty = !messages.length && !sending;
  const iconClass =
    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-surface-muted hover:text-fg disabled:opacity-40';
  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col text-fg"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setHistoryOpen(false);
      }}
    >
      <div className="flex shrink-0 items-center gap-1 border-b border-line px-2 py-2 sm:gap-2 sm:px-5">
        <Link
          to={backTo}
          aria-label={isDocument ? 'Back to document' : 'Back to tender'}
          className={iconClass}
        >
          <ArrowLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold">{title || 'BidQuiver chat'}</h1>
          <p className="truncate text-xs text-fg-muted">
            {isDocument ? 'Document chat' : 'Tender chat'} {tender?.referenceNumber}
          </p>
        </div>
        <button
          className={iconClass}
          title="Refresh chat"
          aria-label="Refresh chat"
          disabled={sending}
          onClick={() => {
            loadScope();
            loadConversations();
            loadMessages(conversationId);
          }}
        >
          <RefreshCw size={16} />
        </button>
        <button
          className={iconClass}
          aria-label="Chat history"
          title="Chat history"
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen(!historyOpen)}
        >
          <History size={19} />
        </button>
        <button
          className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm font-medium hover:bg-surface-muted disabled:opacity-50"
          aria-label="New chat"
          onClick={startNewConversation}
          disabled={sending}
        >
          <MessageSquarePlus size={17} />
          <span className="hidden sm:inline">New chat</span>
        </button>
      </div>
      {isDocument && indexStatus && indexStatus !== 'indexed' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/25 bg-warning-soft px-4 py-2.5 text-sm text-warning">
          <span>
            This document is <strong>{indexStatus}</strong> for AI search. Answers require a completed vector
            index.
          </span>
          <Link to={`/documents/${id}`} className="font-medium underline">
            Open document
          </Link>
        </div>
      )}

      {historyOpen && (
        <>
          <button
            aria-label="Dismiss history"
            className="absolute inset-0 z-10 bg-black/20"
            onClick={() => setHistoryOpen(false)}
          />
          <aside className="absolute inset-y-0 right-0 z-20 flex w-80 max-w-full flex-col border-l border-line bg-surface shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-2">
              <h2 className="font-semibold">Chat history</h2>
              <button className={iconClass} aria-label="Close history" onClick={() => setHistoryOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto">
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
                        disabled={sending}
                        onClick={() => {
                          setHistoryOpen(false);
                          if (conversationId === item.id) return;
                          follow.current = true;
                          setError('');
                          setDraft('');
                          setMessages([]);
                          setConversationId(item.id);
                        }}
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
                        disabled={sending || deletingId === item.id}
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
          </aside>
        </>
      )}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        onScroll={(event) => {
          const list = event.currentTarget;
          follow.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
          setShowJump(!follow.current);
        }}
      >
        <div
          className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-8 px-4 py-7 sm:px-6"
          role="log"
          aria-label="Conversation"
        >
          {messagesLoading && !messages.length && !sending ? (
            <LoadingState label="Loading messages…" />
          ) : showEmpty ? (
            <div className="my-auto space-y-5 text-center">
              <Sparkles size={32} className="mx-auto text-accent" />
              <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                What would you like to know?
              </h2>
              <p className="text-sm text-fg-muted">
                Ask about this {isDocument ? 'document' : 'tender'} and check the cited pages.
              </p>
              <div className="mx-auto grid max-w-xl gap-2 sm:grid-cols-2">
                {SUGGESTIONS.slice(0, 4).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => send(suggestion)}
                    className="rounded-2xl border border-line bg-surface px-4 py-3 text-left text-sm text-fg-muted transition hover:border-primary/45 hover:bg-primary-soft/50 hover:text-primary"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <MessageBubble
                key={message.id}
                message={message}
                retry={
                  !sending && index === messages.length - 1 && messages[index - 1]?.role === 'user'
                    ? () => send(messages[index - 1].content)
                    : null
                }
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
                <div className="min-w-0 flex-1 py-2">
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
                <TriangleAlert size={15} />{' '}
                {draft ? 'Could not send your question.' : 'Could not load this chat.'}
              </span>
              <Button
                size="sm"
                variant="secondary"
                icon={RefreshCw}
                onClick={() => (draft ? send() : loadMessages(conversationId))}
              >
                Retry
              </Button>
            </div>
          )}
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-3xl shrink-0 px-3 pb-3 pt-2 sm:px-6 sm:pb-5">
        {showJump && (
          <button
            aria-label="Jump to latest"
            onClick={jump}
            className="absolute -top-11 left-1/2 -translate-x-1/2 rounded-full border border-line bg-surface p-2 shadow-md"
          >
            <ArrowDown size={17} />
          </button>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
          className="flex items-end gap-2 rounded-[26px] border border-line-strong bg-surface p-2 shadow-sm focus-within:border-primary"
        >
          <textarea
            ref={editor}
            value={draft}
            aria-label="Message BidQuiver"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!messagesLoading) send();
              }
            }}
            rows={1}
            maxLength={2000}
            readOnly={sending}
            placeholder="Ask BidQuiver…"
            className="max-h-[25dvh] min-h-10 min-w-0 flex-1 resize-none border-0 bg-transparent px-3 py-2 text-base leading-6 text-fg outline-none placeholder:text-fg-subtle focus:ring-0"
          />
          {sending ? (
            <button
              type="button"
              aria-label="Stop response"
              className="grid h-10 w-10 place-items-center rounded-full bg-fg text-bg"
              onClick={() => abortRef.current?.abort()}
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              aria-label="Send message"
              disabled={!draft.trim() || messagesLoading}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-solid text-on-primary disabled:bg-surface-muted disabled:text-fg-subtle"
            >
              <ArrowUp size={20} />
            </button>
          )}
        </form>
        <p className="mt-2 text-center text-[11px] text-fg-subtle">
          Check important details against the original documents.
        </p>
      </div>
    </div>
  );
}
