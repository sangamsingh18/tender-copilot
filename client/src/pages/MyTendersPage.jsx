import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, FileStack, LayoutGrid, List, Plus, Search, UploadCloud } from 'lucide-react';
import Pagination from '../components/Pagination.jsx';
import { TenderStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Field, Select } from '../components/ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../components/ui/Table.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatCurrency, formatDate } from '../utils/format.js';
import { cn } from '../utils/cn.js';

const STATUSES = ['draft', 'submitted', 'processing', 'under_review', 'won', 'lost', 'archived'];

const STATUS_LABELS = {
  draft: 'Draft',
  submitted: 'Submitted',
  processing: 'Processing',
  under_review: 'Under review',
  won: 'Won',
  lost: 'Lost',
  archived: 'Archived',
};

function deadlineInfo(date) {
  if (!date) return { label: 'No deadline', tone: 'neutral', days: null };
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: `Overdue by ${Math.abs(days)}d`, tone: 'danger', days };
  if (days === 0) return { label: 'Due today', tone: 'danger', days };
  if (days <= 7) return { label: `${days}d left`, tone: 'danger', days };
  if (days <= 30) return { label: `${days}d left`, tone: 'warning', days };
  return { label: `${days}d left`, tone: 'neutral', days };
}

const DEADLINE_CLASS = {
  danger: 'text-danger',
  warning: 'text-warning',
  neutral: 'text-fg-subtle',
};

export default function MyTendersPage() {
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [query, setQuery] = useState({ search: '', status: '' });
  const [sortKey, setSortKey] = useState('createdAt:desc');
  const [page, setPage] = useState(1);
  const [view, setView] = useState('table');

  const [sortField, sortOrder] = sortKey.split(':');
  const params = new URLSearchParams({ page: String(page), limit: '10' });
  if (query.search) params.set('search', query.search);
  if (query.status) params.set('status', query.status);
  params.set('sort', sortField);
  params.set('order', sortOrder);

  const { data, loading, error, refetch } = useApi(`/tenders?${params.toString()}`);
  const items = data?.items ?? [];

  const applyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery({ ...filters });
  };

  const setFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setQuery((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Tenders"
        description="Every tender in your workspace, with processing state and submission deadlines."
        action={
          <Button as={Link} to="/tenders/new" icon={Plus}>
            New tender
          </Button>
        }
      />

      <Card>
        <form onSubmit={applyFilters} className="flex flex-col gap-3 border-b border-line p-5 lg:flex-row lg:items-end">
          <Field label="Search" htmlFor="tender-search" className="flex-1">
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle"
              />
              <input
                id="tender-search"
                type="search"
                className="field-base pl-9"
                placeholder="Title, buyer or reference number"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              />
            </div>
          </Field>
          <Field label="Status" htmlFor="tender-status" className="lg:w-48">
            <Select id="tender-status" value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Sort by" htmlFor="tender-sort" className="lg:w-48">
            <Select
              id="tender-sort"
              value={sortKey}
              onChange={(event) => {
                setSortKey(event.target.value);
                setPage(1);
              }}
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="deadline:asc">Deadline (soonest)</option>
              <option value="title:asc">Title A–Z</option>
            </Select>
          </Field>
          <div className="flex items-center gap-2">
            <Button type="submit" variant="secondary">
              Apply
            </Button>
            <div className="flex items-center rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="View mode">
              <button
                type="button"
                onClick={() => setView('table')}
                aria-label="Table view"
                aria-pressed={view === 'table'}
                className={cn(
                  'rounded-md p-1.5 transition focus-visible:ring-2 focus-visible:ring-primary',
                  view === 'table' ? 'bg-primary-soft text-primary' : 'text-fg-subtle hover:text-fg'
                )}
              >
                <List size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setView('grid')}
                aria-label="Grid view"
                aria-pressed={view === 'grid'}
                className={cn(
                  'rounded-md p-1.5 transition focus-visible:ring-2 focus-visible:ring-primary',
                  view === 'grid' ? 'bg-primary-soft text-primary' : 'text-fg-subtle hover:text-fg'
                )}
              >
                <LayoutGrid size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>

        {error ? (
          <div className="p-5">
            <ErrorAlert message={error} onRetry={refetch} />
          </div>
        ) : loading ? (
          <LoadingState label="Loading tenders…" />
        ) : items.length ? (
          <>
            {view === 'table' ? (
              <Table>
                <THead>
                  <TR interactive={false}>
                    <Th>Tender</Th>
                    <Th className="hidden sm:table-cell">Buyer</Th>
                    <Th className="hidden lg:table-cell">Value</Th>
                    <Th>Deadline</Th>
                    <Th className="hidden md:table-cell">Documents</Th>
                    <Th>Status</Th>
                  </TR>
                </THead>
                <TBody>
                  {items.map((tender) => {
                    const deadline = deadlineInfo(tender.submissionDeadline);
                    return (
                      <TR key={tender.id}>
                        <Td>
                          <Link
                            to={`/tenders/${tender.id}`}
                            className="block max-w-[22rem] truncate font-medium text-fg transition hover:text-primary"
                          >
                            {tender.title}
                          </Link>
                          <span className="block text-caption text-fg-subtle">
                            {tender.referenceNumber || 'No reference'}
                            {tender.category ? ` · ${tender.category}` : ''}
                          </span>
                        </Td>
                        <Td className="hidden sm:table-cell">{tender.buyer || '—'}</Td>
                        <Td className="hidden tabular lg:table-cell">
                          {formatCurrency(tender.estimatedValue, tender.currency)}
                        </Td>
                        <Td>
                          <span className="block text-caption text-fg">{formatDate(tender.submissionDeadline)}</span>
                          <span className={cn('block text-[11px]', DEADLINE_CLASS[deadline.tone])}>{deadline.label}</span>
                        </Td>
                        <Td className="hidden md:table-cell">
                          <span className="font-medium text-fg">{tender.documentsTotal ?? 0}</span>
                          <span className="ml-1 text-[11px] text-fg-subtle">
                            ({tender.documentsProcessed ?? 0} processed)
                          </span>
                        </Td>
                        <Td>
                          <TenderStatusBadge status={tender.status} />
                        </Td>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            ) : (
              <ul className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((tender) => {
                  const deadline = deadlineInfo(tender.submissionDeadline);
                  return (
                    <li key={tender.id}>
                      <Link
                        to={`/tenders/${tender.id}`}
                        className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition hover:border-line-strong hover:bg-bg-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                            <FileStack size={15} aria-hidden="true" />
                          </span>
                          <TenderStatusBadge status={tender.status} />
                        </div>
                        <p className="mt-3 line-clamp-2-safe text-sm font-medium text-fg">{tender.title}</p>
                        <p className="mt-1 truncate text-caption text-fg-subtle">
                          {tender.referenceNumber || 'No reference'} · {tender.buyer || 'Buyer not set'}
                        </p>
                        <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-caption">
                          <span className={cn('inline-flex items-center gap-1', DEADLINE_CLASS[deadline.tone])}>
                            <CalendarClock size={13} aria-hidden="true" />
                            {formatDate(tender.submissionDeadline)}
                          </span>
                          <span className="text-fg-muted">
                            {tender.documentsProcessed ?? 0}/{tender.documentsTotal ?? 0} docs
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} label="tenders" />
          </>
        ) : (
          <EmptyState
            icon={FileStack}
            title={query.search || query.status ? 'No tenders match those filters' : 'No tenders yet'}
            description={
              query.search || query.status
                ? 'Try a different search term or status filter.'
                : 'Create a tender record, then upload its documents to extract requirements and assess risk.'
            }
            action={
              <Button as={Link} to="/tenders/new" icon={UploadCloud}>
                Create a tender
              </Button>
            }
          />
        )}
      </Card>
    </div>
  );
}
