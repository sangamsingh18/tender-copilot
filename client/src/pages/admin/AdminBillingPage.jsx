import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../services/api.js';
import { PLANS, money } from '../../data/pricing.js';
import { downloadJson } from '../../utils/export.js';
import Pagination from '../../components/Pagination.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { PageHeader, ErrorAlert, LoadingState } from '../../components/ui/States.jsx';
import DistributionBars from '../../components/charts/DistributionBars.jsx';
import { Table, THead, TR, Th, TBody, Td } from '../../components/ui/Table.jsx';

const tones = {
  captured: 'success',
  failed: 'danger',
  refunded: 'accent',
  created: 'warning',
  cancelled: 'neutral',
};

export function BillingSummary({ data }) {
  if (!data) return null;
  const rows = data.summary.map(({ _id, count, net }) => ({
    key: _id.currency + _id.status,
    label: _id.currency + ' · ' + _id.status,
    value: count,
    tone: tones[_id.status],
    net,
    currency: _id.currency,
  }));
  return (
    <section className="grid gap-5 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2">
      <div>
        <h2 className="font-semibold">Net captured payments</h2>
        <p className="my-2 text-2xl font-bold tabular-nums">
          {rows
            .filter((r) => r.tone === 'success')
            .map((r) => money(r.net, r.currency))
            .join(' / ') || '—'}
        </p>
        <p className="text-sm text-fg-muted">
          {rows.reduce((n, r) => n + r.value, 0)} orders · {data.active} active subscriptions across all
          accounts
        </p>
      </div>
      <DistributionBars items={rows} emptyLabel="No payments recorded" />
    </section>
  );
}

export default function AdminBillingPage() {
  const [view, setView] = useState('payments');
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const subs = view === 'subscriptions';
  const { data, loading, error, refetch } = useApi(
    '/admin/billing?' + new URLSearchParams({ ...filters, view, page, limit: 20 })
  );
  async function refund(row) {
    if (
      !window.confirm(
        'Refund ' +
          money(row.amount, row.currency) +
          ' to ' +
          row.email +
          '? This can cancel their subscription.'
      )
    )
      return;
    try {
      await api.post('/admin/billing/' + row.id + '/refund');
      setMessage('Refund requested. Awaiting provider confirmation.');
    } catch {
      setMessage('Check the provider and transaction status before retrying.');
    }
    await refetch();
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments & plans"
        description="Review transactions, subscription terms and provider receipts."
      />
      <div className="flex flex-wrap gap-2">
        {['payments', 'subscriptions'].map((key) => (
          <Button
            key={key}
            className="capitalize"
            variant={view === key ? 'primary' : 'secondary'}
            onClick={() => {
              setFilters({});
              setPage(1);
              setView(key);
              setMessage('');
            }}
          >
            {key}
          </Button>
        ))}
      </div>
      {subs && data && (
        <div className="grid gap-3 md:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.key} className="rounded-xl border bg-surface p-4">
              <h2 className="font-semibold">{p.name}</h2>
              {['monthly', 'yearly'].map((c) => (
                <p className="text-sm capitalize text-fg-muted" key={c}>
                  {c} · {data.prices[p.key]?.[c] ? money(data.prices[p.key][c], data.currency) : 'On request'}
                </p>
              ))}
            </div>
          ))}
        </div>
      )}
      <form
        key={view}
        className="grid items-end gap-3 rounded-xl border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          setFilters(Object.fromEntries(new FormData(e.currentTarget)));
          setPage(1);
        }}
      >
        <label className="min-w-0 text-sm">
          Search
          <Input name="search" maxLength={100} placeholder="Email, plan or ID" />
        </label>
        <label className="text-sm">
          Status
          <Select name="status">
            <option value="">All</option>
            {(subs ? ['active', 'expired', 'cancelled'] : Object.keys(tones)).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </label>
        <label className="min-w-0 text-sm">
          Created from (UTC)
          <Input name="from" type="date" />
        </label>
        <label className="min-w-0 text-sm">
          Through (UTC)
          <Input name="to" type="date" />
        </label>
        <Button type="submit">Apply filters</Button>
      </form>
      {message && <p role="status">{message}</p>}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorAlert message={error} />
      ) : (
        data && (
          <>
            {!subs && <BillingSummary data={data} />}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>
                {data.total} {view}
              </p>
              <Button
                variant="secondary"
                disabled={!data.items.length}
                onClick={() =>
                  downloadJson(view + '-page-' + page + '.json', data.items).catch(() =>
                    setMessage('Export failed. Please retry.')
                  )
                }
              >
                Export page · JSON
              </Button>
            </div>
            {data.items.length > 0 && (
              <div className="overflow-x-auto rounded-xl border bg-surface">
                <Table>
                  <THead>
                    <TR>
                      {[
                        'Account',
                        'Plan',
                        'Status',
                        ...(subs
                          ? ['Period']
                          : ['Amount', 'Method', 'Payment / order', 'Invoice or receipt', 'Refund']),
                        'Created',
                      ].map((h) => (
                        <Th key={h}>{h}</Th>
                      ))}
                    </TR>
                  </THead>
                  <TBody>
                    {data.items.map((r) => (
                      <TR key={r.id}>
                        <Td>
                          {r.name}
                          <br />
                          {r.email}
                        </Td>
                        <Td>
                          {r.plan}
                          <br />
                          {r.billingCycle}
                        </Td>
                        <Td>
                          {r.status}
                          <br />
                          {r.failureReason}
                        </Td>
                        {subs ? (
                          <Td>
                            {new Date(r.currentPeriodStart).toLocaleDateString()} –{' '}
                            {r.currentPeriodEnd ? new Date(r.currentPeriodEnd).toLocaleDateString() : 'Open'}
                          </Td>
                        ) : (
                          <>
                            <Td>{money(r.amount, r.currency)}</Td>
                            <Td>{r.method || '—'}</Td>
                            <Td>
                              {r.razorpayPaymentId || '—'}
                              <br />
                              {r.razorpayOrderId}
                            </Td>
                            <Td>{r.invoiceId || r.receipt || '—'}</Td>
                            <Td>
                              {r.refundState ||
                                (data.refundsEnabled && r.status === 'captured' ? (
                                  <Button size="sm" variant="danger" onClick={() => refund(r)}>
                                    Refund
                                  </Button>
                                ) : (
                                  '—'
                                ))}
                            </Td>
                          </>
                        )}
                        <Td>{new Date(r.createdAt).toLocaleString()}</Td>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            )}
            <Pagination page={page} pages={data.pages} total={data.total} onChange={setPage} />
          </>
        )
      )}
    </div>
  );
}
