import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Search } from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import Pagination from '../Pagination.jsx';
import { EmptyState, ErrorAlert, LoadingState } from '../ui/States.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import {
  CATEGORY_TONES,
  MANDATORY_LABELS,
  MANDATORY_TONES,
  REQUIREMENT_CATEGORIES,
  confidencePercent,
} from '../../utils/document.js';

const FILTER_CONTROL =
  'rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/25';

/** Rule-based requirement candidates, each with its source page and sentence. */
export default function RequirementPanel({ documentId }) {
  const [filters, setFilters] = useState({ category: '', mandatory: '', review: '', search: '' });
  const [searchDraft, setSearchDraft] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ data: null, loading: true, error: null });

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const params = { page, limit: 20 };
      if (filters.category) params.category = filters.category;
      if (filters.mandatory) params.mandatory = filters.mandatory;
      if (filters.review) params.review = filters.review;
      if (filters.search) params.search = filters.search;
      const { data } = await api.get(`/documents/${documentId}/requirements`, { params });
      setState({ data, loading: false, error: null });
    } catch (err) {
      setState({
        data: null,
        loading: false,
        error: apiErrorMessage(err, 'Could not load extracted requirements.'),
      });
    }
  }, [documentId, page, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (key, value) => {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="req-category">
          Category
        </label>
        <select
          id="req-category"
          className={FILTER_CONTROL}
          value={filters.category}
          onChange={(event) => update('category', event.target.value)}
        >
          <option value="">All categories</option>
          {REQUIREMENT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category} ({state.data?.categories?.[category] ?? 0})
            </option>
          ))}
        </select>

        <select
          className={FILTER_CONTROL}
          aria-label="Obligation"
          value={filters.mandatory}
          onChange={(event) => update('mandatory', event.target.value)}
        >
          <option value="">Any obligation</option>
          <option value="mandatory">Mandatory</option>
          <option value="optional">Optional</option>
          <option value="unspecified">Not stated</option>
        </select>

        <select
          className={FILTER_CONTROL}
          aria-label="Review status"
          value={filters.review}
          onChange={(event) => update('review', event.target.value)}
        >
          <option value="">All items</option>
          <option value="true">Needs review</option>
          <option value="false">Classified</option>
        </select>

        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            update('search', searchDraft.trim());
          }}
        >
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2 top-2.5 text-fg-subtle" />
            <input
              className={`${FILTER_CONTROL} pl-7`}
              placeholder="Search requirements"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </div>
          <Button size="sm" variant="secondary" type="submit">
            Search
          </Button>
        </form>
      </div>

      {state.error ? (
        <ErrorAlert message={state.error} onRetry={load} />
      ) : state.loading && !state.data ? (
        <LoadingState label="Loading requirements…" />
      ) : (state.data?.items?.length ?? 0) === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No requirement candidates found"
          description="No obligation sentences matched the current filters. Extracted requirements are rule-based candidates, not a complete compliance analysis."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-sm">
              <thead className="bg-surface-muted text-left text-xs uppercase tracking-wide text-fg-muted">
                <tr>
                  <th className="px-4 py-2 font-semibold">Requirement</th>
                  <th className="px-4 py-2 font-semibold">Category</th>
                  <th className="px-4 py-2 font-semibold">Obligation</th>
                  <th className="px-4 py-2 font-semibold">Source</th>
                  <th className="px-4 py-2 font-semibold">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {state.data.items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="max-w-md px-4 py-3">
                      <p className="font-medium text-fg">{item.title}</p>
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs text-fg-muted hover:text-fg">
                          Source text
                        </summary>
                        <p className="mt-1 whitespace-pre-wrap rounded bg-surface-muted p-2 text-xs text-fg-muted">
                          {item.sourceText}
                        </p>
                        {item.sectionTitle && (
                          <p className="mt-1 text-xs text-fg-muted">
                            Section: {item.sectionTitle}
                          </p>
                        )}
                      </details>
                      {item.needsReview && (
                        <Badge tone="warning" className="mt-2">
                          Needs review
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={CATEGORY_TONES[item.category] || 'neutral'}>{item.category}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={MANDATORY_TONES[item.mandatory] || 'neutral'}>
                        {MANDATORY_LABELS[item.mandatory] || item.mandatory}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-fg-muted">p. {item.sourcePage}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.round(item.confidence * 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-fg-muted">
                          {confidencePercent(item.confidence)}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] uppercase tracking-wide text-fg-subtle">
                        {item.method}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={state.data.page}
            pages={state.data.pages}
            total={state.data.total}
            onChange={setPage}
          />
        </div>
      )}

      <p className="text-xs text-fg-muted">
        Requirements are extracted with deterministic rules (obligation keywords and section
        context). No deadline, value or condition is generated — every item links to its literal
        source sentence and page.
      </p>
    </div>
  );
}
