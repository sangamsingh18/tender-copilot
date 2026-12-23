import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  Copy,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  StickyNote,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { SearchInput, Select } from '../components/ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import api from '../services/api.js';
import { apiErrorMessage } from '../utils/api-error.js';
import { cn } from '../utils/cn.js';
import { formatDateTime, timeAgo } from '../utils/format.js';

const NOTE_COLORS = {
  ice: { label: 'Ice blue', bg: '#E0F2FE', bar: '#0284C7', darkBg: 'rgba(56,189,248,0.14)' },
  yellow: { label: 'Soft yellow', bg: '#FEF3C7', bar: '#F59E0B', darkBg: 'rgba(245,158,11,0.14)' },
  mint: { label: 'Mint green', bg: '#D1FAE5', bar: '#10B981', darkBg: 'rgba(16,185,129,0.14)' },
  lavender: { label: 'Lavender', bg: '#EDE9FE', bar: '#8B5CF6', darkBg: 'rgba(139,92,246,0.16)' },
  red: { label: 'Soft red', bg: '#FEE2E2', bar: '#EF4444', darkBg: 'rgba(239,68,68,0.14)' },
  titanium: { label: 'Titanium gray', bg: '#E2E8F0', bar: '#64748B', darkBg: 'rgba(148,163,184,0.14)' },
};

const PRIORITIES = [
  { value: 'none', label: 'No priority' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const PRIORITY_TONE = {
  none: 'neutral',
  low: 'info',
  medium: 'primary',
  high: 'warning',
  urgent: 'danger',
};

const VIEWS = [
  { key: 'active', label: 'Notes' },
  { key: 'archived', label: 'Archived' },
  { key: 'trash', label: 'Trash' },
];

function stripHtml(html) {
  return String(html || '')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6])[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function noteColorStyle(color) {
  const entry = NOTE_COLORS[color] || NOTE_COLORS.ice;
  return {
    '--note-bg': entry.bg,
    '--note-bar': entry.bar,
    '--note-dark-bg': entry.darkBg,
  };
}

function noteToDraft(note) {
  return {
    id: note.id,
    title: note.title || '',
    contentHtml: note.contentHtml || '',
    color: note.color || 'ice',
    priority: note.priority || 'none',
    category: note.category || '',
    tags: (note.tags || []).join(', '),
    checklist: (note.checklist || []).map((item) => ({ ...item })),
    linkedTender: note.linkedTender?.id || '',
    pinned: Boolean(note.pinned),
    archived: Boolean(note.archived),
    deletedAt: note.deletedAt,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

function draftToPayload(draft) {
  return {
    title: draft.title,
    contentHtml: draft.contentHtml,
    color: draft.color,
    priority: draft.priority,
    category: draft.category,
    tags: draft.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    checklist: draft.checklist.map((item) => ({ id: item.id, text: item.text, done: Boolean(item.done) })),
    linkedTender: draft.linkedTender || null,
  };
}

function ToolbarButton({ label, icon: Icon, onClick }) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-md p-1.5 text-fg-muted transition hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Icon size={15} aria-hidden="true" />
    </button>
  );
}

export default function NotesPage() {
  const { push } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState('active');
  const [layout, setLayout] = useState('grid');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [sort, setSort] = useState('updatedAt');

  const [notes, setNotes] = useState([]);
  const [counts, setCounts] = useState({ total: 0, active: 0, archived: 0, pinned: 0, trash: 0 });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved
  const [saveError, setSaveError] = useState('');
  const [creating, setCreating] = useState(false);
  const [tenders, setTenders] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editorKey, setEditorKey] = useState(0);

  const editorRef = useRef(null);
  const draftRef = useRef(null);
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef(null);

  draftRef.current = draft;
  dirtyRef.current = dirty;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    api
      .get('/tenders', { params: { limit: 100 } })
      .then((response) => setTenders(response.data?.items || []))
      .catch(() => setTenders([]));
  }, []);

  const loadNotes = useCallback(async () => {
    setListError('');
    setLoading(true);
    try {
      const params = { sort, limit: 200 };
      if (view === 'active') params.archived = 'false';
      if (view === 'archived') params.archived = 'true';
      if (view === 'trash') params.trash = 'true';
      if (debouncedSearch) params.search = debouncedSearch;
      if (colorFilter) params.color = colorFilter;
      if (priorityFilter) params.priority = priorityFilter;
      const { data } = await api.get('/notes', { params });
      setNotes(data.items || []);
      setCounts(data.counts || { total: 0, active: 0, archived: 0, pinned: 0, trash: 0 });
    } catch (err) {
      setListError(apiErrorMessage(err, 'Could not load notes.'));
    } finally {
      setLoading(false);
    }
  }, [view, sort, debouncedSearch, colorFilter, priorityFilter]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  // Hydrate selected note from URL.
  useEffect(() => {
    const noteId = searchParams.get('note');
    if (!noteId) return;
    if (draftRef.current?.id === noteId) return;
    api
      .get(`/notes/${noteId}`)
      .then(({ data }) => {
        setDraft(noteToDraft(data.note));
        setDirty(false);
        setSaveError('');
        setEditorKey((value) => value + 1);
      })
      .catch(() => {
        setSearchParams(view === 'active' ? {} : { view }, { replace: true });
      });
  }, [searchParams, setSearchParams, view]);

  // Create a blank note when arriving with ?new=1.
  useEffect(() => {
    if (searchParams.get('new') !== '1' || creating) return;
    createNote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Sync the contentEditable body when a different note opens.
  useEffect(() => {
    if (editorRef.current && draft) {
      editorRef.current.innerHTML = draft.contentHtml || '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorKey, draft?.id]);

  const saveDraft = useCallback(
    async (draftOverride) => {
      const current = draftOverride || draftRef.current;
      if (!current?.id) return;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      setSaveState('saving');
      setSaveError('');
      try {
        const { data } = await api.patch(`/notes/${current.id}`, draftToPayload(current));
        const saved = data.note;
        setNotes((list) => list.map((item) => (item.id === saved.id ? { ...item, ...saved } : item)));
        setDraft((existing) =>
          existing && existing.id === saved.id
            ? { ...existing, updatedAt: saved.updatedAt, createdAt: saved.createdAt }
            : existing
        );
        if (draftRef.current?.id === saved.id) setDirty(false);
        setSaveState('saved');
      } catch (err) {
        setSaveState('idle');
        setSaveError(apiErrorMessage(err, 'Could not save this note.'));
      }
    },
    []
  );

  // Autosave with a short debounce.
  useEffect(() => {
    if (!draft || !dirty) return undefined;
    saveTimerRef.current = window.setTimeout(() => saveDraft(), 900);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [draft, dirty, saveDraft]);

  const flushBeforeSwitch = useCallback(async () => {
    if (dirtyRef.current && draftRef.current) {
      await saveDraft(draftRef.current);
    }
  }, [saveDraft]);

  const openNote = async (note) => {
    if (draft?.id === note.id) return;
    await flushBeforeSwitch();
    if (view === 'trash' || note.deletedAt) {
      // Still allow viewing trashed notes read-only via direct fetch on other views.
      setDraft(noteToDraft(note));
      setDirty(false);
      setEditorKey((value) => value + 1);
      setSearchParams({ note: note.id }, { replace: true });
      return;
    }
    setDraft(noteToDraft(note));
    setDirty(false);
    setSaveError('');
    setSaveState('idle');
    setEditorKey((value) => value + 1);
    setSearchParams({ note: note.id }, { replace: true });
  };

  const closeEditor = async () => {
    await flushBeforeSwitch();
    setDraft(null);
    setDirty(false);
    const next = new URLSearchParams(searchParams);
    next.delete('note');
    next.delete('new');
    setSearchParams(next, { replace: true });
  };

  const createNote = async () => {
    if (creating) return;
    setCreating(true);
    try {
      await flushBeforeSwitch();
      const { data } = await api.post('/notes', {
        title: 'Untitled note',
        contentHtml: '',
        color: 'ice',
        priority: 'none',
      });
      const note = data.note;
      setNotes((list) => [note, ...list]);
      setCounts((current) => ({ ...current, total: current.total + 1, active: current.active + 1 }));
      setDraft(noteToDraft(note));
      setDirty(false);
      setSaveState('idle');
      setEditorKey((value) => value + 1);
      setView('active');
      setSearchParams({ note: note.id }, { replace: true });
      push({ tone: 'success', title: 'Note created' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not create note', description: apiErrorMessage(err, 'Try again.') });
    } finally {
      setCreating(false);
    }
  };

  const updateDraft = (patch) => {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setDirty(true);
    setSaveState('idle');
  };

  const exec = (command, value) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (editorRef.current) {
      updateDraft({ contentHtml: editorRef.current.innerHTML });
    }
  };

  const insertLink = () => {
    const url = window.prompt('Link URL (https:// or mailto:)');
    if (!url) return;
    if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) {
      push({ tone: 'warning', title: 'Links must start with https:// or mailto:' });
      return;
    }
    exec('createLink', url.trim());
  };

  const duplicateNote = async () => {
    if (!draft) return;
    await flushBeforeSwitch();
    try {
      const { data } = await api.post(`/notes/${draft.id}/duplicate`);
      const note = data.note;
      setNotes((list) => [note, ...list]);
      setDraft(noteToDraft(note));
      setDirty(false);
      setEditorKey((value) => value + 1);
      setSearchParams({ note: note.id }, { replace: true });
      push({ tone: 'success', title: 'Note duplicated' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not duplicate note', description: apiErrorMessage(err, 'Try again.') });
    }
  };

  const togglePinned = async () => {
    if (!draft) return;
    const nextPinned = !draft.pinned;
    updateDraft({ pinned: nextPinned });
    try {
      await api.patch(`/notes/${draft.id}`, { pinned: nextPinned });
      setNotes((list) => list.map((item) => (item.id === draft.id ? { ...item, pinned: nextPinned } : item)));
      setCounts((current) => ({ ...current, pinned: Math.max(0, current.pinned + (nextPinned ? 1 : -1)) }));
    } catch (err) {
      updateDraft({ pinned: !nextPinned });
      push({ tone: 'error', title: 'Could not update pin', description: apiErrorMessage(err, 'Try again.') });
    }
  };

  const toggleArchived = async () => {
    if (!draft) return;
    await flushBeforeSwitch();
    const nextArchived = !draft.archived;
    try {
      await api.patch(`/notes/${draft.id}`, { archived: nextArchived });
      push({ tone: 'success', title: nextArchived ? 'Note archived' : 'Note restored from archive' });
      setDraft((current) => (current ? { ...current, archived: nextArchived } : current));
      setNotes((list) => list.filter((item) => item.id !== draft.id));
      setCounts((current) => ({
        ...current,
        archived: Math.max(0, current.archived + (nextArchived ? 1 : -1)),
        active: Math.max(0, current.active + (nextArchived ? -1 : 1)),
      }));
      setDraft(null);
      const next = new URLSearchParams(searchParams);
      next.delete('note');
      setSearchParams(next, { replace: true });
    } catch (err) {
      push({ tone: 'error', title: 'Could not update note', description: apiErrorMessage(err, 'Try again.') });
    }
  };

  const moveToTrash = async () => {
    if (!draft) return;
    try {
      await api.delete(`/notes/${draft.id}`);
      setCounts((current) => ({
        ...current,
        total: Math.max(0, current.total - 1),
        active: Math.max(0, current.active - (draft.archived ? 0 : 1)),
        archived: Math.max(0, current.archived - (draft.archived ? 1 : 0)),
        trash: current.trash + 1,
      }));
      setNotes((list) => list.filter((item) => item.id !== draft.id));
      setDraft(null);
      setDirty(false);
      const next = new URLSearchParams(searchParams);
      next.delete('note');
      setSearchParams(next, { replace: true });
      push({ tone: 'success', title: 'Note moved to trash', description: 'You can restore it from the Trash view.' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not delete note', description: apiErrorMessage(err, 'Try again.') });
    }
  };

  const restoreNote = async (noteId) => {
    try {
      await api.post(`/notes/${noteId}/restore`);
      setNotes((list) => list.filter((item) => item.id !== noteId));
      setCounts((current) => ({
        ...current,
        trash: Math.max(0, current.trash - 1),
        total: current.total + 1,
        active: current.active + 1,
      }));
      if (draft?.id === noteId) {
        setDraft(null);
        const next = new URLSearchParams(searchParams);
        next.delete('note');
        setSearchParams(next, { replace: true });
      }
      push({ tone: 'success', title: 'Note restored' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not restore note', description: apiErrorMessage(err, 'Try again.') });
    }
  };

  const deleteForever = async () => {
    const noteId = confirmDelete;
    if (!noteId) return;
    try {
      await api.delete(`/notes/${noteId}`, { params: { permanent: 'true' } });
      setNotes((list) => list.filter((item) => item.id !== noteId));
      setCounts((current) => ({ ...current, trash: Math.max(0, current.trash - 1) }));
      if (draft?.id === noteId) {
        setDraft(null);
        const next = new URLSearchParams(searchParams);
        next.delete('note');
        setSearchParams(next, { replace: true });
      }
      push({ tone: 'success', title: 'Note deleted permanently' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not delete note', description: apiErrorMessage(err, 'Try again.') });
    } finally {
      setConfirmDelete(null);
    }
  };

  const switchView = async (nextView) => {
    await flushBeforeSwitch();
    setView(nextView);
    setDraft(null);
    setDirty(false);
    const next = new URLSearchParams();
    if (nextView !== 'active') next.set('view', nextView);
    setSearchParams(next, { replace: true });
  };

  const addChecklistItem = () => {
    updateDraft({
      checklist: [...draft.checklist, { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, text: '', done: false }],
    });
  };

  const updateChecklist = (id, patch) => {
    updateDraft({
      checklist: draft.checklist.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  const removeChecklistItem = (id) => {
    updateDraft({ checklist: draft.checklist.filter((item) => item.id !== id) });
  };

  const wordCount = useMemo(() => {
    if (!draft) return 0;
    const text = stripHtml(draft.contentHtml);
    return text ? text.split(/\s+/).filter(Boolean).length : 0;
  }, [draft?.contentHtml]);

  const pinnedNotes = notes.filter((note) => note.pinned && view === 'active' && !note.deletedAt);
  const otherNotes = notes.filter((note) => !(note.pinned && view === 'active' && !note.deletedAt));
  const readOnly = Boolean(draft?.deletedAt);

  const renderCard = (note) => {
    const entry = NOTE_COLORS[note.color] || NOTE_COLORS.ice;
    const isSelected = draft?.id === note.id;
    const progress = note.checklist?.length
      ? Math.round((note.checklist.filter((item) => item.done).length / note.checklist.length) * 100)
      : null;
    const preview = stripHtml(note.contentHtml || note.contentText || '').slice(0, 180);
    const card = (
      <article
        style={noteColorStyle(note.color)}
        className={cn(
          'group relative overflow-hidden rounded-xl border bg-surface p-4 transition-[border-color,box-shadow,transform] duration-200',
          isSelected ? 'border-primary ring-2 ring-primary/25' : 'border-line hover:border-line-strong hover:shadow-md'
        )}
      >
        <span
          className="absolute inset-y-0 left-0 w-1"
          style={{ backgroundColor: entry.bar }}
          aria-hidden="true"
        />
        <span
          className="absolute inset-0 opacity-[0.07] dark:opacity-0"
          style={{ background: `linear-gradient(135deg, ${entry.bg}, transparent 65%)` }}
          aria-hidden="true"
        />
        <div className="relative pl-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 flex-1 text-label font-semibold leading-snug text-fg line-clamp-2-safe">{note.title || 'Untitled note'}</h3>
            {note.pinned && <Pin size={13} className="mt-0.5 shrink-0 text-primary" aria-label="Pinned" />}
          </div>
          {preview && <p className="mt-1.5 text-caption leading-relaxed text-fg-muted line-clamp-2-safe">{preview}</p>}
          {(note.tags?.length > 0 || note.priority !== 'none') && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {note.priority !== 'none' && <Badge tone={PRIORITY_TONE[note.priority] || 'neutral'}>{note.priority}</Badge>}
              {(note.tags || []).slice(0, 3).map((tag) => (
                <span key={tag} className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] text-fg-muted">#{tag}</span>
              ))}
            </div>
          )}
          {progress !== null && (
            <div className="mt-2.5 flex items-center gap-2 text-[10px] text-fg-subtle">
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-muted">
                <span className="block h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: entry.bar }} />
              </span>
              <span className="tabular">{progress}% checklist</span>
            </div>
          )}
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px] text-fg-subtle">
            <span>{timeAgo(note.updatedAt)}</span>
            {note.linkedTender?.title && <span className="truncate text-primary">↗ {note.linkedTender.title}</span>}
          </div>
        </div>
      </article>
    );

    if (view === 'trash') {
      return (
        <div key={note.id} className="space-y-1.5">
          <button type="button" onClick={() => openNote(note)} className="block w-full text-left focus-visible:outline-none">
            {card}
          </button>
          <div className="flex gap-2">
            <Button variant="secondary" size="xs" icon={RotateCcw} onClick={() => restoreNote(note.id)}>
              Restore
            </Button>
            <Button variant="danger-ghost" size="xs" icon={Trash2} onClick={() => setConfirmDelete(note.id)}>
              Delete forever
            </Button>
          </div>
        </div>
      );
    }
    return (
      <button key={note.id} type="button" onClick={() => openNote(note)} className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg rounded-xl">
        {card}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Productivity"
        title="Personal notes"
        description="Private working notes for tenders, bids and daily tasks. Autosaved to your account."
        action={
          <Button onClick={createNote} loading={creating} icon={Plus}>
            New note
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[23rem_minmax(0,1fr)]">
        {/* Notes list */}
        <div className={cn('min-w-0 space-y-4', draft && 'hidden lg:block')}>
          <div className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center gap-1 rounded-lg border border-line bg-surface-muted p-1" role="tablist" aria-label="Note views">
              {VIEWS.map((item) => {
                const count = item.key === 'active' ? counts.active : item.key === 'archived' ? counts.archived : counts.trash;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={view === item.key}
                    onClick={() => switchView(item.key)}
                    className={cn(
                      'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-caption font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      view === item.key ? 'bg-surface text-fg shadow-xs ring-1 ring-line' : 'text-fg-muted hover:text-fg'
                    )}
                  >
                    {item.label}
                    <span className="rounded-full bg-surface-muted px-1.5 text-[10px] tabular text-fg-subtle">{count ?? 0}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3">
              <SearchInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onClear={() => setSearch('')}
                placeholder="Search notes, tags, content…"
                aria-label="Search notes"
              />
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <Select value={colorFilter} onChange={(event) => setColorFilter(event.target.value)} aria-label="Filter by color">
                <option value="">All colors</option>
                {Object.entries(NOTE_COLORS).map(([key, entry]) => (
                  <option key={key} value={key}>{entry.label}</option>
                ))}
              </Select>
              <Select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} aria-label="Filter by priority">
                <option value="">All priorities</option>
                {PRIORITIES.filter((item) => item.value !== 'none').map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </Select>
              <Select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort notes">
                <option value="updatedAt">Recently updated</option>
                <option value="createdAt">Recently created</option>
                <option value="title">Title A–Z</option>
                <option value="priority">Priority</option>
              </Select>
              <div className="flex rounded-md border border-line bg-surface-muted p-0.5" role="group" aria-label="Layout">
                <button
                  type="button"
                  onClick={() => setLayout('grid')}
                  aria-pressed={layout === 'grid'}
                  className={cn('flex-1 rounded px-2 py-1.5 text-caption font-medium transition', layout === 'grid' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted')}
                >
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('list')}
                  aria-pressed={layout === 'list'}
                  className={cn('flex-1 rounded px-2 py-1.5 text-caption font-medium transition', layout === 'list' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted')}
                >
                  List
                </button>
              </div>
            </div>
          </div>

          {listError && <ErrorAlert message={listError} onRetry={loadNotes} />}

          {loading ? (
            <div className="rounded-xl border border-line bg-surface">
              <LoadingState label="Loading notes…" rows={4} />
            </div>
          ) : !notes.length ? (
            <div className="rounded-xl border border-line bg-surface">
              <EmptyState
                icon={StickyNote}
                title={debouncedSearch || colorFilter || priorityFilter ? 'No notes match these filters' : view === 'trash' ? 'Trash is empty' : view === 'archived' ? 'No archived notes' : 'No notes yet'}
                description={
                  view === 'trash'
                    ? 'Deleted notes stay here until you restore or permanently remove them.'
                    : 'Create a note to capture clarifications, review comments, deadlines and bid tasks.'
                }
                action={view === 'active' ? <Button onClick={createNote} icon={Plus}>Create a note</Button> : null}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {pinnedNotes.length > 0 && (
                <section aria-label="Pinned notes">
                  <p className="mb-2 flex items-center gap-1.5 px-0.5 text-caption font-semibold uppercase tracking-[0.12em] text-fg-subtle">
                    <Pin size={12} aria-hidden="true" /> Pinned
                  </p>
                  <div className={cn(layout === 'grid' ? 'grid gap-2.5' : 'space-y-2.5')}>
                    {pinnedNotes.map(renderCard)}
                  </div>
                </section>
              )}
              {otherNotes.length > 0 && (
                <section aria-label={pinnedNotes.length ? 'Other notes' : 'Notes'}>
                  {pinnedNotes.length > 0 && (
                    <p className="mb-2 px-0.5 text-caption font-semibold uppercase tracking-[0.12em] text-fg-subtle">Notes</p>
                  )}
                  <div className={cn(layout === 'grid' ? 'grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2' : 'space-y-2.5')}>
                    {otherNotes.map(renderCard)}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Editor */}
        <div className={cn('min-w-0', !draft && 'hidden lg:block')}>
          {!draft ? (
            <div className="sticky top-20 rounded-xl border border-dashed border-line bg-surface/70">
              <EmptyState
                icon={Pencil}
                title="Select a note or create a new one"
                description="Notes support rich text, checklists, tags, categories, priorities, color labels, tender links and autosave."
                action={<Button onClick={createNote} icon={Plus}>New note</Button>}
              />
            </div>
          ) : (
            <article
              className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs"
              style={noteColorStyle(draft.color)}
              aria-label="Note editor"
            >
              <div className="h-1.5 w-full" style={{ backgroundColor: NOTE_COLORS[draft.color]?.bar || NOTE_COLORS.ice.bar }} aria-hidden="true" />

              {/* Editor header */}
              <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
                <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={closeEditor} className="lg:hidden">
                  Notes
                </Button>
                <p className="text-caption text-fg-subtle" role="status" aria-live="polite">
                  {saveError ? (
                    <span className="text-danger">{saveError}</span>
                  ) : saveState === 'saving' ? (
                    <span className="inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" aria-hidden="true" /> Saving…</span>
                  ) : saveState === 'saved' ? (
                    <span className="inline-flex items-center gap-1.5 text-success"><Check size={12} aria-hidden="true" /> Saved</span>
                  ) : dirty ? (
                    'Unsaved changes'
                  ) : readOnly ? (
                    'In trash — read only'
                  ) : (
                    `Updated ${timeAgo(draft.updatedAt)}`
                  )}
                </p>
                <span className="ml-auto flex flex-wrap items-center gap-1">
                  {!readOnly && (
                    <>
                      <Button variant="ghost" size="sm" icon={draft.pinned ? PinOff : Pin} onClick={togglePinned} aria-label={draft.pinned ? 'Unpin note' : 'Pin note'}>
                        {draft.pinned ? 'Unpin' : 'Pin'}
                      </Button>
                      <Button variant="ghost" size="sm" icon={Copy} onClick={duplicateNote} aria-label="Duplicate note">
                        Duplicate
                      </Button>
                      <Button variant="ghost" size="sm" icon={draft.archived ? ArchiveRestore : Archive} onClick={toggleArchived}>
                        {draft.archived ? 'Unarchive' : 'Archive'}
                      </Button>
                      <Button variant="ghost" size="sm" icon={Save} onClick={() => saveDraft()} disabled={!dirty} aria-label="Save note now">
                        Save
                      </Button>
                      <Button variant="danger-ghost" size="sm" icon={Trash2} onClick={moveToTrash} aria-label="Move note to trash">
                        Delete
                      </Button>
                    </>
                  )}
                  {readOnly && (
                    <>
                      <Button variant="secondary" size="sm" icon={RotateCcw} onClick={() => restoreNote(draft.id)}>
                        Restore
                      </Button>
                      <Button variant="danger-ghost" size="sm" icon={Trash2} onClick={() => setConfirmDelete(draft.id)}>
                        Delete forever
                      </Button>
                    </>
                  )}
                </span>
              </div>

              {/* Title + metadata */}
              <div className="space-y-4 px-4 pt-5 sm:px-6">
                <input
                  type="text"
                  value={draft.title}
                  onChange={(event) => updateDraft({ title: event.target.value })}
                  onBlur={() => flushBeforeSwitch()}
                  readOnly={readOnly}
                  maxLength={200}
                  aria-label="Note title"
                  placeholder="Note title"
                  className="w-full bg-transparent font-heading text-2xl font-bold tracking-[-0.02em] text-fg placeholder:text-fg-subtle/70 focus:outline-none"
                />

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label htmlFor="note-color" className="mb-1 block text-caption font-medium text-fg-muted">Color</label>
                    <div id="note-color" className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Note accent color">
                      {Object.entries(NOTE_COLORS).map(([key, entry]) => (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={draft.color === key}
                          aria-label={entry.label}
                          title={entry.label}
                          disabled={readOnly}
                          onClick={() => updateDraft({ color: key })}
                          className={cn(
                            'h-7 w-7 rounded-full border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60',
                            draft.color === key ? 'border-fg scale-110' : 'border-transparent'
                          )}
                          style={{ backgroundColor: entry.bar }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="note-priority" className="mb-1 block text-caption font-medium text-fg-muted">Priority</label>
                    <Select
                      id="note-priority"
                      value={draft.priority}
                      disabled={readOnly}
                      onChange={(event) => updateDraft({ priority: event.target.value })}
                    >
                      {PRIORITIES.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="note-category" className="mb-1 block text-caption font-medium text-fg-muted">Category</label>
                    <input
                      id="note-category"
                      type="text"
                      value={draft.category}
                      readOnly={readOnly}
                      onChange={(event) => updateDraft({ category: event.target.value })}
                      placeholder="e.g. Clarifications"
                      maxLength={60}
                      className="field-base !py-1.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="note-tender" className="mb-1 block text-caption font-medium text-fg-muted">Linked tender</label>
                    <Select
                      id="note-tender"
                      value={draft.linkedTender}
                      disabled={readOnly}
                      onChange={(event) => updateDraft({ linkedTender: event.target.value })}
                    >
                      <option value="">None</option>
                      {tenders.map((tender) => (
                        <option key={tender.id} value={tender.id}>{tender.title}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <label htmlFor="note-tags" className="mb-1 block text-caption font-medium text-fg-muted">Tags</label>
                  <input
                    id="note-tags"
                    type="text"
                    value={draft.tags}
                    readOnly={readOnly}
                    onChange={(event) => updateDraft({ tags: event.target.value })}
                    placeholder="Comma separated, e.g. clarification, pricing, deadline"
                    className="field-base !py-1.5"
                  />
                </div>
              </div>

              {/* Rich text toolbar + editor */}
              <div className="mt-4 px-4 sm:px-6">
                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-0.5 rounded-t-lg border border-b-0 border-line bg-surface-muted/70 px-1.5 py-1" role="toolbar" aria-label="Formatting">
                    <ToolbarButton label="Undo" icon={Undo2} onClick={() => exec('undo')} />
                    <ToolbarButton label="Redo" icon={Redo2} onClick={() => exec('redo')} />
                    <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
                    <ToolbarButton label="Heading 2" icon={Heading2} onClick={() => exec('formatBlock', 'h2')} />
                    <ToolbarButton label="Heading 3" icon={Heading3} onClick={() => exec('formatBlock', 'h3')} />
                    <ToolbarButton label="Paragraph" icon={Pencil} onClick={() => exec('formatBlock', 'p')} />
                    <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
                    <ToolbarButton label="Bold" icon={Bold} onClick={() => exec('bold')} />
                    <ToolbarButton label="Italic" icon={Italic} onClick={() => exec('italic')} />
                    <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
                    <ToolbarButton label="Bullet list" icon={List} onClick={() => exec('insertUnorderedList')} />
                    <ToolbarButton label="Numbered list" icon={ListOrdered} onClick={() => exec('insertOrderedList')} />
                    <ToolbarButton label="Insert link" icon={Link2} onClick={insertLink} />
                  </div>
                )}
                <div
                  ref={editorRef}
                  contentEditable={!readOnly}
                  suppressContentEditableWarning
                  role="textbox"
                  aria-multiline="true"
                  aria-label="Note content"
                  data-placeholder="Start writing… Use the toolbar for headings, lists, links and emphasis."
                  onInput={(event) => updateDraft({ contentHtml: event.currentTarget.innerHTML })}
                  onBlur={() => flushBeforeSwitch()}
                  className={cn(
                    'notes-prose notes-editor min-h-[16rem] rounded-b-lg border border-line bg-surface px-4 py-3 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25',
                    readOnly && 'rounded-lg bg-surface-muted/50'
                  )}
                />
              </div>

              {/* Checklist */}
              <div className="mt-5 px-4 sm:px-6">
                <div className="rounded-xl border border-line bg-surface-muted/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-label font-semibold text-fg">
                      <CheckSquare size={15} className="text-primary" aria-hidden="true" /> Checklist
                      {draft.checklist.length > 0 && (
                        <span className="text-caption font-normal text-fg-subtle">
                          {draft.checklist.filter((item) => item.done).length}/{draft.checklist.length} done
                        </span>
                      )}
                    </p>
                    {!readOnly && (
                      <Button variant="secondary" size="xs" icon={Plus} onClick={addChecklistItem}>
                        Add item
                      </Button>
                    )}
                  </div>
                  {draft.checklist.length === 0 ? (
                    <p className="mt-2 text-caption text-fg-subtle">No checklist items. Add steps, questions or review points.</p>
                  ) : (
                    <ul className="mt-3 space-y-1.5">
                      {draft.checklist.map((item) => (
                        <li key={item.id} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(item.done)}
                            disabled={readOnly}
                            onChange={(event) => updateChecklist(item.id, { done: event.target.checked })}
                            aria-label={`Mark "${item.text || 'item'}" complete`}
                            className="h-4 w-4 shrink-0 rounded border-line-strong accent-primary"
                          />
                          <input
                            type="text"
                            value={item.text}
                            readOnly={readOnly}
                            onChange={(event) => updateChecklist(item.id, { text: event.target.value })}
                            placeholder="Checklist item"
                            maxLength={500}
                            className={cn(
                              'min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 py-1 text-sm text-fg focus:border-line focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20',
                              item.done && 'text-fg-subtle line-through'
                            )}
                          />
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => removeChecklistItem(item.id)}
                              aria-label="Remove checklist item"
                              className="rounded p-1 text-fg-subtle transition hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Footer metadata */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-muted/40 px-4 py-3 text-caption text-fg-subtle sm:px-6">
                <span className="tabular">{wordCount} words</span>
                <span>Created {formatDateTime(draft.createdAt)} · Modified {formatDateTime(draft.updatedAt)}</span>
              </div>
            </article>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={deleteForever}
        title="Delete this note permanently?"
        description="This action cannot be undone. The note and its checklist will be removed from your account."
        confirmLabel="Delete forever"
      />
    </div>
  );
}
