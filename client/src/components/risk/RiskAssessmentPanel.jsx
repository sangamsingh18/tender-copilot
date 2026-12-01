import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileWarning,
  History,
  Play,
  RefreshCw,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../ui/Card.jsx';
import { Field, Input, Select } from '../ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState } from '../ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../ui/Table.jsx';
import { useToast } from '../ui/Toast.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatDateTime } from '../../utils/format.js';

export const CATEGORY_LABELS = {
  financial: 'Financial',
  legal: 'Legal and contractual',
  technical: 'Technical',
  compliance: 'Compliance and eligibility',
  timeline: 'Timeline and operational',
  penalty: 'Penalty and liability',
  documentation: 'Documentation',
};

const SEVERITY_STYLES = {
  critical: 'bg-danger-soft text-danger ring-red-200',
  high: 'bg-orange-50 text-orange-700 ring-orange-200',
  medium: 'bg-warning-soft text-warning ring-amber-200',
  low: 'bg-success-soft text-success ring-emerald-200',
};

const LEVEL_BAR = {
  critical: 'bg-danger',
  high: 'bg-orange-500',
  medium: 'bg-warning',
  low: 'bg-success',
  moderate: 'bg-info',
};

const REVIEW_STYLES = {
  pending: 'bg-bg-subtle text-fg ring-line',
  confirmed: 'bg-success-soft text-success ring-emerald-200',
  dismissed: 'bg-bg-subtle text-fg-muted ring-line',
  needs_review: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export function SeverityBadge({ severity }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${
        SEVERITY_STYLES[severity] || SEVERITY_STYLES.low
      }`}
    >
      {severity}
    </span>
  );
}

export function RiskLevelBadge({ level, label }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ring-1 ring-inset ${
        SEVERITY_STYLES[level] || SEVERITY_STYLES.low
      }`}
    >
      {label || level}
    </span>
  );
}

const emptyFilters = { severity: '', category: '', reviewStatus: '' };

export default function RiskAssessmentPanel({ tenderId, canManage = true }) {
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [history, setHistory] = useState([]);
  const [viewVersion, setViewVersion] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [selectedId, setSelectedId] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const assessment = data?.assessment ?? null;
  const risks = data?.risks ?? [];
  const status = assessment?.assessmentStatus;

  const load = useCallback(
    async ({ silent = false, version = viewVersion } = {}) => {
      if (!silent) setLoading(true);
      try {
        const response = await api.get(`/tenders/${tenderId}/risk-assessment`, {
          params: version ? { version } : {},
        });
        setData(response.data);
        setError('');
        const items = response.data?.risks ?? [];
        setSelectedId((current) => {
          if (current && items.some((risk) => risk.id === current)) return current;
          return items[0]?.id ?? null;
        });
      } catch (err) {
        setError(apiErrorMessage(err));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [tenderId, viewVersion]
  );

  const loadHistory = useCallback(async () => {
    try {
      const response = await api.get(`/tenders/${tenderId}/risk-assessment/history`);
      setHistory(response.data.items ?? []);
    } catch {
      // History is supplementary; the assessment itself still renders.
    }
  }, [tenderId]);

  useEffect(() => {
    load();
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenderId, viewVersion]);

  useEffect(() => {
    if (!status || !['queued', 'running'].includes(status)) return undefined;
    const timer = setTimeout(() => load({ silent: true }), 2500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, assessment?.progress, assessment?.updatedAt]);

  useEffect(() => {
    if (status === 'completed') loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, assessment?.analysisVersion]);

  const analyze = async () => {
    setStarting(true);
    try {
      await api.post(`/tenders/${tenderId}/risk-assessment`);
      setViewVersion(null);
      push({ tone: 'success', title: 'Risk assessment started' });
      await load({ version: null });
      await loadHistory();
    } catch (err) {
      push({ tone: 'error', title: 'Could not start assessment', description: apiErrorMessage(err) });
    } finally {
      setStarting(false);
    }
  };

  const retry = async () => {
    if (!assessment) return;
    setStarting(true);
    try {
      await api.post(`/risk-assessments/${assessment.id}/retry`);
      push({ tone: 'info', title: 'Assessment queued again' });
      await load();
    } catch (err) {
      push({ tone: 'error', title: 'Retry failed', description: apiErrorMessage(err) });
    } finally {
      setStarting(false);
    }
  };

  const downloadReport = async () => {
    if (!assessment) return;
    setDownloading(true);
    try {
      const response = await api.get(`/risk-assessments/${assessment.id}/report?format=pdf`, {
        responseType: 'blob',
        timeout: 120000,
      });
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = `risk-assessment-v${assessment.analysisVersion}.pdf`;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      push({ tone: 'success', title: 'Report downloaded' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not build the PDF', description: apiErrorMessage(err) });
    } finally {
      setDownloading(false);
    }
  };

  const filteredRisks = useMemo(() => {
    return risks.filter((risk) => {
      if (filters.severity && risk.severity !== filters.severity) return false;
      if (filters.category && risk.category !== filters.category) return false;
      if (filters.reviewStatus && risk.reviewStatus !== filters.reviewStatus) return false;
      return true;
    });
  }, [risks, filters]);

  const selected = risks.find((risk) => risk.id === selectedId) || filteredRisks[0] || null;

  useEffect(() => {
    setReviewNote(selected?.reviewNote ?? '');
  }, [selected?.id, selected?.reviewNote]);

  const review = async (reviewStatus) => {
    if (!selected) return;
    setReviewing(true);
    try {
      const response = await api.patch(`/risks/${selected.id}/review`, {
        reviewStatus,
        note: reviewNote,
      });
      const updated = response.data.risk;
      setData((current) => ({
        ...current,
        risks: (current?.risks ?? []).map((risk) => (risk.id === updated.id ? updated : risk)),
      }));
      push({ tone: 'success', title: 'Review saved' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not save the review', description: apiErrorMessage(err) });
    } finally {
      setReviewing(false);
    }
  };

  if (loading && !data) {
    return (
      <Card>
        <CardHeader title="Risk assessment" subtitle="Clause-level risk detection with page citations" />
        <LoadingState label="Loading risk assessment…" />
      </Card>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <CardHeader title="Risk assessment" />
        <CardBody>
          <ErrorAlert message={error} onRetry={() => load()} />
        </CardBody>
      </Card>
    );
  }

  const busy = status === 'queued' || status === 'running';

  return (
    <Card>
      <CardHeader
        title="Risk assessment"
        subtitle="Rule-backed clause analysis over the indexed tender text, with page-level evidence"
        action={
          <div className="flex flex-wrap gap-2">
            {assessment?.assessmentStatus === 'completed' && (
              <Button variant="secondary" size="sm" icon={Download} loading={downloading} onClick={downloadReport}>
                PDF report
              </Button>
            )}
            {canManage && (
              <Button
                size="sm"
                icon={busy ? RefreshCw : Sparkles}
                loading={starting}
                disabled={busy || data?.canAssess === false}
                onClick={analyze}
              >
                {assessment ? 'Re-analyze' : 'Analyze tender'}
              </Button>
            )}
          </div>
        }
      />
      <CardBody className="space-y-6">
        {!data?.canAssess && (
          <p className="rounded-lg border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-warning">
            No indexed documents are available for this tender. Open a completed document, press
            <span className="font-medium"> Index for AI</span>, then run the assessment.
          </p>
        )}

        {busy && (
          <div className="flex items-start gap-3 rounded-lg border border-info/25 bg-info-soft px-4 py-3 text-sm text-info">
            <RefreshCw size={17} className="mt-0.5 animate-spin" />
            <div>
              <p className="font-medium">
                {status === 'queued' ? 'Assessment queued' : 'Analysis in progress'}
              </p>
              <p className="text-xs text-info">
                {assessment?.progress?.replace(/-/g, ' ') || 'collecting evidence'} · version{' '}
                {assessment?.analysisVersion}. This page refreshes automatically.
              </p>
            </div>
          </div>
        )}

        {status === 'failed' && (
          <div className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5" />
              <div className="space-y-2">
                <p className="font-medium">The assessment failed</p>
                <p className="text-xs">{assessment?.errorMessage || 'Unknown error.'}</p>
                {canManage && (
                  <Button variant="secondary" size="sm" icon={RefreshCw} loading={starting} onClick={retry}>
                    Retry assessment
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {!assessment && !busy && (
          <EmptyState
            icon={ShieldAlert}
            title="No risk assessment yet"
            description="Run an assessment to detect unfavourable clauses, excessive obligations and missing information in this tender."
            action={
              canManage && (
                <Button icon={Sparkles} loading={starting} disabled={data?.canAssess === false} onClick={analyze}>
                  Analyze tender
                </Button>
              )
            }
          />
        )}

        {assessment && assessment.assessmentStatus === 'completed' && (
          <>
            {viewVersion && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-muted px-4 py-2 text-xs text-fg-muted">
                <span>
                  Viewing historical version {assessment.analysisVersion} of {history.length || '—'}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setViewVersion(null);
                  }}
                >
                  Back to latest
                </Button>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div className="rounded-xl border border-line bg-surface-muted/60 p-5">
                <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Overall risk</p>
                <div className="mt-2 flex items-end gap-2">
                  <span className="text-4xl font-semibold text-fg">{assessment.overallRiskScore}</span>
                  <span className="pb-1 text-sm text-fg-muted">/ 100</span>
                </div>
                <div className="mt-3">
                  <RiskLevelBadge level={assessment.overallRiskLevel} label={assessment.overallRiskLabel} />
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-fg-muted">Findings</dt>
                    <dd className="font-semibold text-fg">{assessment.totalRisks}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-fg-muted">Critical</dt>
                    <dd className="font-semibold text-danger">{assessment.criticalRisks}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-fg-muted">High</dt>
                    <dd className="font-semibold text-orange-700">{assessment.highRisks}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-fg-muted">Needs review</dt>
                    <dd className="font-semibold text-violet-700">{assessment.needsReviewRisks}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-[11px] leading-relaxed text-fg-muted">
                  {assessment.analysisMode === 'hybrid'
                    ? 'Rules engine + LLM findings validated against the cited passages.'
                    : 'Deterministic rules engine over retrieved evidence. No LLM key configured.'}{' '}
                  Version {assessment.analysisVersion} · {formatDateTime(assessment.completedAt)}
                </p>
              </div>

              <div className="rounded-xl border border-line p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Severity distribution</p>
                  <span className="text-xs text-fg-muted">{assessment.totalRisks} findings</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ['critical', assessment.criticalRisks, 'Critical'],
                    ['high', assessment.highRisks, 'High'],
                    ['medium', assessment.mediumRisks, 'Medium'],
                    ['low', assessment.lowRisks, 'Low'],
                  ].map(([key, count, label]) => (
                    <div key={key} className="rounded-lg border border-line px-3 py-2">
                      <p className="text-[11px] uppercase tracking-wide text-fg-muted">{label}</p>
                      <p className="mt-1 text-lg font-semibold text-fg">{count}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-fg-muted">{assessment.executiveSummary}</p>
              </div>
            </div>

            {(assessment.criticalRisks > 0 || assessment.highRisks > 0) && (
              <div className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">
                <p className="flex items-center gap-2 font-medium">
                  <ShieldAlert size={16} />
                  {assessment.criticalRisks + assessment.highRisks} high-priority concern
                  {assessment.criticalRisks + assessment.highRisks === 1 ? '' : 's'} need review before submission
                </p>
                <p className="mt-1 text-xs">
                  These clauses are supported by the cited pages below. Review each one and confirm or dismiss it.
                </p>
              </div>
            )}

            <div className="grid gap-6 xl:grid-cols-2">
              <div>
                <h3 className="mb-3 text-sm font-semibold text-fg">Category scores</h3>
                <div className="space-y-3">
                  {(assessment.categoryScores || []).map((row) => (
                    <div key={row.key}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-fg">
                          {CATEGORY_LABELS[row.key] || row.label}
                          <span className="ml-1.5 font-normal text-fg-subtle">
                            {(row.weight * 100).toFixed(0)}% weight
                          </span>
                        </span>
                        <span className="text-fg-muted">
                          {row.score} · {row.riskCount} finding{row.riskCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg-subtle">
                        <div
                          className={`h-full rounded-full ${LEVEL_BAR[row.level] || LEVEL_BAR.low}`}
                          style={{ width: `${Math.max(row.score, row.riskCount ? 3 : 0)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-fg-muted">
                  Category score = 65% worst finding + 35% mean. Overall = weighted average of category
                  scores. Missing information is reported separately and never counted as a confirmed risk.
                </p>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold text-fg">High-priority concerns</h3>
                {(assessment.highPriorityConcerns || []).length ? (
                  <ul className="space-y-2">
                    {assessment.highPriorityConcerns.map((concern, index) => (
                      <li
                        key={`${concern.title}-${index}`}
                        className="rounded-lg border border-line px-3 py-2 text-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-fg">{concern.title}</p>
                          <SeverityBadge severity={concern.severity} />
                        </div>
                        <Link
                          to={`/documents/${concern.sourceDocumentId}?page=${concern.sourcePage}`}
                          className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:text-primary"
                        >
                          {concern.sourceDocumentName} p. {concern.sourcePage} <ExternalLink size={11} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-fg-muted">No high or critical findings in this assessment.</p>
                )}
              </div>
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <h3 className="text-sm font-semibold text-fg">Findings</h3>
                <div className="flex flex-wrap gap-2">
                  <Select
                    aria-label="Filter by severity"
                    className="w-auto text-xs"
                    value={filters.severity}
                    onChange={(event) => setFilters((current) => ({ ...current, severity: event.target.value }))}
                  >
                    <option value="">All severities</option>
                    {['critical', 'high', 'medium', 'low'].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Filter by category"
                    className="w-auto text-xs"
                    value={filters.category}
                    onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
                  >
                    <option value="">All categories</option>
                    {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Filter by review status"
                    className="w-auto text-xs"
                    value={filters.reviewStatus}
                    onChange={(event) => setFilters((current) => ({ ...current, reviewStatus: event.target.value }))}
                  >
                    <option value="">All review states</option>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="dismissed">Dismissed</option>
                    <option value="needs_review">Needs review</option>
                  </Select>
                </div>
              </div>

              {filteredRisks.length ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                  <div className="overflow-hidden rounded-lg border border-line">
                    <Table>
                      <THead>
                        <TR>
                          <Th>Risk</Th>
                          <Th>Severity</Th>
                          <Th>Score</Th>
                          <Th>Source</Th>
                          <Th>Review</Th>
                        </TR>
                      </THead>
                      <TBody>
                        {filteredRisks.map((risk) => (
                          <TR
                            key={risk.id}
                            className={`cursor-pointer ${selected?.id === risk.id ? 'bg-primary-soft' : ''}`}
                            onClick={() => setSelectedId(risk.id)}
                          >
                            <Td>
                              <span className="block max-w-[22rem] font-medium text-fg">{risk.title}</span>
                              <span className="block text-xs text-fg-muted">
                                {CATEGORY_LABELS[risk.category] || risk.category}
                              </span>
                            </Td>
                            <Td>
                              <SeverityBadge severity={risk.severity} />
                            </Td>
                            <Td>{risk.riskScore}</Td>
                            <Td>
                              <span className="block max-w-[12rem] truncate text-xs text-fg-muted" title={risk.sourceDocumentName}>
                                {risk.sourceDocumentName}
                              </span>
                              <span className="block text-xs text-fg-subtle">p. {risk.sourcePage}</span>
                            </Td>
                            <Td>
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${
                                  REVIEW_STYLES[risk.reviewStatus] || REVIEW_STYLES.pending
                                }`}
                              >
                                {risk.reviewStatus.replace('_', ' ')}
                              </span>
                            </Td>
                          </TR>
                        ))}
                      </TBody>
                    </Table>
                  </div>

                  {selected && (
                    <div className="rounded-xl border border-line p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-fg">{selected.title}</h4>
                        <SeverityBadge severity={selected.severity} />
                      </div>
                      <p className="mt-1 text-xs text-fg-muted">
                        {CATEGORY_LABELS[selected.category] || selected.category} · score{' '}
                        {selected.riskScore}/100 · confidence {Math.round((selected.confidence || 0) * 100)}%
                      </p>

                      <div className="mt-3 space-y-3 text-sm">
                        <p className="text-fg">{selected.description}</p>
                        {selected.whyItMatters && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Why it matters</p>
                            <p className="text-xs text-fg-muted">{selected.whyItMatters}</p>
                          </div>
                        )}
                        {selected.impact && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Business impact</p>
                            <p className="text-xs text-fg-muted">{selected.impact}</p>
                          </div>
                        )}
                        {selected.mitigation && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Recommended mitigation</p>
                            <p className="text-xs text-fg-muted">{selected.mitigation}</p>
                          </div>
                        )}
                      </div>

                      <div className="mt-3 rounded-lg bg-surface-muted p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                          Source evidence
                        </p>
                        <p className="mt-1 text-xs italic leading-relaxed text-fg">
                          “{selected.sourceText}”
                        </p>
                        <Link
                          to={`/documents/${selected.sourceDocumentId}?page=${selected.sourcePage}`}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary"
                        >
                          {selected.sourceDocumentName} p. {selected.sourcePage} — open source page
                          <ExternalLink size={12} />
                        </Link>
                      </div>

                      {selected.aiReasoning && (
                        <p className="mt-2 text-[11px] leading-relaxed text-fg-muted">{selected.aiReasoning}</p>
                      )}

                      {canManage && (
                        <div className="mt-3 border-t border-line pt-3">
                          <Field label="Review note" htmlFor={`risk-note-${selected.id}`}>
                            <Input
                              id={`risk-note-${selected.id}`}
                              value={reviewNote}
                              maxLength={2000}
                              placeholder="Optional note for the bid team"
                              onChange={(event) => setReviewNote(event.target.value)}
                            />
                          </Field>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              icon={CheckCircle2}
                              loading={reviewing}
                              onClick={() => review('confirmed')}
                            >
                              Confirm
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={XCircle}
                              disabled={reviewing}
                              onClick={() => review('dismissed')}
                            >
                              Dismiss
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={FileWarning}
                              disabled={reviewing}
                              onClick={() => review('needs_review')}
                            >
                              Needs review
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState
                  icon={SearchX}
                  title="No findings match these filters"
                  description="Clear the filters to see every recorded risk."
                />
              )}
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <Card className="shadow-none">
                <CardHeader title="Missing information" subtitle="Not counted as confirmed risk" />
                <CardBody>
                  {(assessment.missingInformation || []).length ? (
                    <ul className="space-y-3">
                      {assessment.missingInformation.map((item) => (
                        <li key={item.key || item.title} className="border-b border-line pb-2 last:border-0 last:pb-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-fg">{item.title}</p>
                            <Badge tone="neutral">needs review</Badge>
                          </div>
                          <p className="mt-1 text-xs text-fg-muted">{item.description}</p>
                          {item.suggestion && <p className="mt-1 text-xs text-primary">{item.suggestion}</p>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">Every checked topic was found in the documents.</p>
                  )}
                </CardBody>
              </Card>

              <Card className="shadow-none">
                <CardHeader title="Recommended actions" subtitle="Derived from the findings above" />
                <CardBody>
                  {(assessment.recommendedActions || []).length ? (
                    <ol className="space-y-3">
                      {assessment.recommendedActions.map((action, index) => (
                        <li key={`${action.action}-${index}`} className="flex gap-2 text-sm">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary">
                            {index + 1}
                          </span>
                          <span>
                            <span className="text-fg">{action.action}</span>
                            <span className="mt-0.5 block text-[11px] uppercase tracking-wide text-fg-subtle">
                              {action.priority}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-fg-muted">No actions were generated.</p>
                  )}
                </CardBody>
              </Card>
            </div>

            <div className="rounded-lg border border-line p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
                  <History size={16} /> Assessment history
                </h3>
                <span className="text-xs text-fg-muted">{history.length} version{history.length === 1 ? '' : 's'}</span>
              </div>
              {history.length ? (
                <ul className="divide-y divide-line">
                  {history.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                      <div>
                        <span className="font-medium text-fg">v{item.analysisVersion}</span>
                        <span className="ml-2 text-xs text-fg-muted">
                          {formatDateTime(item.completedAt || item.createdAt)} · {item.totalRisks} findings ·{' '}
                          {item.assessmentMode || item.analysisMode || 'rules'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-fg-muted">
                          {item.overallRiskScore}/100 · {item.overallRiskLabel}
                        </span>
                        {item.assessmentStatus === 'completed' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewVersion(item.analysisVersion)}
                          >
                            View
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-fg-muted">The first completed assessment appears here.</p>
              )}
            </div>

            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-fg-muted">
              <ShieldCheck size={14} className="mt-0.5 shrink-0" />
              Automated analysis of the tender text for bidding risk — not legal advice. Verify each finding
              against the cited page before relying on it in a bid.
            </p>
          </>
        )}
      </CardBody>
    </Card>
  );
}
