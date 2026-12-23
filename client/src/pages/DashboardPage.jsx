import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  FileStack,
  Files,
  FolderOpen,
  Layers,
  Plus,
  ShieldCheck,
  StickyNote,
} from 'lucide-react';
import ActivityFeed from '../components/ActivityFeed.jsx';
import Donut from '../components/charts/Donut.jsx';
import DistributionBars from '../components/charts/DistributionBars.jsx';
import { BidStatusBadge, TenderStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader, ProgressBar } from '../components/ui/States.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../hooks/useAuth.js';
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
const TENDER_TONES = {
  draft: 'neutral',
  submitted: 'info',
  processing: 'warning',
  under_review: 'primary',
  won: 'success',
  lost: 'danger',
  archived: 'neutral',
};
const BID_LABELS = {
  draft: 'Draft',
  generating: 'Generating',
  generated: 'Generated',
  under_review: 'Under review',
  approved: 'Approved',
  ready_for_export: 'Ready for export',
  generation_failed: 'Failed',
  needs_information: 'Needs info',
  rejected: 'Rejected',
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

function deadlineTone(date) {
  if (!date) return 'neutral';
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  if (days <= 7) return 'danger';
  if (days <= 30) return 'warning';
  return 'primary';
}

export default function DashboardPage() {
  const { profile } = useAuth();
  const { data, loading, error, refetch } = useApi('/dashboard/overview');

  if (error) {
    return (
      <div className="space-y-4">
        <PageHeader title="Overview" />
        <ErrorAlert message={error} onRetry={refetch} />
      </div>
    );
  }

  const stats = data?.stats ?? {};
  const bids = data?.bids?.totals ?? {};
  const knowledgeBase = data?.knowledgeBase ?? {};
  const tendersByStatus = data?.tendersByStatus ?? {};
  const bidByStatus = data?.bids?.byStatus ?? {};
  const deadlines = data?.upcomingDeadlines ?? [];
  const recentBids = data?.recentBids ?? [];
  const recentTenders = data?.recentTenders ?? [];
  const activity = data?.activity ?? [];
  const { data: notesData, loading: notesLoading } = useApi('/notes?limit=5');
  const recentNotes = notesData?.items ?? [];

  const tenderItems = Object.entries(tendersByStatus)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      key,
      label: TENDER_LABELS[key] || key,
      value,
      tone: TENDER_TONES[key],
    }));

  const bidItems = Object.entries(bidByStatus)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      key,
      label: BID_LABELS[key] || key,
      value,
      tone: BID_TONES[key],
    }));

  const firstName = (profile?.displayName || '').split(' ')[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Overview"
        description={
          firstName
            ? `Active tenders, live bids, and knowledge base for ${firstName}.`
            : 'Your tenders, live bids and knowledge base at a glance.'
        }
        action={
          <>
            <Button as={Link} to="/bids" variant="secondary" icon={ClipboardList}>
              My bids
            </Button>
            <Button as={Link} to="/tenders/new" icon={Plus}>
              New tender
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total tenders" value={stats.totalTenders ?? 0} icon={Files} loading={loading} hint={`${stats.addedThisMonth ?? 0} added this month`} />
        <StatCard label="Active tenders" value={stats.activeTenders ?? 0} icon={Layers} tone="info" loading={loading} hint="Not won, lost or archived" />
        <StatCard label="Bids in progress" value={bids.inProgress ?? 0} icon={Clock3} tone="accent" loading={loading} hint="Draft or generating" />
        <StatCard label="Approved bids" value={bids.approved ?? 0} icon={ClipboardCheck} tone="success" loading={loading} hint={`${bids.exports ?? 0} exports recorded`} />
        <StatCard label="Pending reviews" value={bids.awaitingReview ?? 0} icon={ShieldCheck} tone="warning" loading={loading} hint="Generated or under review" />
        <StatCard label="Knowledge documents" value={knowledgeBase.documents ?? 0} icon={FolderOpen} tone="neutral" loading={loading} hint={`${knowledgeBase.processed ?? 0} processed`} />
      </div>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Tender pipeline" subtitle="Your tenders by status" />
          <CardBody>
            {loading ? <LoadingState rows={3} /> : <DistributionBars items={tenderItems} emptyLabel="No tenders yet" />}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Bid lifecycle" subtitle="Where generated bids sit" />
          <CardBody>
            {loading ? (
              <LoadingState rows={3} />
            ) : bidItems.length ? (
              <Donut items={bidItems} centerLabel="bids" centerValue={bids.total ?? 0} />
            ) : (
              <EmptyState
                compact
                icon={ClipboardCheck}
                title="No bids generated"
                description="Open a tender and generate a bid to populate this view."
                action={
                  <Button as={Link} to="/tenders" variant="secondary" size="sm">
                    Go to tenders
                  </Button>
                }
              />
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Pipeline value" subtitle="Estimated value across your tenders" />
          <CardBody className="space-y-5">
            <div>
              <p className="text-[1.75rem] font-semibold tracking-[-0.02em] tabular text-fg">
                {formatCurrency(stats.pipelineValue)}
              </p>
              <p className="mt-1 text-caption text-fg-muted">
                Across {stats.totalTenders ?? 0} tender{stats.totalTenders === 1 ? '' : 's'}
              </p>
            </div>
            <ProgressBar
              value={knowledgeBase.processed ?? 0}
              max={Math.max(knowledgeBase.documents ?? 0, 1)}
              label="Knowledge base processed"
              showValue
              tone="success"
            />
            <div className="grid grid-cols-2 gap-2">
              <Button as={Link} to="/analytics" variant="secondary" size="sm">
                Analytics
              </Button>
              <Button as={Link} to="/documents" variant="secondary" size="sm">
                Documents
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Deadlines + recent bids */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Upcoming deadlines"
            subtitle="Open tenders with a submission date"
            action={
              <Button as={Link} to="/tenders" variant="ghost" size="sm" icon={CalendarClock}>
                All
              </Button>
            }
          />
          {loading ? (
            <LoadingState rows={3} />
          ) : deadlines.length ? (
            <ul className="divide-y divide-line">
              {deadlines.map((tender) => (
                <li key={tender.id} className="flex items-start gap-3 px-5 py-3">
                  <span
                    className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-fg-subtle"
                    aria-hidden="true"
                  >
                    <CalendarClock size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/tenders/${tender.id}`}
                      className="block truncate text-caption font-medium text-fg transition hover:text-primary"
                    >
                      {tender.title}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-fg-subtle">
                      {tender.buyer || 'Buyer not set'} · {formatDate(tender.submissionDeadline)}
                    </p>
                  </div>
                  <span className="shrink-0 text-right">
                    <span
                      className={`block text-[11px] font-medium ${
                        deadlineTone(tender.submissionDeadline) === 'danger'
                          ? 'text-danger'
                          : deadlineTone(tender.submissionDeadline) === 'warning'
                            ? 'text-warning'
                            : 'text-fg-muted'
                      }`}
                    >
                      {timeAgo(tender.submissionDeadline)}
                    </span>
                    <span className="mt-0.5 block">
                      <TenderStatusBadge status={tender.status} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              compact
              icon={CalendarClock}
              title="No upcoming deadlines"
              description="Add a submission deadline to a tender to track it here."
            />
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent bid activity"
            subtitle="Latest generated proposals"
            action={
              <Link to="/bids" className="inline-flex items-center gap-1 text-caption font-medium text-primary hover:text-primary-hover">
                All bids <ArrowRight size={13} aria-hidden="true" />
              </Link>
            }
          />
          {loading ? (
            <LoadingState rows={3} />
          ) : recentBids.length ? (
            <ul className="divide-y divide-line">
              {recentBids.map((bid) => (
                <li key={bid.id} className="flex items-start gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/tenders/${bid.tenderId}?tab=bid`}
                      className="block truncate text-caption font-medium text-fg transition hover:text-primary"
                    >
                      {bid.tenderTitle || 'Tender'}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-fg-subtle">
                      v{bid.version} · {bid.sectionCount} sections · {timeAgo(bid.updatedAt)}
                    </p>
                  </div>
                  <BidStatusBadge status={bid.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              compact
              icon={ClipboardCheck}
              title="No bids yet"
              description="Generate a bid from a tender workspace to see it here."
            />
          )}
        </Card>
      </div>

      {/* Recent tenders + activity */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent tenders"
            subtitle="Your five most recently added"
            action={
              <Link to="/tenders" className="inline-flex items-center gap-1 text-caption font-medium text-primary hover:text-primary-hover">
                View all <ArrowRight size={13} aria-hidden="true" />
              </Link>
            }
          />
          {loading ? (
            <LoadingState rows={3} />
          ) : recentTenders.length ? (
            <ul className="divide-y divide-line">
              {recentTenders.map((tender) => (
                <li key={tender.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary" aria-hidden="true">
                    <FileStack size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/tenders/${tender.id}`}
                      className="block truncate text-caption font-medium text-fg transition hover:text-primary"
                    >
                      {tender.title}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-fg-subtle">
                      {tender.referenceNumber || 'No reference'} · {tender.buyer || 'Buyer not set'} ·{' '}
                      {tender.documentsProcessed ?? 0}/{tender.documentsTotal ?? 0} documents processed
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <TenderStatusBadge status={tender.status} />
                    <Button
                      as={Link}
                      to={`/tenders/${tender.id}`}
                      variant="ghost"
                      size="sm"
                      icon={ArrowRight}
                      aria-label={`Open ${tender.title}`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={FileStack}
              title="No tenders yet"
              description="Add your first tender to start tracking requirements, risks and bid responses."
              action={
                <Button as={Link} to="/tenders/new" icon={Plus}>
                  Create your first tender
                </Button>
              }
            />
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Quick actions" />
            <CardBody className="grid gap-2">
              <Button as={Link} to="/tenders/new" variant="secondary" icon={Plus} fullWidth className="justify-start">
                New tender
              </Button>
              <Button as={Link} to="/company" variant="secondary" icon={Building2} fullWidth className="justify-start">
                Company knowledge
              </Button>
              <Button as={Link} to="/bids" variant="secondary" icon={ClipboardList} fullWidth className="justify-start">
                Review queue
              </Button>
              <Button as={Link} to="/documents" variant="secondary" icon={FolderOpen} fullWidth className="justify-start">
                Document library
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Recent notes"
              subtitle="Your latest personal notes"
              action={
                <Link to="/notes" className="inline-flex items-center gap-1 text-caption font-medium text-primary hover:text-primary-hover">
                  All notes <ArrowRight size={13} aria-hidden="true" />
                </Link>
              }
            />
            {notesLoading ? (
              <LoadingState rows={3} />
            ) : recentNotes.length ? (
              <ul className="divide-y divide-line">
                {recentNotes.map((note) => (
                  <li key={note.id} className="px-5 py-3">
                    <Link
                      to={`/notes?note=${note.id}`}
                      className="block truncate text-caption font-medium text-fg transition hover:text-primary"
                    >
                      {note.title || 'Untitled note'}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-fg-subtle">
                      {note.pinned ? 'Pinned · ' : ''}{timeAgo(note.updatedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                compact
                icon={StickyNote}
                title="No notes yet"
                description="Capture clarifications, review points and bid tasks."
                action={
                  <Button as={Link} to="/notes?new=1" variant="secondary" size="sm" icon={Plus}>
                    New note
                  </Button>
                }
              />
            )}
          </Card>

          <Card>
            <CardHeader title="Recent activity" subtitle="Latest actions in your workspace" />
            {loading ? <LoadingState label="Loading activity…" rows={2} /> : <ActivityFeed items={activity.slice(0, 6)} compact />}
          </Card>
        </div>
      </div>
    </div>
  );
}
