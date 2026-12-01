import { useEffect, useState } from 'react';
import { ListTree } from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { EmptyState, ErrorAlert, LoadingState } from '../ui/States.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { SECTION_TONES, confidencePercent, pageRange, sectionLabel } from '../../utils/document.js';

export default function DocumentSections({ documentId, onShowPage }) {
  const [state, setState] = useState({ data: null, loading: true, error: null });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get(`/documents/${documentId}/sections`);
        if (active) setState({ data, loading: false, error: null });
      } catch (err) {
        if (active) {
          setState({
            data: null,
            loading: false,
            error: apiErrorMessage(err, 'Could not load document sections.'),
          });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [documentId]);

  if (state.loading) return <LoadingState label="Loading sections…" />;
  if (state.error) return <ErrorAlert message={state.error} />;

  const items = state.data?.items ?? [];
  if (!items.length) {
    return (
      <EmptyState
        icon={ListTree}
        title="No sections detected"
        description="This document does not contain recognisable headings, so no sections were inferred."
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-fg-muted">
        {items.length} sections detected from headings in the document. Page ranges come from the
        heading positions; nothing is inferred from body text.
      </p>
      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
        {items.map((section) => (
          <li key={section.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-fg" title={section.title}>
                {section.title}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                <span>{pageRange(section.startPage, section.endPage)}</span>
                <span>·</span>
                <span>{section.charCount} characters in range</span>
                <span>·</span>
                <span>confidence {confidencePercent(section.confidence)}</span>
                <span>·</span>
                <span>{section.method}</span>
              </p>
            </div>
            <Badge tone={SECTION_TONES[section.type] || 'neutral'}>{sectionLabel(section.type)}</Badge>
            {onShowPage && (
              <Button variant="secondary" size="sm" onClick={() => onShowPage(section.startPage)}>
                View p. {section.startPage}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
