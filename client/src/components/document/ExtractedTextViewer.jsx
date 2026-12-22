import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FileWarning } from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { EmptyState, ErrorAlert, LoadingState } from '../ui/States.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatFileSize } from '../../utils/format.js';

/**
 * Page-by-page viewer for the complete extracted text.
 * Text is rendered as plain React text (never HTML), so extracted content
 * cannot inject markup into the page.
 */
export default function ExtractedTextViewer({
  documentId,
  pageCount = 0,
  onDownloadFullText,
  initialPage = 1,
}) {
  const [page, setPage] = useState(initialPage);
  const [state, setState] = useState({ data: null, loading: true, error: null });

  // A citation links to ?page=N; follow it even when the viewer is already open.
  useEffect(() => {
    const target = Number(initialPage);
    if (Number.isFinite(target) && target >= 1) setPage(target);
  }, [initialPage]);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const { data } = await api.get(`/documents/${documentId}/content`, {
        params: { page, limit: 1 },
      });
      setState({ data, loading: false, error: null });
    } catch (err) {
      setState({ data: null, loading: false, error: apiErrorMessage(err, 'Could not load page text.') });
    }
  }, [documentId, page]);

  useEffect(() => {
    load();
  }, [load]);

  if (!pageCount) {
    return (
      <EmptyState
        icon={FileWarning}
        title="No pages available"
        description="This document has no stored page text yet. Process it again to run extraction."
      />
    );
  }

  const current = state.data?.pages?.[0];
  const go = (next) => setPage(Math.min(pageCount, Math.max(1, next)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={ChevronLeft}
            disabled={page <= 1}
            onClick={() => go(page - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-fg-muted">
            Page <strong className="text-fg">{page}</strong> of {pageCount}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => go(page + 1)}
          >
            Next
            <ChevronRight size={16} />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-fg-muted" htmlFor="jump-page">
            Jump to
          </label>
          <input
            id="jump-page"
            type="number"
            min="1"
            max={pageCount}
            value={page}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isFinite(value)) go(value);
            }}
            className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1 text-sm text-fg focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
          {onDownloadFullText && (
            <Button variant="ghost" size="sm" onClick={onDownloadFullText}>
              Download .txt
            </Button>
          )}
        </div>
      </div>

      {state.error ? (
        <ErrorAlert message={state.error} onRetry={load} />
      ) : state.loading && !state.data ? (
        <LoadingState label="Loading page text…" />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
            <span>{current?.charCount ?? 0} characters</span>
            <span>·</span>
            <span>{current?.wordCount ?? 0} words</span>
            {current?.isScanned && <Badge tone="warning">Image-based page</Badge>}
            {current?.ocrApplied && <Badge tone="info">OCR applied</Badge>}
            {current?.ocrStatus === 'unavailable' && <Badge tone="warning">OCR unavailable</Badge>}
            {current?.ocrStatus === 'failed' && <Badge tone="danger">OCR failed</Badge>}
            <span className="ml-auto">
              Extracted with {state.data?.processorVersion || 'rule-based processor'}
            </span>
          </div>

          {current?.text ? (
            <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-muted p-4 font-mono text-[12px] leading-6 text-fg">
              {current.text}
            </pre>
          ) : (
            <div className="rounded-lg border border-warning/25 bg-warning-soft px-4 py-6 text-center text-sm text-warning">
              This page contains no extractable text.
              {current?.isScanned
                ? ' It looks like a scanned image; enable OCR and reprocess to recognise it.'
                : ''}
            </div>
          )}

          <p className="text-xs text-fg-muted">
            Document total: {formatFileSize(state.data?.content?.charCount || 0)} of text across{' '}
            {pageCount} pages.
          </p>
        </div>
      )}
    </div>
  );
}
