import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FileStack, FolderOpen, Search, StickyNote } from 'lucide-react';
import { ADMIN_NAV, WORKSPACE_NAV } from '../../config/nav.js';
import { useAuth } from '../../hooks/useAuth.js';
import api from '../../services/api.js';
import { cn } from '../../utils/cn.js';

/**
 * Workspace command palette. Only searches what the API can answer
 * (the user's tenders and documents) plus real navigation destinations.
 */
export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ tenders: [], documents: [], notes: [] });
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);

  const destinations = useMemo(
    () => [...WORKSPACE_NAV, ...(isAdmin ? ADMIN_NAV : [])],
    [isAdmin]
  );

  const filteredDestinations = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return destinations.slice(0, 6);
    return destinations.filter((item) => item.label.toLowerCase().includes(term)).slice(0, 6);
  }, [destinations, query]);

  const rows = useMemo(
    () => [
      ...filteredDestinations.map((item) => ({
        kind: 'page',
        key: `page-${item.to}`,
        label: item.label,
        hint: 'Go to',
        icon: item.icon,
        to: item.to,
      })),
      ...results.tenders.map((tender) => ({
        kind: 'tender',
        key: `tender-${tender.id}`,
        label: tender.title,
        hint: tender.referenceNumber || tender.buyer || 'Tender',
        icon: FileStack,
        to: `/tenders/${tender.id}`,
      })),
      ...results.documents.map((document) => ({
        kind: 'document',
        key: `document-${document.id}`,
        label: document.originalName,
        hint: document.tender?.title || 'Company knowledge',
        icon: FolderOpen,
        to: `/documents/${document.id}`,
      })),
      ...results.notes.map((note) => ({
        kind: 'note',
        key: `note-${note.id}`,
        label: note.title || 'Untitled note',
        hint: note.tags?.length ? note.tags.join(', ') : 'Personal note',
        icon: StickyNote,
        to: `/notes?note=${note.id}`,
      })),
    ],
    [filteredDestinations, results]
  );

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setResults({ tenders: [], documents: [], notes: [] });
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const term = query.trim();
    if (term.length < 2) {
      setResults({ tenders: [], documents: [], notes: [] });
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
                  const [tenderResponse, documentResponse, noteResponse] = await Promise.all([
          api.get('/tenders', { params: { search: term, limit: 4 } }),
          api.get('/documents', { params: { search: term, limit: 4 } }),
          api.get('/notes', { params: { search: term, limit: 4 } }),
        ]);
        if (cancelled) return;
        setResults({
          tenders: tenderResponse.data?.items || [],
          documents: documentResponse.data?.items || [],
          notes: noteResponse.data?.items || [],
        });
      } catch {
        if (!cancelled) setResults({ tenders: [], documents: [], notes: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, open]);

  useEffect(() => {
    setActive(0);
  }, [rows.length]);

  if (!open) return null;

  const go = (row) => {
    if (!row) return;
    onClose?.();
    navigate(row.to);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose?.();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (rows.length ? (current + 1) % rows.length : 0));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (rows.length ? (current - 1 + rows.length) % rows.length : 0));
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      go(rows[active]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]">
      <button
        type="button"
        aria-label="Close search"
        tabIndex={-1}
        className="absolute inset-0 animate-fade-in bg-[#0B1220]/55"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search workspace"
        onKeyDown={onKeyDown}
        className="relative w-full max-w-xl animate-slide-up overflow-hidden rounded-2xl border border-line-strong bg-surface-elevated shadow-xl"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={17} className="shrink-0 text-fg-subtle" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tenders, documents, notes or pages…"
            aria-label="Search query"
            className="h-12 w-full bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-line bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-fg-subtle sm:block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2" role="listbox" aria-label="Search results">
          {rows.length ? (
            rows.map((row, index) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.key}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(row)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition',
                    index === active ? 'bg-primary-soft' : 'hover:bg-bg-subtle'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
                      index === active
                        ? 'border-primary/20 bg-surface text-primary'
                        : 'border-line bg-surface text-fg-subtle'
                    )}
                  >
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-label font-medium text-fg">{row.label}</span>
                    <span className="block truncate text-[11px] text-fg-subtle">{row.hint}</span>
                  </span>
                  <ArrowRight
                    size={14}
                    className={cn('shrink-0', index === active ? 'text-primary' : 'text-fg-subtle/50')}
                    aria-hidden="true"
                  />
                </button>
              );
            })
          ) : (
            <p className="px-3 py-6 text-center text-caption text-fg-muted">
              {query.trim().length >= 2
                ? loading
                  ? 'Searching…'
                  : 'No tenders, documents or notes match that search.'
                : 'Type at least two characters to search tenders, documents and notes.'}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-muted px-4 py-2 text-[11px] text-fg-subtle">
          <span>↑ ↓ to navigate · Enter to open · Esc to close</span>
          {loading && <span role="status">Searching…</span>}
        </div>
      </div>
    </div>
  );
}
