import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bold,
  Eye,
  Heading2,
  Italic,
  List,
  Pencil,
  RefreshCw,
  Save,
} from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import { Field, Textarea } from '../ui/Field.jsx';
import { useToast } from '../ui/Toast.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatDateTime } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

const VERIFICATION_META = {
  verified: { label: 'Verified', tone: 'success' },
  partially_verified: { label: 'Partly verified', tone: 'warning' },
  unverified: { label: 'Unverified', tone: 'neutral' },
  missing_information: { label: 'Missing information', tone: 'danger' },
};

export function verificationMeta(status) {
  return VERIFICATION_META[status] || VERIFICATION_META.unverified;
}

/** Minimal, safe Markdown renderer for the preview pane (no HTML injection). */
function InlineText({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={index} className="font-semibold text-fg">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={index}>{part}</span>
        )
      )}
    </>
  );
}

function MarkdownPreview({ content }) {
  const blocks = useMemo(() => String(content || '').split(/\n{2,}/), [content]);
  return (
    <div className="min-h-[24rem] space-y-3 overflow-y-auto rounded-lg border border-line bg-surface p-4 text-sm leading-relaxed text-fg-muted">
      {blocks.map((block, index) => {
        const lines = block.split('\n').filter((line) => line.trim());
        if (!lines.length) return null;
        if (lines.every((line) => line.trim().startsWith('- '))) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>
                  <InlineText text={line.trim().slice(2)} />
                </li>
              ))}
            </ul>
          );
        }
        if (lines[0].startsWith('#')) {
          const level = lines[0].match(/^#+/)?.[0].length || 1;
          const text = lines[0].replace(/^#+\s*/, '');
          const size = level <= 2 ? 'text-base font-semibold text-fg' : 'text-sm font-semibold text-fg';
          return (
            <p key={index} className={size}>
              <InlineText text={text} />
            </p>
          );
        }
        return (
          <p key={index}>
            <InlineText text={lines.join(' ')} />
          </p>
        );
      })}
      {!String(content || '').trim() && (
        <p className="text-caption text-fg-subtle">This section is empty.</p>
      )}
    </div>
  );
}

export default function BidSectionEditor({ section, locked, onChanged, onExportSection, exporting }) {
  const { push } = useToast();
  const [content, setContent] = useState(section.content);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [mode, setMode] = useState('write');
  const textareaRef = useRef(null);

  useEffect(() => {
    setContent(section.content);
    setNote('');
    setMode('write');
  }, [section.id, section.content]);

  const dirty = content !== section.content;
  const words = useMemo(
    () => String(content || '').trim().split(/\s+/).filter(Boolean).length,
    [content]
  );
  const verification = verificationMeta(section.verificationStatus);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const run = async (label, action, successTitle = 'Section updated') => {
    setBusy(label);
    try {
      const result = await action();
      push({ tone: 'success', title: successTitle });
      onChanged?.(result);
    } catch (err) {
      push({ tone: 'error', title: 'Could not update the section', description: apiErrorMessage(err) });
    } finally {
      setBusy('');
      setConfirm(false);
    }
  };

  const save = () =>
    run('save', async () => {
      const response = await api.patch(`/bid-sections/${section.id}`, { content, note });
      return response.data;
    });

  const regenerate = (confirmOverwrite = false) =>
    run(
      'regenerate',
      async () => {
        const response = await api.post(`/bid-sections/${section.id}/regenerate`, {
          mode: 'regenerate',
          confirmOverwrite,
        });
        if (response.data?.preservedUserEdit) {
          push({
            tone: 'info',
            title: 'Your edit was preserved',
            description: 'Regeneration would overwrite manual text. Confirm to replace it.',
          });
        }
        return response.data;
      },
      'Section regenerated'
    );

  const wrap = (before, after = before) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const selected = content.slice(start, end);
    const next = `${content.slice(0, start)}${before}${selected}${after}${content.slice(end)}`;
    setContent(next);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const prefixLines = (prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart ?? 0;
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const next = `${content.slice(0, lineStart)}${prefix}${content.slice(lineStart)}`;
    setContent(next);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b border-line px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-h3 text-fg">{section.title}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-subtle">
              <Badge tone={verification.tone}>{verification.label}</Badge>
              {section.manuallyEdited && <Badge tone="info">Edited by a person</Badge>}
              {section.reviewStatus !== 'pending' && (
                <Badge tone={section.reviewStatus === 'approved' ? 'success' : section.reviewStatus === 'rejected' ? 'danger' : 'warning'}>
                  {String(section.reviewStatus).replace(/_/g, ' ')}
                </Badge>
              )}
              <span className="tabular">{words} words</span>
              <span aria-hidden="true">·</span>
              <span className="tabular">{section.completeness}% complete</span>
              {section.editedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>edited {formatDateTime(section.editedAt)}</span>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={RefreshCw}
              loading={busy === 'regenerate'}
              disabled={locked || Boolean(busy)}
              onClick={() => (section.manuallyEdited ? setConfirm(true) : regenerate())}
            >
              Regenerate
            </Button>
            <Button
              size="sm"
              icon={Save}
              loading={busy === 'save'}
              disabled={locked || !dirty || Boolean(busy)}
              onClick={save}
            >
              Save
            </Button>
          </div>
        </div>
      </div>

      {locked && (
        <p className="border-b border-line bg-success-soft px-4 py-2 text-caption text-success">
          This bid is approved and locked. Reopen it from the review rail to edit or regenerate.
        </p>
      )}

      {dirty && !locked && (
        <p className="border-b border-line bg-warning-soft px-4 py-2 text-caption text-warning" role="status">
          Unsaved changes — save before leaving this section.
        </p>
      )}

      {section.unsupportedClaims?.length > 0 && (
        <div className="border-b border-line bg-danger-soft px-4 py-2.5 text-caption text-danger">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle size={14} aria-hidden="true" /> {section.unsupportedClaims.length} unsupported claim(s)
          </p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {section.unsupportedClaims.slice(0, 5).map((claim, index) => (
              <li key={index}>{typeof claim === 'string' ? claim : claim.text || claim.claim || JSON.stringify(claim)}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-muted px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => wrap('**')}
            disabled={locked || mode === 'preview'}
            aria-label="Bold"
            className="rounded p-1.5 text-fg-muted transition hover:bg-bg-subtle hover:text-fg disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Bold size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => wrap('_')}
            disabled={locked || mode === 'preview'}
            aria-label="Italic"
            className="rounded p-1.5 text-fg-muted transition hover:bg-bg-subtle hover:text-fg disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Italic size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => prefixLines('## ')}
            disabled={locked || mode === 'preview'}
            aria-label="Heading"
            className="rounded p-1.5 text-fg-muted transition hover:bg-bg-subtle hover:text-fg disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Heading2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => prefixLines('- ')}
            disabled={locked || mode === 'preview'}
            aria-label="Bullet list"
            className="rounded p-1.5 text-fg-muted transition hover:bg-bg-subtle hover:text-fg disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary"
          >
            <List size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-line bg-surface p-0.5" role="group" aria-label="Editor mode">
          <button
            type="button"
            onClick={() => setMode('write')}
            aria-pressed={mode === 'write'}
            className={cn(
              'inline-flex items-center gap-1 rounded px-2 py-1 text-caption transition focus-visible:ring-2 focus-visible:ring-primary',
              mode === 'write' ? 'bg-primary-soft text-primary' : 'text-fg-muted hover:text-fg'
            )}
          >
            <Pencil size={12} aria-hidden="true" /> Write
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            aria-pressed={mode === 'preview'}
            className={cn(
              'inline-flex items-center gap-1 rounded px-2 py-1 text-caption transition focus-visible:ring-2 focus-visible:ring-primary',
              mode === 'preview' ? 'bg-primary-soft text-primary' : 'text-fg-muted hover:text-fg'
            )}
          >
            <Eye size={12} aria-hidden="true" /> Preview
          </button>
        </div>
      </div>

      <div className="flex-1 px-4 py-4">
        {mode === 'write' ? (
          <Field
            label="Section content"
            htmlFor="bid-section-content"
            hint="Markdown is supported. Every claim needs an evidence reference; placeholders must be resolved before submission."
          >
            <Textarea
              id="bid-section-content"
              ref={textareaRef}
              rows={20}
              value={content}
              disabled={locked}
              onChange={(event) => setContent(event.target.value)}
              className="font-mono text-[13px] leading-relaxed"
            />
          </Field>
        ) : (
          <MarkdownPreview content={content} />
        )}

        {section.placeholders?.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-caption font-medium text-fg-muted">Placeholders:</span>
            {section.placeholders.map((placeholder) => (
              <span
                key={placeholder}
                className="rounded bg-warning-soft px-1.5 py-0.5 font-mono text-[10px] text-warning ring-1 ring-inset ring-warning/25"
              >
                {placeholder}
              </span>
            ))}
          </div>
        )}

        {section.missingInformation?.length > 0 && (
          <div className="mt-3 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-caption text-warning">
            <p className="font-medium">Information still required</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              {section.missingInformation.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-[11px] text-fg-subtle">
            {section.evidence.length} evidence reference{section.evidence.length === 1 ? '' : 's'} · section key{' '}
            <span className="font-mono">{section.key}</span>
          </p>
          {onExportSection && (
            <Button
              size="sm"
              variant="ghost"
              loading={exporting}
              onClick={() => onExportSection(section.key)}
            >
              Export this section
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        tone="warning"
        title="Replace your manual edit?"
        description="Regeneration replaces the current text with a fresh draft. The previous version stays in the bid history."
        confirmLabel="Regenerate section"
        busy={busy === 'regenerate'}
        onCancel={() => setConfirm(false)}
        onConfirm={() => regenerate(true)}
      />
    </div>
  );
}
