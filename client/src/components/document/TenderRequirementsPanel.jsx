import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ListChecks, RefreshCw } from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../ui/Card.jsx';
import { Field, SearchInput, Select } from '../ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState } from '../ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../ui/Table.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';

const CATEGORY_TONES = {
  technical: 'info',
  commercial: 'accent',
  legal: 'warning',
  financial: 'primary',
  compliance: 'success',
  eligibility: 'primary',
  submission: 'neutral',
  other: 'neutral',
};

export default function TenderRequirementsPanel({ tenderId }) {
  const [state, setState] = useState({ loading: true, error: '', rows: [], documents: 0, missing: 0 });
  const [filters, setFilters] = useState({ search: '', category: '', mandatoryOnly: false });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const documentResponse = await api.get(`/tenders/${tenderId}/documents`);
      const documents = documentResponse.data?.items || [];
      const ready = documents.filter((document) => document.processingStatus === 'completed');

      const results = await Promise.all(
        ready.map((document) =>
          api
            .get(`/documents/${document.id}/requirements`, { params: { limit: 200 } })
            .then((response) => ({
              document,
              items: response.data?.items || [],
            }))
            .catch(() => ({ document, items: [] }))
        )
      );

      const rows = results.flatMap(({ document, items }) =>
        items.map((item) => ({
          ...item,
          documentName: document.originalName,
          documentId: document.id,
        }))
      );

      setState({
        loading: false,
        error: '',
        rows,
        documents: ready.length,
        missing: documents.length - ready.length,
      });
    } catch (err) {
      setState({ loading: false, error: apiErrorMessage(err), rows: [], documents: 0, missing: 0 });
    }
  }, [tenderId]);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(
    () => [...new Set(state.rows.map((row) => row.category).filter(Boolean))].sort(),
    [state.rows]
  );

  const rows = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    return state.rows.filter((row) => {
      if (filters.category && row.category !== filters.category) return false;
      if (filters.mandatoryOnly && !row.mandatory) return false;
      if (!term) return true;
      return (
        String(row.title || '').toLowerCase().includes(term) ||
        String(row.description || '').toLowerCase().includes(term) ||
        String(row.sourceText || '').toLowerCase().includes(term)
      );
    });
  }, [state.rows, filters]);

  const mandatoryCount = state.rows.filter((row) => row.mandatory).length;
  const reviewCount = state.rows.filter((row) => row.needsReview).length;

  return (
    <Card>
      <CardHeader
        title="Extracted requirements"
        subtitle={
          state.loading
            ? 'Reading processed documents…'
            : `${state.rows.length} requirements from ${state.documents} processed document${
                state.documents === 1 ? '' : 's'
              }`
        }
        action={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>
              Refresh
            </Button>
          </div>
        }
      />

      {state.loading ? (
        <LoadingState label="Aggregating requirements…" rows={4} />
      ) : state.error ? (
        <div className="p-5">
          <ErrorAlert message={state.error} onRetry={load} />
        </div>
      ) : state.rows.length ? (
        <>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
            <Badge tone="neutral">{state.rows.length} total</Badge>
            <Badge tone="danger">{mandatoryCount} mandatory</Badge>
            <Badge tone="warning">{reviewCount} need review</Badge>
            {state.missing > 0 && <Badge tone="info">{state.missing} document(s) still processing</Badge>}
          </div>

          <form
            className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-end"
            onSubmit={(event) => event.preventDefault()}
            role="search"
          >
            <Field label="Search requirements" htmlFor="requirement-search" className="flex-1">
              <SearchInput
                id="requirement-search"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                onClear={() => setFilters((current) => ({ ...current, search: '' }))}
                placeholder="Keyword or phrase"
              />
            </Field>
            <Field label="Category" htmlFor="requirement-category" className="sm:w-48">
              <Select
                id="requirement-category"
                value={filters.category}
                onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category.replace(/_/g, ' ')}
                  </option>
                ))}
              </Select>
            </Field>
            <label className="flex items-center gap-2 pb-2 text-label text-fg-muted">
              <input
                type="checkbox"
                checked={filters.mandatoryOnly}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, mandatoryOnly: event.target.checked }))
                }
                className="h-4 w-4 rounded border-line-strong text-primary focus:ring-2 focus:ring-primary/30"
              />
              Mandatory only
            </label>
          </form>

          {rows.length ? (
            <Table>
              <THead>
                <TR interactive={false}>
                  <Th>Requirement</Th>
                  <Th className="hidden md:table-cell">Category</Th>
                  <Th className="hidden sm:table-cell">Source</Th>
                  <Th>Flags</Th>
                </TR>
              </THead>
              <TBody>
                {rows.slice(0, 200).map((row) => (
                  <TR key={row.id}>
                    <Td>
                      <p className="max-w-xl text-caption font-medium text-fg">{row.title || row.description}</p>
                      {row.description && row.title && (
                        <p className="mt-0.5 line-clamp-2-safe max-w-xl text-[11px] leading-relaxed text-fg-subtle">
                          {row.description}
                        </p>
                      )}
                    </Td>
                    <Td className="hidden md:table-cell">
                      {row.category ? (
                        <Badge tone={CATEGORY_TONES[row.category] || 'neutral'}>
                          {row.category.replace(/_/g, ' ')}
                        </Badge>
                      ) : (
                        <span className="text-fg-subtle">—</span>
                      )}
                    </Td>
                    <Td className="hidden sm:table-cell">
                      <Link
                        to={`/documents/${row.documentId}`}
                        className="block max-w-[12rem] truncate text-caption text-primary transition hover:underline"
                      >
                        {row.documentName}
                      </Link>
                      <span className="text-[11px] text-fg-subtle">page {row.sourcePage ?? '—'}</span>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {row.mandatory ? <Badge tone="danger">Mandatory</Badge> : <Badge tone="neutral">Optional</Badge>}
                        {row.needsReview && <Badge tone="warning">Review</Badge>}
                      </div>
                    </Td>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState
              compact
              icon={ListChecks}
              title="No requirements match"
              description="Adjust the search or category filter."
            />
          )}
        </>
      ) : (
        <EmptyState
          icon={ListChecks}
          title="No requirements extracted yet"
          description="Upload a PDF or DOCX document in the Documents tab. Requirements appear once extraction completes."
        />
      )}
    </Card>
  );
}
