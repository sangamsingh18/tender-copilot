import { useState } from 'react';
import { Search, Users } from 'lucide-react';
import { downloadJson } from '../../utils/export.js';
import Modal from '../../components/ui/Modal.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/Pagination.jsx';
import { RoleBadge, UserStatusBadge } from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../../components/ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../../components/ui/Table.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatDate, timeAgo } from '../../utils/format.js';

export default function AdminUsersPage() {
  const { profile } = useAuth();
  const [filters, setFilters] = useState({ search: '', role: '', status: '' });
  const [query, setQuery] = useState({ search: '', role: '', status: '' });
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const params = new URLSearchParams({ page: String(page), limit: '10' });
  if (query.search) params.set('search', query.search);
  if (query.role) params.set('role', query.role);
  if (query.status) params.set('status', query.status);

  const { data, loading, error, refetch } = useApi(`/admin/users?${params.toString()}`);

  const applyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery({ ...filters });
  };

  const updateUser = async (user, path, body) => {
    if (!window.confirm('Change ' + user.email + ' to ' + body[path] + '? This signs them out.')) return;
    setActionError(null);
    setBusyId(user.id);
    try {
      await api.patch(`/admin/users/${user.id}/${path}`, body);
      await refetch();
    } catch (err) {
      setActionError(apiErrorMessage(err, 'Could not update this user.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        action={<Button variant="secondary" disabled={loading || !data?.items?.length} onClick={() =>
          downloadJson('accounts-page-' + page + '.json', data.items.map(({email,displayName,role,status,createdAt,lastLoginAt}) =>
            ({email,displayName,role,status,createdAt,lastLoginAt}))).catch(() => setActionError('Export failed. Please retry.'))}>Export page · JSON</Button>}
        title="User management"
        description="Review registered accounts, change roles and control access."
      />

      <Card>
        <form onSubmit={applyFilters} className="grid gap-3 border-b border-line p-5 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_2fr] sm:items-end">
          <Field label="Search" htmlFor="search" className="sm:col-span-2">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
              <Input
                id="search"
                className="pl-9"
                placeholder="Name or email"
                value={filters.search}
                onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
              />
            </div>
          </Field>
          <Field label="Role" htmlFor="role">
            <Select
              id="role"
              value={filters.role}
              onChange={(event) => setFilters((prev) => ({ ...prev, role: event.target.value }))}
            >
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="user">User</option>
            </Select>
          </Field>
          <div className="flex gap-2">
            <Field label="Status" htmlFor="status" className="flex-1">
              <Select
                id="status"
                value={filters.status}
                onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}
              >
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="disabled">Disabled</option>
              </Select>
            </Field>
            <Button type="submit" variant="secondary" className="self-end">
              Apply
            </Button>
          </div>
        </form>

        {actionError && (
          <div className="px-5 pt-4">
            <ErrorAlert message={actionError} />
          </div>
        )}

        {error ? (
          <div className="p-5">
            <ErrorAlert message={error} onRetry={refetch} />
          </div>
        ) : loading ? (
          <LoadingState label="Loading users…" />
        ) : data?.items?.length ? (
          <>
            <Table>
              <THead>
                <TR>
                  <Th>User</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Last sign-in</Th>
                  <Th>Joined</Th>
                  <Th className="text-right">Actions</Th>
                </TR>
              </THead>
              <TBody>
                {data.items.map((user) => {
                  const isSelf = user.id === profile?.id;
                  const busy = busyId === user.id;
                  return (
                    <TR key={user.id}>
                      <Td>
                        <span className="block font-medium text-fg">
                          <Avatar name={user.displayName} src={user.photoURL} size="xs" className="mr-2 align-middle"/>
                          <button type="button" onClick={() => setDetail(user)} className="text-accent hover:underline">{user.displayName}</button>
                          {isSelf && <span className="ml-2 text-xs text-fg-subtle">(you)</span>}
                        </span>
                        <span className="block text-xs text-fg-muted">{user.email}</span>
                        {user.subscription && <span className="text-xs capitalize text-fg-muted">{user.subscription.plan} · {user.subscription.status}</span>}
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <RoleBadge role={user.role} />
                          <Select
                            aria-label={`Role for ${user.email}`}
                            className="w-28 px-2 py-1 text-xs"
                            value={user.role}
                            disabled={isSelf || busy}
                            onChange={(event) => updateUser(user, 'role', { role: event.target.value })}
                          >
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                          </Select>
                        </div>
                      </Td>
                      <Td>
                        <UserStatusBadge status={user.status} />
                      </Td>
                      <Td>{user.lastLoginAt ? timeAgo(user.lastLoginAt) : 'Never'}</Td>
                      <Td>{formatDate(user.createdAt)}</Td>
                      <Td className="text-right">
                        <Button
                          variant={user.status === 'active' ? 'danger' : 'secondary'}
                          size="sm"
                          loading={busy}
                          disabled={isSelf || busy}
                          onClick={() =>
                            updateUser(user, 'status', {
                              status: user.status === 'active' ? 'disabled' : 'active',
                            })
                          }
                        >
                          {user.status === 'active' ? 'Disable' : 'Enable'}
                        </Button>
                      </Td>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
          </>
        ) : (
          <EmptyState
            icon={Users}
            title="No users match those filters"
            description="Try clearing the search or filters."
          />
        )}
      </Card>
      {detail && <Modal open title="Account details" onClose={() => setDetail(null)}>
        <div className="space-y-3 break-words text-sm">
          <Avatar name={detail.displayName} src={detail.photoURL} size="xl" />
          <h3 className="font-semibold">{detail.displayName}</h3>
          <p>{detail.email}</p>
          <p className="capitalize">{detail.role} · {detail.status}</p>
          <p>Joined {formatDate(detail.createdAt)}</p>
          <p>Last sign-in · {detail.lastLoginAt ? new Date(detail.lastLoginAt).toLocaleString() : 'Never'}</p>
          <p>{detail.subscription ? [detail.subscription.plan,detail.subscription.status,detail.subscription.billingCycle].join(' · ') : 'No subscription'}</p>
        </div>
      </Modal>}
    </div>
  );
}
