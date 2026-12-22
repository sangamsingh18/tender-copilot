import Pagination from '../../components/Pagination.jsx';
import { ScrollText } from 'lucide-react';
import Badge from '../../components/ui/Badge.jsx';
import { Card, CardHeader } from '../../components/ui/Card.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../../components/ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../../components/ui/Table.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime } from '../../utils/format.js';
import { useState } from 'react';

function actionTone(action = '') {
  if (action.includes('logout')) return 'neutral';
  if (action.includes('role')) return 'primary';
  if (action.includes('status') || action.includes('disabled')) return 'danger';
  if (action.includes('created')) return 'info';
  return 'neutral';
}

export default function AdminActivityPage() {
  const [page, setPage] = useState(1);
  const { data, loading, error, refetch } = useApi(`/admin/activity?page=${page}&limit=20`);

  return (
    <div className="space-y-6">
      <PageHeader
        title="System activity"
        description="Audit trail of authentication, role and tender events."
      />

      <Card>
        <CardHeader title="Activity log" subtitle="Newest events first" />
        {error ? (
          <div className="p-5">
            <ErrorAlert message={error} onRetry={refetch} />
          </div>
        ) : loading ? (
          <LoadingState label="Loading activity…" />
        ) : data?.items?.length ? (
          <>
            <Table>
              <THead>
                <TR>
                  <Th>Action</Th>
                  <Th>Actor</Th>
                  <Th>Description</Th>
                  <Th>When</Th>
                </TR>
              </THead>
              <TBody>
                {data.items.map((entry) => (
                  <TR key={entry.id}>
                    <Td>
                      <Badge tone={actionTone(entry.action)}>{entry.action}</Badge>
                    </Td>
                    <Td>
                      <span className="block">{entry.actorEmail || 'system'}</span>
                      {entry.actorRole && (
                        <span className="block text-xs capitalize text-fg-muted">{entry.actorRole}</span>
                      )}
                    </Td>
                    <Td className="max-w-md whitespace-normal text-fg-muted">
                      {entry.description || '—'}
                    </Td>
                    <Td>{formatDateTime(entry.createdAt)}</Td>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
          </>
        ) : (
          <EmptyState
            icon={ScrollText}
            title="No activity recorded"
            description="Authentication and administration events will appear here."
          />
        )}
      </Card>
    </div>
  );
}
