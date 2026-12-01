import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  ClipboardCheck,
  Clock3,
  Download,
  Files,
  Percent,
} from 'lucide-react';
import Donut from '../components/charts/Donut.jsx';
import DistributionBars from '../components/charts/DistributionBars.jsx';
import MonthColumns from '../components/charts/MonthColumns.jsx';
import { BidStatusBadge, TenderStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader, ProgressBar } from '../components/ui/States.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../components/ui/Table.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatCurrency, formatDate, timeAgo } from '../utils/format.js';

const TENDER_LABELS = {
  draft: 'Draft',
  submitted: 'Submitted',
  processing: 'Processing',
  under_review: 'Under review',
  won: 'Won',
  lost: 'Lost',
  archived: 'Archived',
};

const BID_LABELS = {
  draft: 'Draft',
  generating: 'Generating',
  generated: 'Generated',
  under_review: 'Under review',
  approved: 'Approved',
  ready_for_export: 'Ready for export',
  generation_failed: 'Generation failed',
  needs_information: 'Needs information',
  rejected: 'Rejected',
};

const TENDER_TONES = {
  draft: 'neutral',
  submitted: 'info',
  processing: 'warning',
  under_review: 'primary',
  won: 'success',
  lost: 'danger',
  archived: 'neutral',
};

const BID_TONES = {
  draft: 'neutral',
  generating: 'info',
  generated: 'accent',
  under_review: 'primary',
  approved: 'success',
  ready_for_export: 'success',
  generation_failed: 'danger',
  needs_information: 'warning',
  rejected: 'danger',
};

export default function AnalyticsPage() {
  const { data, loading, error, refetch } = useApi('/dashboard/overview');

  if (error) {
    return (
      <div className="space-y-4">
        <PageHeader title="Analytics" />
        <ErrorAlert message={error} onRetry={refetch} />
      </div>
    );
  }

  const stats = data?.stats ?? {};
  const bids = data?.bids?.totals ?? {};
  const tendersByStatus = data?.tendersByStatus ?? {};
  const bidByStatus = data?.bids?.byStatus ?? {};
  const throughput = data?.throughput ?? [];
  const deadlines = data?.upcomingDeadlines ?? [];
  const knowledgeBase = data?.knowledgeBase ?? {};

  const tenderItems = Object.entries(tendersByStatus)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      key,
      label: TENDER_LABELS[key] || key,
      value,
      tone: TENDER_TONES[key],
    }));

  const bidItems = Object.entries(bidByStatus).map(([key, value]) => ({
    key,
    label: BID_LABELS[key] || key,
    value,
    tone: BID_TONES[key],
  }));

  const approvalRate = bids.total ? Math.round((bids.approved / bids.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insight"
        title="Analytics"
        description="Aggregated from your tenders, bids and knowledge base — every figure is measured, none estimated."
        action={
          <Button as={Link} to="/bids" variant="secondary" icon={ArrowRight}>
            View bids
          </Button>
        }
      />

      {loading ? (
        <Card>
          <LoadingState rows={5} label="Loading analytics…" />
        </Card>
      ) : !stats.totalTenders && !bids.total ? (
        <Card>
          <EmptyState
            icon={BarChart3}
            title="No analytics yet"
            description="Analytics appear once you add a tender, generate a bid or upload company knowledge."
            action={
              <Button as={Link} to="/tenders/new">
                Add a tender
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Pipeline value" value={formatCurrency(stats.pipelineValue)} icon={Files} hint="Estimated value across your tenders" />
            <StatCard label="Bids generated" value={bids.total ?? 0} icon={ClipboardCheck} tone="info" hint={`${bids.awaitingReview ?? 0} awaiting review`} />
            <StatCard label="Approval rate" value={`${approvalRate}%`} icon={Percent} tone="success" hint={`${bids.approved ?? 0} approved of ${bids.total ?? 0}`} />
            <StatCard label="Exports" value={bids.exports ?? 0} icon={Download} tone="accent" hint={`${bids.failed ?? 0} generation failures`} />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="Tender pipeline" subtitle="Distribution of your tenders by status" />
              <CardBody>
                <DistributionBars items={tenderItems} emptyLabel="No tenders recorded yet" />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Bid lifecycle" subtitle="Where your generated bids currently sit" />
              <CardBody>
                <Donut
                  items={bidItems.filter((item) => item.value > 0)}
                  centerLabel="bids"
                  centerValue={bids.total ?? 0}
                />
              </CardBody>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                title="Bid throughput"
                subtitle="Bids created per month with the approved share"
                action={
                  <span className="text-caption text-fg-subtle">
                    avg generation {Math.round((bids.averageDurationMs || 0) / 1000)}s
                  </span>
                }
              />
              <CardBody>
                <MonthColumns rows={throughput} />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Knowledge base" subtitle="Company evidence availability" />
              <CardBody className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-label text-fg-muted">Documents</span>
                  <span className="text-xl font-semibold tabular text-fg">{knowledgeBase.documents ?? 0}</span>
                </div>
                <ProgressBar
                  value={knowledgeBase.processed ?? 0}
                  max={Math.max(knowledgeBase.documents ?? 0, 1)}
                  label="Processed"
                  showValue
                  tone={knowledgeBase.failed ? 'warning' : 'success'}
                />
                <div className="grid grid-cols-2 gap-3 text-caption">
                  <div className="rounded-lg border border-line bg-surface-muted px-3 py-2">
                    <p className="text-fg-subtle">Indexed pages</p>
                    <p className="mt-0.5 text-base font-semibold tabular text-fg">{knowledgeBase.pages ?? 0}</p>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-muted px-3 py-2">
                    <p className="text-fg-subtle">Failed</p>
                    <p className="mt-0.5 text-base font-semibold tabular text-fg">{knowledgeBase.failed ?? 0}</p>
                  </div>
                </div>
                <Button as={Link} to="/company" variant="secondary" size="sm" fullWidth icon={ArrowRight}>
                  Manage knowledge
                </Button>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Upcoming deadlines"
              subtitle="Tenders still open, ordered by submission date"
              action={
                <Button as={Link} to="/tenders" variant="ghost" size="sm" icon={CalendarClock}>
                  All tenders
                </Button>
              }
            />
            {deadlines.length ? (
              <Table>
                <THead>
                  <TR interactive={false}>
                    <Th>Tender</Th>
                    <Th>Buyer</Th>
                    <Th>Deadline</Th>
                    <Th>Status</Th>
                  </TR>
                </THead>
                <TBody>
                  {deadlines.map((tender) => (
                    <TR key={tender.id}>
                      <Td>
                        <Link
                          to={`/tenders/${tender.id}`}
                          className="block font-medium text-fg transition hover:text-primary"
                        >
                          {tender.title}
                        </Link>
                        <span className="block text-caption text-fg-subtle">{tender.referenceNumber || 'No reference'}</span>
                      </Td>
                      <Td>{tender.buyer || '—'}</Td>
                      <Td>
                        <span className="block text-caption font-medium text-fg">{formatDate(tender.submissionDeadline)}</span>
                        <span className="block text-[11px] text-fg-subtle">{timeAgo(tender.submissionDeadline)}</span>
                      </Td>
                      <Td>
                        <TenderStatusBadge status={tender.status} />
                      </Td>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState
                icon={Clock3}
                compact
                title="No open deadlines"
                description="Add a submission deadline to a tender to track it here."
              />
            )}
          </Card>

          <p className="flex items-center gap-2 text-caption text-fg-subtle">
            <BidStatusBadge status="generated" />
            <span>
              Bid states follow the enforced workflow: generated → under review → approved → ready for
              export.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
