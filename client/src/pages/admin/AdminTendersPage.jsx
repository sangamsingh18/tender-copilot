import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Files, Search } from 'lucide-react';
import Pagination from '../../components/Pagination.jsx';
import { TenderStatusBadge } from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../../components/ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../../components/ui/Table.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatCurrency, formatDate, timeAgo } from '../../utils/format.js';

const STATUSES = ['draft', 'submitted', 'processing', 'under_review', 'won', 'lost', 'archived'];

export default function AdminTendersPage() {
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [query, setQuery] = useState({ search: '', status: '' });
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page: String(page), limit: '10' });
  if (query.search) params.set('search', query.search);
  if (query.status) params.set('status', query.status);

  const { data, loading, error, refetch } = useApi(`/admin/tenders?${params.toString()}`);

  const applyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery({ ...filters });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tender monitoring"
        description="Every tender across all user workspaces."
      />

      <Card>
        <form onSubmit={applyFilters} className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-end">
          <Field label="Search" htmlFor="search" className="flex-1">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
              <Input
                id="search"
                className="pl-9"
                placeholder="Title, buyer or reference"
                value={filters.search}
                onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
              />
            </div>
          </Field>
          <Field label="Status" htmlFor="status" className="sm:w-48">
            <Select
              id="status"
              value={filters.status}
              onChange={(event) => {
                const status = event.target.value;
                setFilters((prev) => ({ ...prev, status }));
                setPage(1);
                setQuery((prev) => ({ ...prev, status }));
              }}
            >
              <option value="">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace('_', ' ')}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary">
            Apply
          </Button>
        </form>

        {error ? (
          <div className="p-5">
            <ErrorAlert message={error} onRetry={refetch} />
          </div>
        ) : loading ? (
          <LoadingState label="Loading tenders…" />
        ) : data?.items?.length ? (
          <>
            <Table>
              <THead>
                <TR>
                  <Th>Tender</Th>
                  <Th>Owner</Th>
                  <Th>Value</Th>
                  <Th>Deadline</Th>
                  <Th>Documents</Th>
                  <Th>Status</Th>
                  <Th>Updated</Th>
                </TR>
              </THead>
              <TBody>
                {data.items.map((tender) => (
                  <TR key={tender.id}>
                    <Td>
                      <Link
                        to={`/tenders/${tender.id}`}
                        className="block font-medium text-fg hover:text-primary"
                      >
                        {tender.title}
                      </Link>
                      <span className="block text-xs text-fg-muted">
                        {tender.referenceNumber || 'No reference'}
                      </span>
                    </Td>
                    <Td>
                      <span className="block">{tender.owner?.displayName || '—'}</span>
                      <span className="block text-xs text-fg-muted">{tender.owner?.email}</span>
                    </Td>
                    <Td>{formatCurrency(tender.estimatedValue, tender.currency)}</Td>
                    <Td>{formatDate(tender.submissionDeadline)}</Td>
                    <Td>
                      <span className="font-medium text-fg">{tender.documentsTotal ?? 0}</span>
                      <span className="ml-1 text-xs text-fg-muted">
                        ({tender.documentsProcessed} processed)
                      </span>
                    </Td>
                    <Td>
                      <TenderStatusBadge status={tender.status} />
                    </Td>
                    <Td>{timeAgo(tender.updatedAt)}</Td>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
          </>
        ) : (
          <EmptyState
            icon={Files}
            title="No tenders found"
            description="No tenders match the current filters."
          />
        )}
      </Card>
    </div>
  );
}
