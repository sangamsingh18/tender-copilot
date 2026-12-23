import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ClipboardCheck,
  Database,
  FileCheck2,
  Files,
  FolderOpen,
  Gauge,
  Layers,
  MessagesSquare,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import BarChart from '../../components/charts/BarChart.jsx';
import { BillingSummary } from './AdminBillingPage.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import ActivityFeed from '../../components/ActivityFeed.jsx';
import Badge, { TenderStatusBadge, UserStatusBadge } from '../../components/ui/Badge.jsx';
import { Card, CardBody, CardHeader } from '../../components/ui/Card.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../../components/ui/States.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../../components/ui/Table.jsx';
import Button from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useApi } from '../../hooks/useApi.js';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatCurrency, formatDate, timeAgo } from '../../utils/format.js';

const STATUS_ORDER = ['draft', 'submitted', 'processing', 'under_review', 'won', 'lost', 'archived'];

export default function AdminOverviewPage() {
  const { push } = useToast();
  const { data, loading, error, refetch } = useApi('/admin/stats');
  const billing = useApi('/admin/billing?limit=1');
  const riskConfigQuery = useApi('/admin/risk-config');
  const complianceConfigQuery = useApi('/admin/compliance-config');
  const stats = data?.stats ?? {};
  const ai = data?.ai ?? {};
  const aiQueries = ai.queries ?? {};
  const risk = data?.risk ?? {};
  const riskTotals = risk.assessments ?? {};
  const riskDistribution = riskTotals.distribution ?? {};
  const riskConfig = riskConfigQuery.data ?? {};
  const compliance = data?.compliance ?? {};
  const complianceTotals = compliance.assessments ?? {};
  const complianceConfig = complianceConfigQuery.data ?? {};
  const bids = data?.bids ?? {};
  const bidTotals = bids.totals ?? {};
  const companyKnowledge = data?.company ?? {};

  const [weights, setWeights] = useState(null);
  const [savingWeights, setSavingWeights] = useState(false);
  const [complianceWeights, setComplianceWeights] = useState(null);
  const [savingComplianceWeights, setSavingComplianceWeights] = useState(false);

  useEffect(() => {
    if (riskConfig.weights && !weights) setWeights(riskConfig.weights);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [riskConfig.updatedAt, riskConfig.weights]);

  const saveWeights = async () => {
    if (!weights) return;
    setSavingWeights(true);
    try {
      await api.patch('/admin/risk-config', {
        weights: Object.fromEntries(
          Object.entries(weights).map(([key, value]) => [key, Number(value)])
        ),
      });
      riskConfigQuery.refetch();
      push({ tone: 'success', title: 'Risk weights saved' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not save weights', description: apiErrorMessage(err) });
    } finally {
      setSavingWeights(false);
    }
  };

  useEffect(() => {
    if (complianceConfig.weights && !complianceWeights) setComplianceWeights(complianceConfig.weights);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complianceConfig.updatedAt, complianceConfig.weights]);

  const saveComplianceWeights = async () => {
    if (!complianceWeights) return;
    setSavingComplianceWeights(true);
    try {
      await api.patch('/admin/compliance-config', {
        weights: Object.fromEntries(
          Object.entries(complianceWeights).map(([key, value]) => [key, Number(value)])
        ),
      });
      complianceConfigQuery.refetch();
      push({ tone: 'success', title: 'Compliance weights saved' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not save compliance weights', description: apiErrorMessage(err) });
    } finally {
      setSavingComplianceWeights(false);
    }
  };

  const totalWeight = weights
    ? Object.values(weights).reduce((sum, value) => sum + (Number(value) || 0), 0)
    : 0;
  const byStatus = stats.tendersByStatus ?? {};
  const maxStatus = Math.max(1, ...Object.values(byStatus));

  if (error) {
    return (
      <div className="space-y-4">
        <PageHeader title="Administration overview" />
        <ErrorAlert message={error} onRetry={refetch} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration overview"
        description="Platform-wide usage, users and tender activity."
      />

      <BillingSummary data={billing.data}/>
      {stats.registrations?.length > 0 && <Card>
        <CardHeader title="Registrations" subtitle="Days with new accounts in the past 30 days · UTC"/>
        <CardBody><BarChart title="New accounts" labels={stats.registrations.map(day => day._id.slice(5))}
          series={[{ key:'users',label:'Users', color:'rgb(var(--chart-6))',values:stats.registrations.map(day=>day.count) }]} height={140}/></CardBody>
      </Card>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total users"
          value={stats.totalUsers ?? 0}
          hint={`${stats.newUsersLast7Days ?? 0} new in the last 7 days`}
          icon={Users}
          loading={loading}
        />
        <StatCard
          label="Active users"
          value={stats.activeUsers ?? 0}
          hint={`${stats.activeLast30Days ?? 0} signed in within 30 days`}
          icon={UserCheck}
          tone="teal"
          loading={loading}
        />
        <StatCard
          label="Total tenders"
          value={stats.totalTenders ?? 0}
          hint={stats.pipelineValue ? `${formatCurrency(stats.pipelineValue)} pipeline` : undefined}
          icon={Files}
          loading={loading}
        />
        <StatCard
          label="Documents processed"
          value={stats.documentsProcessed ?? 0}
          icon={FolderOpen}
          tone="amber"
          loading={loading}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Indexed documents"
          value={ai.indexedDocuments ?? 0}
          hint={`${ai.totalIndexedDocuments ?? 0} index records`}
          icon={Database}
          tone="teal"
          loading={loading}
        />
        <StatCard
          label="Indexed chunks"
          value={ai.totalChunks ?? 0}
          hint={ai.recentIndexing?.[0]?.embeddingModel || 'Vector store'}
          icon={Layers}
          loading={loading}
        />
        <StatCard
          label="Indexing failures"
          value={ai.indexingFailures ?? 0}
          hint={`${ai.indexingByStatus?.stale ?? 0} stale index(es)`}
          icon={TriangleAlert}
          tone="amber"
          loading={loading}
        />
        <StatCard
          label="AI queries"
          value={aiQueries.total ?? 0}
          hint={
            aiQueries.total
              ? `${Math.round((aiQueries.averageLatencyMs ?? 0) / 100) / 10}s avg · ${aiQueries.insufficientAnswers ?? 0} low-evidence`
              : 'No questions asked yet'
          }
          icon={MessagesSquare}
          loading={loading}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Tenders by status" subtitle="Platform-wide workflow distribution" />
          {loading ? (
            <LoadingState />
          ) : stats.totalTenders ? (
            <div className="space-y-3 px-5 py-5">
              {STATUS_ORDER.map((status) => (
                <div key={status}>
                  <div className="flex items-center justify-between text-xs text-fg-muted">
                    <span className="capitalize">{status.replace('_', ' ')}</span>
                    <span className="font-medium text-fg">{byStatus[status] ?? 0}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg-subtle">
                    <div
                      className="h-full rounded-full bg-primary-solid"
                      style={{ width: `${((byStatus[status] ?? 0) / maxStatus) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={FileCheck2} title="No tenders yet" description="Tender activity will appear here." />
          )}
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent tenders"
            action={
              <Link
                to="/admin/tenders"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                Monitor all <ArrowRight size={14} />
              </Link>
            }
          />
          {loading ? (
            <LoadingState />
          ) : data?.recentTenders?.length ? (
            <Table>
              <THead>
                <TR>
                  <Th>Tender</Th>
                  <Th>Owner</Th>
                  <Th>Created</Th>
                  <Th>Status</Th>
                </TR>
              </THead>
              <TBody>
                {data.recentTenders.map((tender) => (
                  <TR key={tender.id}>
                    <Td>
                      <span className="block font-medium text-fg">{tender.title}</span>
                      <span className="block text-xs text-fg-muted">{tender.buyer || '—'}</span>
                    </Td>
                    <Td>{tender.owner?.email || '—'}</Td>
                    <Td>{formatDate(tender.createdAt)}</Td>
                    <Td>
                      <TenderStatusBadge status={tender.status} />
                    </Td>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState icon={FileCheck2} title="No tenders yet" description="Tender activity will appear here." />
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent indexing activity"
            subtitle="Vector indexing runs across all documents"
            action={
              <span className="inline-flex items-center gap-1 text-xs text-fg-muted">
                <Sparkles size={13} /> {ai.totalChunks ?? 0} chunks
              </span>
            }
          />
          {loading ? (
            <LoadingState />
          ) : ai.recentIndexing?.length ? (
            <Table>
              <THead>
                <TR>
                  <Th>Document</Th>
                  <Th>Status</Th>
                  <Th>Chunks</Th>
                  <Th>Updated</Th>
                </TR>
              </THead>
              <TBody>
                {ai.recentIndexing.map((row) => (
                  <TR key={row.id}>
                    <Td>
                      <span className="block max-w-[16rem] truncate font-medium text-fg" title={row.documentName}>
                        {row.documentName}
                      </span>
                      <span className="block text-xs text-fg-muted">
                        {row.embeddingModel || 'embedding unknown'}
                      </span>
                    </Td>
                    <Td>
                      <Badge
                        tone={
                          row.status === 'indexed'
                            ? 'success'
                            : row.status === 'failed'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {row.status}
                      </Badge>
                    </Td>
                    <Td>{row.chunkCount}</Td>
                    <Td>{timeAgo(row.updatedAt)}</Td>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState
              icon={Database}
              title="No indexed documents"
              description="Documents become searchable after Phase 4 extraction and vector indexing."
            />
          )}
        </Card>

        <Card>
          <CardHeader
            title="Failed indexing jobs"
            subtitle="Documents that need re-indexing"
            action={
              <Link
                to="/admin/activity"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                Audit log <ArrowRight size={14} />
              </Link>
            }
          />
          {loading ? (
            <LoadingState />
          ) : ai.failedJobs?.length ? (
            <ul className="divide-y divide-line">
              {ai.failedJobs.map((job) => (
                <li key={job.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-medium text-fg">
                      {job.documentName}
                    </p>
                    <Badge tone="danger">failed</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-fg-muted">
                    {job.errorMessage || 'Unknown indexing error'}
                  </p>
                  <p className="mt-1 text-[11px] text-fg-subtle">
                    {job.attempts} attempt{job.attempts === 1 ? '' : 's'} · {timeAgo(job.updatedAt)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={FileCheck2}
              title="No indexing failures"
              description="Every indexing run completed successfully."
            />
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <ShieldAlert size={18} /> Tender risk assessment
          </h2>
          <p className="mt-1 text-sm text-fg-muted">
            Clause-level risk detection across analysed tenders. Figures reflect the latest completed
            assessment per tender.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Risk assessments"
            value={riskTotals.total ?? 0}
            hint={`${riskTotals.analysedTenders ?? 0} of ${riskTotals.totalTenders ?? 0} tenders analysed`}
            icon={ShieldCheck}
            tone="teal"
            loading={loading}
          />
          <StatCard
            label="Critical risks"
            value={riskTotals.criticalRisks ?? 0}
            hint={`${riskTotals.highRisks ?? 0} high-severity finding(s)`}
            icon={TriangleAlert}
            tone="red"
            loading={loading}
          />
          <StatCard
            label="High-risk tenders"
            value={riskTotals.highRiskTenders ?? 0}
            hint="Latest score of 61 or above"
            icon={ShieldAlert}
            tone="amber"
            loading={loading}
          />
          <StatCard
            label="Average risk score"
            value={riskTotals.averageScore ?? 0}
            hint={`${riskTotals.byStatus?.failed ?? 0} failed run(s)`}
            icon={Gauge}
            loading={loading}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader title="Risk distribution" subtitle="Latest assessment per tender" />
            {loading ? (
              <LoadingState />
            ) : (
              <div className="space-y-3 px-5 py-5">
                {[
                  ['critical', 'Critical', 'bg-danger'],
                  ['high', 'High', 'bg-danger/75'],
                  ['medium', 'Medium', 'bg-warning'],
                  ['moderate', 'Moderate', 'bg-info'],
                  ['low', 'Low', 'bg-success'],
                ].map(([key, label, color]) => {
                  const value = riskDistribution[key] ?? 0;
                  const total = Math.max(1, riskTotals.analysedTenders ?? 0);
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between text-xs text-fg-muted">
                        <span>{label}</span>
                        <span className="font-medium text-fg">{value}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg-subtle">
                        <div className={`h-full rounded-full ${color}`} style={{ width: `${(value / total) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
                <p className="pt-1 text-[11px] text-fg-subtle">
                  {riskTotals.totalLatestRisks ?? 0} confirmed findings · {riskTotals.needsReview ?? 0} marked
                  needs review · missing information is not counted as risk.
                </p>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Category-wise risk" subtitle="Latest assessments across all tenders" />
            {loading ? (
              <LoadingState />
            ) : risk.categoryStats?.length ? (
              <Table>
                <THead>
                  <TR>
                    <Th>Category</Th>
                    <Th>Findings</Th>
                    <Th>Avg score</Th>
                    <Th>Critical</Th>
                  </TR>
                </THead>
                <TBody>
                  {risk.categoryStats.map((row) => (
                    <TR key={row.category}>
                      <Td className="capitalize">{row.category}</Td>
                      <Td>{row.count}</Td>
                      <Td>{row.averageScore}</Td>
                      <Td>
                        {row.critical ? <Badge tone="danger">{row.critical}</Badge> : <span className="text-fg-subtle">0</span>}
                      </Td>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="No assessments yet"
                description="Run a risk assessment from a tender workspace to populate these statistics."
              />
            )}
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader title="Recent risk assessments" subtitle="Newest runs across all tenders" />
            {loading ? (
              <LoadingState />
            ) : risk.recent?.length ? (
              <Table>
                <THead>
                  <TR>
                    <Th>Tender</Th>
                    <Th>Version</Th>
                    <Th>Score</Th>
                    <Th>Status</Th>
                    <Th>Created</Th>
                  </TR>
                </THead>
                <TBody>
                  {risk.recent.map((row) => (
                    <TR key={row.id}>
                      <Td>
                        <Link
                          to={`/tenders/${row.tenderId}`}
                          className="block max-w-[16rem] truncate font-medium text-fg hover:text-primary"
                          title={row.tenderTitle}
                        >
                          {row.tenderTitle}
                        </Link>
                        <span className="block text-xs text-fg-muted">{row.referenceNumber || '—'}</span>
                      </Td>
                      <Td>v{row.analysisVersion}</Td>
                      <Td>
                        <span className="font-medium text-fg">{row.overallRiskScore}</span>
                        <span className="ml-1 text-xs capitalize text-fg-muted">{row.overallRiskLevel}</span>
                      </Td>
                      <Td>
                        <Badge
                          tone={
                            row.assessmentStatus === 'completed'
                              ? 'success'
                              : row.assessmentStatus === 'failed'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {row.assessmentStatus}
                        </Badge>
                      </Td>
                      <Td>{timeAgo(row.createdAt)}</Td>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState
                icon={ShieldAlert}
                title="No risk assessments yet"
                description="Assessments started from a tender workspace appear here."
              />
            )}
          </Card>

          <Card>
            <CardHeader title="Failed assessment jobs" subtitle="Runs that need a retry" />
            {loading ? (
              <LoadingState />
            ) : risk.failedJobs?.length ? (
              <ul className="divide-y divide-line">
                {risk.failedJobs.map((job) => (
                  <li key={job.id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        to={`/tenders/${job.tenderId}`}
                        className="min-w-0 truncate text-sm font-medium text-fg hover:text-primary"
                      >
                        {job.tenderTitle}
                      </Link>
                      <Badge tone="danger">v{job.analysisVersion}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-fg-muted">
                      {job.errorMessage || 'Unknown assessment error'}
                    </p>
                    <p className="mt-1 text-[11px] text-fg-subtle">
                      {job.attempts} attempt{job.attempts === 1 ? '' : 's'} · {timeAgo(job.updatedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={FileCheck2}
                title="No failed assessments"
                description="Every risk assessment run completed successfully."
              />
            )}
          </Card>
        </div>

        <Card>
          <CardHeader
            title="Risk scoring weights"
            subtitle="Applied to every new assessment; existing assessments keep the weights they used"
            action={
              <Button
                size="sm"
                icon={Gauge}
                loading={savingWeights}
                disabled={!weights || Math.abs(totalWeight - 1) > 0.02}
                onClick={saveWeights}
              >
                Save weights
              </Button>
            }
          />
          <div className="px-5 py-4">
            {!weights ? (
              <LoadingState label="Loading weights…" />
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {Object.entries(weights).map(([key, value]) => (
                    <Field key={key} label={key.replace(/^./, (char) => char.toUpperCase())} htmlFor={`risk-weight-${key}`}>
                      <Input
                        id={`risk-weight-${key}`}
                        type="number"
                        min="0"
                        max="1"
                        step="0.01"
                        value={value}
                        onChange={(event) =>
                          setWeights((current) => ({ ...current, [key]: event.target.value }))
                        }
                      />
                    </Field>
                  ))}
                </div>
                <p className={`mt-2 text-xs ${Math.abs(totalWeight - 1) > 0.02 ? 'text-danger' : 'text-fg-muted'}`}>
                  Total weight: {Math.round(totalWeight * 100)}% (must total 100%). The overall score is the
                  weighted average of category scores; a critical finding floors it at 61.
                </p>
              </>
            )}
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <ClipboardCheck size={18} /> Tender compliance assessments
          </h2>
          <p className="mt-1 text-sm text-fg-muted">
            Requirement-level compliance and eligibility across analysed tenders. Figures reflect the latest
            completed assessment per tender and come from live database records.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Compliance assessments"
            value={complianceTotals.total ?? 0}
            hint={`${complianceTotals.assessedTenders ?? 0} of ${complianceTotals.totalTenders ?? 0} tenders assessed`}
            icon={ClipboardCheck}
            loading={loading}
          />
          <StatCard
            label="Average compliance"
            value={`${complianceTotals.averageCompliance ?? 0}%`}
            hint={`${complianceTotals.totalRequirements ?? 0} requirements assessed`}
            icon={Gauge}
            tone="teal"
            loading={loading}
          />
          <StatCard
            label="Fully compliant tenders"
            value={complianceTotals.fullyCompliant ?? 0}
            hint={`${complianceTotals.partiallyCompliant ?? 0} partially · ${complianceTotals.nonCompliant ?? 0} non-compliant`}
            icon={ShieldCheck}
            tone="teal"
            loading={loading}
          />
          <StatCard
            label="Assessments requiring review"
            value={complianceTotals.requiringReview ?? 0}
            hint={`${complianceTotals.needsReviewRequirements ?? 0} requirement(s), ${complianceTotals.notVerifiableRequirements ?? 0} not verifiable`}
            icon={TriangleAlert}
            tone="amber"
            loading={loading}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader title="Category-wise compliance" subtitle="Latest assessment per tender" />
            {loading ? (
              <LoadingState />
            ) : compliance.categoryStats?.length ? (
              <Table>
                <THead>
                  <TR>
                    <Th>Category</Th>
                    <Th>Requirements</Th>
                    <Th>Compliant</Th>
                    <Th>Rate</Th>
                  </TR>
                </THead>
                <TBody>
                  {compliance.categoryStats.map((row) => (
                    <TR key={row.category}>
                      <Td className="capitalize">{row.category.replace(/_/g, ' ')}</Td>
                      <Td>{row.total}</Td>
                      <Td>{row.compliant}</Td>
                      <Td>{row.complianceRate}%</Td>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState
                icon={ClipboardCheck}
                title="No compliance assessments yet"
                description="Run a compliance assessment from a tender workspace to populate these statistics."
              />
            )}
          </Card>

          <Card>
            <CardHeader title="Recent compliance assessments" subtitle="Newest runs across all tenders" />
            {loading ? (
              <LoadingState />
            ) : compliance.recent?.length ? (
              <Table>
                <THead>
                  <TR>
                    <Th>Tender</Th>
                    <Th>Version</Th>
                    <Th>Score</Th>
                    <Th>Eligibility</Th>
                    <Th>Created</Th>
                  </TR>
                </THead>
                <TBody>
                  {compliance.recent.map((row) => (
                    <TR key={row.id}>
                      <Td>
                        <Link
                          to={`/tenders/${row.tenderId}`}
                          className="block max-w-[14rem] truncate font-medium text-fg hover:text-primary"
                          title={row.tenderTitle}
                        >
                          {row.tenderTitle}
                        </Link>
                        <span className="block text-xs text-fg-muted">{row.referenceNumber || '—'}</span>
                      </Td>
                      <Td>v{row.analysisVersion}</Td>
                      <Td>
                        <span className="font-medium text-fg">{row.overallCompliance}%</span>
                        <span className="ml-1 text-xs text-fg-muted">{row.mandatoryCompliance}% m</span>
                      </Td>
                      <Td>
                        <Badge tone={row.eligibility === 'eligible' ? 'success' : row.eligibility === 'incomplete_evidence' ? 'warning' : 'danger'}>
                          {String(row.eligibility || '').replace(/_/g, ' ')}
                        </Badge>
                      </Td>
                      <Td>{timeAgo(row.createdAt)}</Td>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState
                icon={ClipboardCheck}
                title="No compliance assessments yet"
                description="Assessments started from a tender workspace appear here."
              />
            )}
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader title="Failed compliance jobs" subtitle="Runs that need a retry" />
            {loading ? (
              <LoadingState />
            ) : compliance.failedJobs?.length ? (
              <ul className="divide-y divide-line">
                {compliance.failedJobs.map((job) => (
                  <li key={job.id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/tenders/${job.tenderId}`} className="min-w-0 truncate text-sm font-medium text-fg hover:text-primary">
                        {job.tenderTitle}
                      </Link>
                      <Badge tone="danger">v{job.analysisVersion}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{job.errorMessage || 'Unknown assessment error'}</p>
                    <p className="mt-1 text-[11px] text-fg-subtle">{job.attempts} attempt{job.attempts === 1 ? '' : 's'} · {timeAgo(job.updatedAt)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={FileCheck2}
                title="No failed compliance jobs"
                description="Every compliance assessment run completed successfully."
              />
            )}
          </Card>

          <Card>
            <CardHeader
              title="Compliance scoring weights"
              subtitle="Importance weights for mandatory, important and optional requirements"
              action={
                <Button
                  size="sm"
                  icon={Gauge}
                  loading={savingComplianceWeights}
                  disabled={!complianceWeights || Number(complianceWeights.mandatory) <= 0}
                  onClick={saveComplianceWeights}
                >
                  Save weights
                </Button>
              }
            />
            <div className="px-5 py-4">
              {!complianceWeights ? (
                <LoadingState label="Loading compliance weights…" />
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {Object.entries(complianceWeights).map(([key, value]) => (
                      <Field key={key} label={key.replace(/^./, (char) => char.toUpperCase())} htmlFor={`compliance-weight-${key}`}>
                        <Input
                          id={`compliance-weight-${key}`}
                          type="number"
                          min="0"
                          max="10"
                          step="0.5"
                          value={value}
                          onChange={(event) => setComplianceWeights((current) => ({ ...current, [key]: event.target.value }))}
                        />
                      </Field>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-fg-muted">
                    Overall compliance = sum(priority weight × status value) / sum(priority weights). A tender is
                    eligible only when every mandatory requirement is fully compliant; missing evidence is not counted as
                    non-compliance but does block eligibility.
                  </p>
                </>
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Bid generation"
            subtitle="Grounded responses generated from tenders, compliance and company knowledge"
            action={<Badge tone="info">Bid engine</Badge>}
          />
          {loading ? (
            <LoadingState />
          ) : (
            <CardBody className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { label: 'Generation sessions', value: bidTotals.sessions ?? 0 },
                  { label: 'Awaiting review', value: bidTotals.awaitingReview ?? 0 },
                  { label: 'Approved bids', value: bidTotals.approved ?? 0 },
                  { label: 'Failed jobs', value: bidTotals.failed ?? 0 },
                  { label: 'Sections generated', value: bidTotals.sections ?? 0 },
                  { label: 'Requirements mapped', value: bidTotals.requirementsMapped ?? 0 },
                  { label: 'Exports', value: bidTotals.exports ?? 0 },
                  {
                    label: 'Average generation',
                    value: bidTotals.averageGenerationMs
                      ? `${(bidTotals.averageGenerationMs / 1000).toFixed(1)}s`
                      : '—',
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-line bg-surface-muted px-3 py-2">
                    <p className="text-[11px] text-fg-muted">{item.label}</p>
                    <p className="mt-0.5 text-lg font-semibold tabular text-fg">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="grid gap-2 text-xs text-fg-muted sm:grid-cols-2">
                <p className="rounded-lg border border-line px-3 py-2">
                  Company profiles <span className="font-semibold text-fg">{companyKnowledge.profiles ?? 0}</span> ·{' '}
                  documents <span className="font-semibold text-fg">{companyKnowledge.documents ?? 0}</span> ·{' '}
                  processed <span className="font-semibold text-fg">{companyKnowledge.processedDocuments ?? 0}</span>
                </p>
                <p className="rounded-lg border border-line px-3 py-2">
                  Generation modes: rules{' '}
                  <span className="font-semibold text-fg">{bids.modes?.rules ?? 0}</span> · AI-assisted{' '}
                  <span className="font-semibold text-fg">{bids.modes?.hybrid ?? 0}</span>
                </p>
              </div>
              {companyKnowledge.failedDocuments > 0 && (
                <p className="rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-xs text-warning">
                  {companyKnowledge.failedDocuments} company document(s) failed processing.
                </p>
              )}
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent bid sessions" subtitle="Newest generation runs across all tenders" />
          {loading ? (
            <LoadingState />
          ) : bids.recent?.length ? (
            <Table>
              <THead>
                <TR>
                  <Th>Tender</Th>
                  <Th>Status</Th>
                  <Th>Owner</Th>
                  <Th>Created</Th>
                </TR>
              </THead>
              <TBody>
                {bids.recent.map((row) => (
                  <TR key={row.id}>
                    <Td>
                      <Link to={`/tenders/${row.tenderId}`} className="block font-medium text-fg hover:text-primary">
                        {row.tenderTitle}
                      </Link>
                      <span className="text-[11px] text-fg-muted">
                        v{row.version} · {row.sections} sections · {row.mode === 'hybrid' ? 'AI-assisted' : 'rules'}
                      </span>
                    </Td>
                    <Td>
                      <Badge
                        tone={
                          row.status === 'generation_failed'
                            ? 'danger'
                            : ['approved', 'ready_for_export'].includes(row.status)
                              ? 'success'
                              : ['generated', 'needs_information'].includes(row.status)
                                ? 'warning'
                                : 'neutral'
                        }
                      >
                        {row.status.replace(/_/g, ' ')}
                      </Badge>
                    </Td>
                    <Td>{row.owner?.email || '—'}</Td>
                    <Td>{timeAgo(row.createdAt)}</Td>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState icon={Sparkles} title="No bid generations yet" description="Generated bids appear here for monitoring." />
          )}
          {bids.failedJobs?.length > 0 && (
            <div className="border-t border-line px-4 py-3">
              <p className="mb-1 text-xs font-medium text-danger">Failed jobs</p>
              <ul className="space-y-1 text-[11px] text-fg-muted">
                {bids.failedJobs.slice(0, 4).map((job) => (
                  <li key={job.id}>
                    <Link to={`/tenders/${job.tenderId}`} className="font-medium text-fg hover:text-primary">
                      v{job.version} · {job.attempts} attempt{job.attempts === 1 ? '' : 's'}
                    </Link>{' '}
                    — {job.errorMessage || 'Unknown error'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Newest users"
            action={
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                Manage users <ArrowRight size={14} />
              </Link>
            }
          />
          {loading ? (
            <LoadingState />
          ) : data?.recentUsers?.length ? (
            <Table>
              <THead>
                <TR>
                  <Th>User</Th>
                  <Th>Status</Th>
                  <Th>Joined</Th>
                </TR>
              </THead>
              <TBody>
                {data.recentUsers.map((user) => (
                  <TR key={user.id}>
                    <Td>
                      <span className="block font-medium text-fg"><Avatar name={user.displayName} src={user.photoURL} size="xs" className="mr-2 align-middle"/>{user.displayName}</span>
                      <span className="block text-xs text-fg-muted">{user.email}</span>
                    </Td>
                    <Td>
                      <UserStatusBadge status={user.status} />
                    </Td>
                    <Td>{timeAgo(user.createdAt)}</Td>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState icon={Users} title="No users yet" description="Registered accounts will appear here." />
          )}
        </Card>

        <Card>
          <CardHeader
            title="System activity"
            action={
              <Link
                to="/admin/activity"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                All logs <ArrowRight size={14} />
              </Link>
            }
          />
          {loading ? (
            <LoadingState />
          ) : (
            <ActivityFeed items={data?.recentActivity ?? []} />
          )}
        </Card>
      </div>

      <p className="flex items-center gap-2 text-xs text-fg-muted">
        <Activity size={14} /> All figures above are read live from the application database.
      </p>
    </div>
  );
}
