import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, Search } from 'lucide-react';
import Pagination from '../components/Pagination.jsx';
import Badge, { BidStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Field, Select } from '../components/ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader, ProgressBar } from '../components/ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../components/ui/Table.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDate } from '../utils/format.js';

const STATUSES = [
  ['generated', 'Generated'],
  ['under_review', 'Under review'],
  ['approved', 'Approved'],
  ['ready_for_export', 'Ready for export'],
  ['needs_information', 'Needs information'],
  ['generating', 'Generating'],
  ['draft', 'Draft'],
  ['rejected', 'Rejected'],
  ['generation_failed', 'Generation failed'],
];

const READINESS = [
  ['ready', 'Ready for submission'],
  ['incomplete', 'Incomplete'],
  ['blocked', 'Blocked'],
];

const READINESS_TONE = { ready: 'success', incomplete: 'warning', blocked: 'danger' };

export default function MyBidsPage() {
  const [filters, setFilters] = useState({ search: '', status: '', readiness: '' });
  const [query, setQuery] = useState({ search: '', status: '', readiness: '' });
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page: String(page), limit: '10' });
  if (query.search) params.set('search', query.search);
  if (query.status) params.set('status', query.status);
  if (query.readiness) params.set('readiness', query.readiness);

  const { data, loading, error, refetch } = useApi(`/bid-generations?${params.toString()}`);
  const items = data?.items ?? [];

  const summary = useMemo(() => {
    const counts = items.reduce(
      (accumulator, item) => {
        if (['approved', 'ready_for_export'].includes(item.status)) accumulator.approved += 1;
        else if (['generated', 'needs_information', 'under_review'].includes(item.status)) accumulator.review += 1;
        else if (['draft', 'generating'].includes(item.status)) accumulator.progress += 1;
        return accumulator;
      },
      { approved: 0, review: 0, progress: 0 }
    );
    return counts;
  }, [items]);

  const applySearch = (event) => {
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
        eyebrow="Bid workspace"
        title="My bids"
        description="Every generated proposal with its review state, readiness and mapped requirements."
        meta={
          <>
            <Badge tone="primary">{summary.progress} in progress</Badge>
            <Badge tone="info">{summary.review} awaiting review</Badge>
            <Badge tone="success">{summary.approved} approved</Badge>
          </>
        }
      />

      <Card>
        <form
          onSubmit={applySearch}
          className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-end"
          role="search"
        >
          <Field label="Search" htmlFor="bid-search" className="flex-1">
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle"
              />
              <input
                id="bid-search"
                type="search"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                placeholder="Tender title, reference or buyer"
                className="field-base pl-9"
              />
            </div>
          </Field>
          <Field label="Status" htmlFor="bid-status" className="sm:w-52">
            <Select
              id="bid-status"
              value={filters.status}
              onChange={(event) => setFilter('status', event.target.value)}
            >
              <option value="">All statuses</option>
              {STATUSES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Readiness" htmlFor="bid-readiness" className="sm:w-52">
            <Select
              id="bid-readiness"
              value={filters.readiness}
              onChange={(event) => setFilter('readiness', event.target.value)}
            >
              <option value="">Any readiness</option>
              {READINESS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>

        {error ? (
          <div className="p-5">
            <ErrorAlert message={error} onRetry={refetch} />
          </div>
        ) : loading ? (
          <LoadingState label="Loading bids…" />
        ) : items.length ? (
          <>
            <Table>
              <THead>
                <TR interactive={false}>
                  <Th>Tender</Th>
                  <Th>Status</Th>
                  <Th>Readiness</Th>
                  <Th className="hidden md:table-cell">Complete</Th>
                  <Th>Version</Th>
                  <Th className="hidden lg:table-cell">Requirements</Th>
                  <Th>Updated</Th>
                  <Th className="w-10">
                    <span className="sr-only">Open</span>
                  </Th>
                </TR>
              </THead>
              <TBody>
                {items.map((bid) => (
                  <TR key={bid.id}>
                    <Td>
                      <Link
                        to={`/tenders/${bid.tenderId}?tab=bid`}
                        className="block font-medium text-fg transition hover:text-primary"
                      >
                        {bid.tender?.title || 'Tender'}
                      </Link>
                      <span className="block text-caption text-fg-subtle">
                        {bid.tender?.referenceNumber || 'No reference'}
                        {bid.tender?.buyer ? ` · ${bid.tender.buyer}` : ''}
                      </span>
                    </Td>
                    <Td>
                      <BidStatusBadge status={bid.status} />
                    </Td>
                    <Td>
                      <Badge tone={READINESS_TONE[bid.readiness?.status] || 'neutral'}>
                        {bid.readiness?.label || 'Not assessed'}
                      </Badge>
                    </Td>
                    <Td className="hidden md:table-cell">
                      <div className="w-28">
                        <ProgressBar
                          value={bid.summary?.overallCompleteness || 0}
                          tone={(bid.summary?.overallCompleteness || 0) >= 90 ? 'success' : 'primary'}
                          label={`${bid.summary?.overallCompleteness || 0}%`}
                        />
                      </div>
                    </Td>
                    <Td className="tabular">v{bid.version}</Td>
                    <Td className="hidden tabular lg:table-cell">
                      {bid.requirementsMapped} / {bid.summary?.requirementsTotal || bid.requirementsMapped}
                    </Td>
                    <Td>
                      <span className="text-caption text-fg-muted">{formatDate(bid.updatedAt)}</span>
                    </Td>
                    <Td>
                      <Button
                        as={Link}
                        to={`/tenders/${bid.tenderId}?tab=bid`}
                        variant="ghost"
                        size="sm"
                        icon={ArrowRight}
                        aria-label={`Open bid for ${bid.tender?.title || 'tender'}`}
                      />
                    </Td>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} label="bids" />
          </>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title={query.search || query.status || query.readiness ? 'No bids match those filters' : 'No bids yet'}
            description={
              query.search || query.status || query.readiness
                ? 'Try a different status, readiness or search term.'
                : 'Open a tender and generate a bid from its bid workspace.'
            }
            action={
              <Button as={Link} to="/tenders" variant="secondary">
                Go to tenders
              </Button>
            }
          />
        )}
      </Card>
    </div>
  );
}
