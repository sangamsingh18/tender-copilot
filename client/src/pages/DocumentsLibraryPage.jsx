import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, RefreshCw } from 'lucide-react';
import Pagination from '../components/Pagination.jsx';
import Badge, { ProcessingStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Field, SearchInput, Select } from '../components/ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../components/ui/Table.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDate, formatFileSize } from '../utils/format.js';

const SCOPES = [
  ['tender', 'Tender documents'],
  ['company', 'Company knowledge'],
];

const PROCESSING = [
  ['completed', 'Processed'],
  ['processing', 'Processing'],
  ['pending', 'Queued'],
  ['failed', 'Failed'],
];

export default function DocumentsLibraryPage() {
  const [filters, setFilters] = useState({ search: '', scope: '', processingStatus: '' });
  const [query, setQuery] = useState({ search: '', scope: '', processingStatus: '' });
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page: String(page), limit: '12' });
  if (query.search) params.set('search', query.search);
  if (query.scope) params.set('scope', query.scope);
  if (query.processingStatus) params.set('processingStatus', query.processingStatus);

  const { data, loading, error, refetch } = useApi(`/documents?${params.toString()}`);
  const items = data?.items ?? [];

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
        eyebrow="Library"
        title="Documents"
        description="Every tender document and company knowledge file you have uploaded, with its extraction status."
        action={
          <Button variant="secondary" icon={RefreshCw} onClick={refetch}>
            Refresh
          </Button>
        }
        meta={
          <p className="text-caption text-fg-subtle">
            Uploads happen inside a tender workspace or the company knowledge base so each file is
            attached to the right record.
          </p>
        }
      />

      <Card>
        <form onSubmit={applySearch} className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-end">
          <Field label="Search files" htmlFor="document-search" className="flex-1">
            <SearchInput
              id="document-search"
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              onClear={() => setFilters((current) => ({ ...current, search: '' }))}
              placeholder="File name"
            />
          </Field>
          <Field label="Source" htmlFor="document-scope" className="sm:w-52">
            <Select
              id="document-scope"
              value={filters.scope}
              onChange={(event) => setFilter('scope', event.target.value)}
            >
              <option value="">All sources</option>
              {SCOPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Processing" htmlFor="document-status" className="sm:w-44">
            <Select
              id="document-status"
              value={filters.processingStatus}
              onChange={(event) => setFilter('processingStatus', event.target.value)}
            >
              <option value="">Any status</option>
              {PROCESSING.map(([value, label]) => (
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
          <LoadingState label="Loading documents…" />
        ) : items.length ? (
          <>
            <Table>
              <THead>
                <TR interactive={false}>
                  <Th>File</Th>
                  <Th className="hidden sm:table-cell">Source</Th>
                  <Th>Status</Th>
                  <Th className="hidden md:table-cell">Pages</Th>
                  <Th className="hidden lg:table-cell">Size</Th>
                  <Th className="hidden lg:table-cell">Uploaded</Th>
                </TR>
              </THead>
              <TBody>
                {items.map((document) => (
                  <TR key={document.id}>
                    <Td>
                      <Link
                        to={`/documents/${document.id}`}
                        className="block max-w-[18rem] truncate font-medium text-fg transition hover:text-primary"
                      >
                        {document.originalName}
                      </Link>
                      <span className="block truncate text-caption text-fg-subtle">
                        {document.tender?.title || 'Company knowledge base'}
                      </span>
                    </Td>
                    <Td className="hidden sm:table-cell">
                      {document.scope === 'company' ? (
                        <Badge tone="accent">Company</Badge>
                      ) : (
                        <Badge tone="neutral">Tender</Badge>
                      )}
                    </Td>
                    <Td>
                      <ProcessingStatusBadge status={document.processingStatus} />
                    </Td>
                    <Td className="hidden tabular md:table-cell">{document.pageCount}</Td>
                    <Td className="hidden tabular lg:table-cell">{formatFileSize(document.fileSize)}</Td>
                    <Td className="hidden lg:table-cell">
                      <span className="text-caption text-fg-muted">{formatDate(document.uploadedAt)}</span>
                    </Td>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination
              page={data.page}
              pages={data.pages}
              total={data.total}
              onChange={setPage}
              label="documents"
            />
          </>
        ) : (
          <EmptyState
            icon={FolderOpen}
            title={query.search || query.scope || query.processingStatus ? 'No documents match' : 'No documents yet'}
            description={
              query.search || query.scope || query.processingStatus
                ? 'Try a different search, source or processing status.'
                : 'Upload a tender document from its workspace, or add company evidence under Company knowledge.'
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
