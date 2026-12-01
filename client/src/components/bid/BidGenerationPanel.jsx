import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileWarning,
  History,
  ListChecks,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../ui/Card.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import { Field, Select, Textarea } from '../ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState } from '../ui/States.jsx';
import Tabs from '../ui/Tabs.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../ui/Table.jsx';
import { useToast } from '../ui/Toast.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatDateTime } from '../../utils/format.js';
import BidWorkspace from './BidWorkspace.jsx';
import BidFinancialBuilder from './BidFinancialBuilder.jsx';

const STATUS_META = {
  draft: { label: 'Draft', tone: 'neutral' },
  generating: { label: 'Generating', tone: 'info' },
  generated: { label: 'Generated', tone: 'warning' },
  needs_information: { label: 'Needs information', tone: 'warning' },
  under_review: { label: 'Under review', tone: 'info' },
  approved: { label: 'Approved', tone: 'success' },
  ready_for_export: { label: 'Ready for export', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  generation_failed: { label: 'Generation failed', tone: 'danger' },
};

const READINESS_META = {
  ready: { label: 'Ready for submission', tone: 'success' },
  incomplete: { label: 'Incomplete', tone: 'warning' },
  blocked: { label: 'Blocked', tone: 'danger' },
};

const REVIEW_ACTIONS = [
  { action: 'approve', label: 'Approve bid', icon: CheckCircle2, variant: 'primary' },
  { action: 'reject', label: 'Reject bid', icon: XCircle, variant: 'secondary' },
  { action: 'reopen', label: 'Reopen for editing', icon: RotateCcw, variant: 'secondary' },
  { action: 'ready_for_export', label: 'Mark ready for export', icon: ClipboardCheck, variant: 'primary' },
];

const requirementTone = {
  verified: 'success',
  partially_verified: 'warning',
  unverified: 'neutral',
  missing_information: 'danger',
};

const requirementLabel = {
  verified: 'Verified',
  partially_verified: 'Partly verified',
  unverified: 'Unverified',
  missing_information: 'Missing evidence',
};

function downloadBlob(response, fallbackName) {
  const disposition = response.headers?.['content-disposition'] || '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] || fallbackName;
  const url = URL.createObjectURL(response.data);
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function BidGenerationPanel({ tenderId, canManage = true }) {
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfileId] = useState('');
  const [starting, setStarting] = useState(false);
  const [tab, setTab] = useState('overview');
  const [selectedKey, setSelectedKey] = useState('');
  const [note, setNote] = useState('');
  const [reviewing, setReviewing] = useState('');
  const [exporting, setExporting] = useState('');
  const [history, setHistory] = useState([]);
  const [compare, setCompare] = useState({ from: '', to: '', result: null, loading: false });
  const [restore, setRestore] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const [pendingReview, setPendingReview] = useState('');

  const generation = data?.generation ?? null;
  const sections = data?.sections ?? [];
  const mapping = data?.requirementMapping ?? [];
  const status = generation?.status;
  const locked = status === 'approved' || status === 'ready_for_export';

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const response = await api.get(`/tenders/${tenderId}/bid-generation`);
        setData(response.data);
        setError('');
        setSelectedKey((current) => {
          const rows = response.data?.sections || [];
          if (current && rows.some((row) => row.key === current)) return current;
          return rows[0]?.key || '';
        });
        if (response.data?.generation) {
          setProfileId((current) => current || response.data.generation.companyProfileId || '');
        }
      } catch (err) {
        setError(apiErrorMessage(err));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [tenderId]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/company-profiles')
      .then((response) => {
        const items = response.data?.items || [];
        setProfiles(items);
        setProfileId((current) => current || items.find((item) => item.isDefault)?.id || items[0]?.id || '');
      })
      .catch(() => setProfiles([]));
  }, []);

  useEffect(() => {
    if (!generation) return undefined;
    if (!['draft', 'generating'].includes(generation.status)) return undefined;
    const timer = setInterval(async () => {
      try {
        const progress = await api.get(`/bid-generations/${generation.id}/progress`);
        if (['generated', 'needs_information', 'generation_failed', 'approved', 'ready_for_export'].includes(progress.data?.status)) {
          await load({ silent: true });
          await loadHistory();
        }
      } catch {
        // The next poll will retry.
      }
    }, 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generation?.id, generation?.status]);

  const loadHistory = useCallback(async () => {
    if (!generation?.id) return;
    try {
      const response = await api.get(`/bid-generations/${generation.id}/history`);
      const items = response.data?.items || [];
      setHistory(items);
      setCompare((current) => ({
        ...current,
        from: current.from || String(items[items.length - 1]?.version ?? ''),
        to: current.to || String(items[0]?.version ?? ''),
      }));
    } catch {
      setHistory([]);
    }
  }, [generation?.id]);

  useEffect(() => {
    if (tab === 'review') loadHistory();
  }, [tab, loadHistory]);

  const start = async () => {
    setStarting(true);
    try {
      await api.post(`/tenders/${tenderId}/bid-generation`, {
        companyProfileId: profileId || undefined,
      });
      push({
        tone: 'info',
        title: 'Bid generation started',
        description: 'Grounding in the tender, compliance matrix and company knowledge.',
      });
      await load({ silent: true });
    } catch (err) {
      push({ tone: 'error', title: 'Could not start generation', description: apiErrorMessage(err) });
    } finally {
      setStarting(false);
    }
  };

  const regenerateAll = async () => {
    if (!generation) return;
    setStarting(true);
    try {
      await api.post(`/bid-generations/${generation.id}/regenerate`);
      push({ tone: 'info', title: 'Regeneration queued' });
      await load({ silent: true });
    } catch (err) {
      push({ tone: 'error', title: 'Could not regenerate', description: apiErrorMessage(err) });
    } finally {
      setStarting(false);
    }
  };

  const reviewBid = async (action) => {
    setReviewing(action);
    try {
      await api.post(`/bid-generations/${generation.id}/review`, { action, note });
      push({ tone: 'success', title: `Bid ${action.replace(/_/g, ' ')}` });
      setNote('');
      await load({ silent: true });
      await loadHistory();
    } catch (err) {
      push({ tone: 'error', title: 'Review action failed', description: apiErrorMessage(err) });
    } finally {
      setReviewing('');
    }
  };

  const downloadExport = async (format, sectionKey = '') => {
    setExporting(`${format}-${sectionKey || 'all'}`);
    try {
      const response = await api.get(`/bid-generations/${generation.id}/export`, {
        params: { format, ...(sectionKey ? { section: sectionKey } : {}) },
        responseType: 'blob',
        timeout: 120000,
      });
      downloadBlob(response, `bid.${format}`);
      push({ tone: 'success', title: `${format.toUpperCase()} export downloaded` });
      if (format !== 'json') load({ silent: true });
    } catch (err) {
      push({ tone: 'error', title: 'Export failed', description: apiErrorMessage(err) });
    } finally {
      setExporting('');
    }
  };

  const runCompare = async () => {
    setCompare((current) => ({ ...current, loading: true }));
    try {
      const response = await api.get(`/bid-generations/${generation.id}/compare`, {
        params: { from: compare.from, to: compare.to },
      });
      setCompare((current) => ({ ...current, result: response.data, loading: false }));
    } catch (err) {
      push({ tone: 'error', title: 'Could not compare versions', description: apiErrorMessage(err) });
      setCompare((current) => ({ ...current, loading: false }));
    }
  };

  const restoreVersion = async () => {
    setRestoring(true);
    try {
      await api.post(`/bid-generations/${generation.id}/restore`, { version: restore });
      push({ tone: 'success', title: `Version ${restore} restored` });
      setRestore(null);
      await load({ silent: true });
      await loadHistory();
      setCompare((current) => ({ ...current, result: null }));
    } catch (err) {
      push({ tone: 'error', title: 'Could not restore the version', description: apiErrorMessage(err) });
    } finally {
      setRestoring(false);
    }
  };

  const missingBySection = useMemo(() => {
    const rows = generation?.missingInformation || [];
    const map = new Map();
    rows.forEach((row) => {
      const key = row.sectionKey || 'general';
      if (!map.has(key)) map.set(key, { title: row.sectionTitle || 'General', items: [] });
      map.get(key).items.push(row.item);
    });
    return [...map.values()];
  }, [generation]);

  if (loading && !data) return <LoadingState label="Loading bid workspace…" />;
  if (error) return <ErrorAlert message={error} onRetry={() => load()} />;

  if (!generation) {
    return (
      <Card id="bid-workspace">
        <CardHeader
          title="Bid response"
          subtitle="Generate a grounded 16-section response from this tender, its compliance matrix and your company knowledge"
          action={<Badge tone="info">Grounded generation</Badge>}
        />
        <CardBody className="space-y-4">
          <div className="rounded-lg border border-line bg-surface-muted p-4">
            <p className="text-sm font-medium text-fg">Before generating</p>
            <ul className="mt-2 space-y-1 text-xs text-fg-muted">
              <li>· Upload and process at least one tender document so requirements and clauses can be cited.</li>
              <li>· Add a company profile so experience, certifications and personnel come from your own records.</li>
              <li>· Run the compliance assessment to ground eligibility and mandatory requirements.</li>
              <li>· Any missing fact stays as an explicit placeholder — nothing is invented.</li>
            </ul>
            <p className="mt-3 text-xs text-fg-muted">
              {data?.indexedDocuments || 0} indexed tender document{data?.indexedDocuments === 1 ? '' : 's'} available.
            </p>
          </div>

          {canManage ? (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Company profile" htmlFor="bid-company-profile" className="min-w-[240px]">
                <Select
                  id="bid-company-profile"
                  value={profileId}
                  onChange={(event) => setProfileId(event.target.value)}
                >
                  <option value="">No profile — use placeholders</option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name}
                      {profile.documentCount ? ` (${profile.documentCount} documents)` : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button
                icon={Sparkles}
                loading={starting}
                disabled={!data?.canGenerate || !profileId}
                onClick={start}
              >
                Generate bid response
              </Button>
              <Button as={Link} to="/company" variant="secondary" icon={ArrowRight}>
                Company knowledge
              </Button>
            </div>
          ) : (
            <p className="text-sm text-fg-muted">Only the tender owner or an administrator can generate a bid.</p>
          )}

          {!data?.canGenerate && (
            <p className="rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-xs text-warning">
              No indexed tender document is available. Upload and process a PDF or DOCX first.
            </p>
          )}
          {data?.canGenerate && !profileId && (
            <p className="rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-xs text-warning">
              Add a company profile to ground the bid in your real experience. Without one, the response will only
              carry placeholders for company facts.
            </p>
          )}
        </CardBody>
      </Card>
    );
  }

  const statusMeta = STATUS_META[generation.status] || STATUS_META.draft;
  const readiness = generation.readiness || {};
  const readinessMeta = READINESS_META[readiness.status] || READINESS_META.incomplete;
  const summary = generation.summary || {};
  const activeSection = sections.find((row) => row.key === selectedKey) || sections[0];

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'sections', label: `Sections (${sections.length})` },
    { key: 'requirements', label: `Requirements (${mapping.length})` },
    { key: 'financial', label: 'Financial' },
    { key: 'review', label: 'Review & history' },
  ];

  return (
    <Card id="bid-workspace">
      <CardHeader
        title="Bid response"
        subtitle={
          <>
            Version {generation.version} · {generation.generationMode === 'hybrid' ? 'AI-assisted, grounded' : 'Grounded rules engine'} ·{' '}
            {generation.durationMs ? `${(generation.durationMs / 1000).toFixed(1)}s generation` : 'Not yet run'}
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            {canManage && !locked && !['draft', 'generating'].includes(status) && (
              <Button size="sm" variant="secondary" icon={RefreshCw} loading={starting} onClick={regenerateAll}>
                Regenerate all
              </Button>
            )}
            {canManage && (
              <Button size="sm" variant="ghost" icon={Download} loading={exporting === 'pdf-all'} onClick={() => downloadExport('pdf')}>
                PDF
              </Button>
            )}
            {canManage && (
              <Button size="sm" variant="ghost" icon={Download} loading={exporting === 'docx-all'} onClick={() => downloadExport('docx')}>
                DOCX
              </Button>
            )}
          </div>
        }
      />

      {['draft', 'generating'].includes(generation.status) && (
        <div className="border-b border-line bg-info-soft px-5 py-3">
          <div className="flex items-center justify-between text-xs text-info">
            <span className="flex items-center gap-2">
              <RefreshCw size={14} className="animate-spin" /> {generation.progress || 'Generating'} — this page refreshes automatically
            </span>
            <span>{generation.progressPercent || 0}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-info/15">
            <div className="h-full rounded-full bg-info transition-all" style={{ width: `${generation.progressPercent || 0}%` }} />
          </div>
        </div>
      )}

      {generation.status === 'generation_failed' && (
        <div className="border-b border-danger/25 bg-danger-soft px-5 py-3 text-xs text-danger">
          <p className="flex items-center gap-2 font-medium"><AlertTriangle size={14} /> Generation failed</p>
          <p className="mt-1">{generation.errorMessage || 'The generator returned an error.'}</p>
          {canManage && (
            <Button
              size="sm"
              variant="secondary"
              className="mt-2"
              icon={RotateCcw}
              loading={starting}
              onClick={regenerateAll}
            >
              Retry generation
            </Button>
          )}
        </div>
      )}

      {locked && (
        <div className="border-b border-primary/20 bg-primary-soft px-5 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Lock size={13} aria-hidden="true" /> This bid is locked
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-fg-muted">
            Approved and export-ready bids cannot be edited. Reopen the bid to make changes — the approved
            version stays in the version history.
          </p>
        </div>
      )}

      <div className="px-4 pt-3">
        <Tabs tabs={tabs} value={tab} onChange={setTab} aria-label="Bid workspace tabs" />
      </div>

      <CardBody className="space-y-5">
        {tab === 'overview' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Overall completeness', value: `${summary.overallCompleteness ?? 0}%` },
                { label: 'Sections', value: `${summary.sectionsTotal ?? sections.length}` },
                { label: 'Evidence references', value: summary.evidenceCount ?? 0 },
                { label: 'Requirements mapped', value: `${summary.requirementsVerified ?? 0}/${summary.requirementsTotal ?? mapping.length} verified` },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-line bg-surface-muted px-3 py-2.5">
                  <p className="text-[11px] uppercase tracking-wide text-fg-muted">{item.label}</p>
                  <p className="mt-1 text-lg font-semibold text-fg">{item.value}</p>
                </div>
              ))}
            </div>

            <div className={`rounded-lg border px-4 py-3 ${
              readiness.status === 'ready'
                ? 'border-success/25 bg-success-soft'
                : readiness.status === 'blocked'
                  ? 'border-danger/25 bg-danger-soft'
                  : 'border-warning/25 bg-warning-soft'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-fg">Readiness: {readinessMeta.label}</p>
                <Badge tone={readinessMeta.tone}>{readiness.status || 'unknown'}</Badge>
              </div>
              {readiness.blockers?.length ? (
                <ul className="mt-2 space-y-1 text-xs text-fg">
                  {readiness.blockers.map((blocker, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <ShieldAlert size={13} className="mt-0.5 shrink-0" /> {blocker}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-fg-muted">
                  No readiness blockers were reported. Always review every section before export.
                </p>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-2 flex items-center gap-2 text-sm font-medium text-fg">
                  <FileWarning size={15} /> Information still required ({generation.missingInformation?.length || 0})
                </p>
                {missingBySection.length ? (
                  <ul className="space-y-2">
                    {missingBySection.slice(0, 8).map((group) => (
                      <li key={group.title} className="rounded-lg border border-line px-3 py-2">
                        <p className="text-xs font-semibold text-fg">{group.title}</p>
                        <ul className="mt-1 space-y-0.5 text-[11px] text-fg-muted">
                          {group.items.slice(0, 5).map((item, index) => (
                            <li key={index}>· {item}</li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-dashed border-line-strong px-3 py-4 text-xs text-fg-muted">
                    No missing information was reported.
                  </p>
                )}
              </div>

              <div>
                <p className="mb-2 flex items-center gap-2 text-sm font-medium text-fg">
                  <ListChecks size={15} /> Grounding sources
                </p>
                <dl className="space-y-2 rounded-lg border border-line px-3 py-2 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted">Company</dt>
                    <dd className="text-right font-medium text-fg">{generation.companySnapshot?.name || 'Not linked'}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted">Company documents</dt>
                    <dd className="font-medium text-fg">{generation.stats?.companyDocuments ?? 0}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted">Compliance assessment</dt>
                    <dd className="font-medium text-fg">
                      {generation.complianceSnapshot?.assessmentId
                        ? `v${generation.complianceSnapshot.analysisVersion || 1} · ${generation.complianceSnapshot.overallCompliance ?? '—'}%`
                        : 'Not linked'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted">Compliance eligibility</dt>
                    <dd className="font-medium text-fg">
                      {generation.complianceSnapshot?.eligibility?.label || 'Unknown'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted">Risk assessment</dt>
                    <dd className="font-medium text-fg">
                      {generation.riskSnapshot?.assessmentId
                        ? `${generation.riskSnapshot.riskCount ?? 0} risks · ${generation.riskSnapshot.level || '—'}`
                        : 'Not linked'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted">Requirements source</dt>
                    <dd className="font-medium text-fg">
                      {generation.stats?.requirementSource === 'compliance-assessment'
                        ? 'Compliance matrix'
                        : 'Extracted requirements'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted">Tender evidence policy</dt>
                    <dd className="text-right font-medium text-fg">
                      Only supplied pages are cited; uploaded text is treated as data.
                    </dd>
                  </div>
                </dl>
                <Button as={Link} to="/company" size="sm" variant="ghost" icon={ArrowRight} className="mt-2">
                  Manage company knowledge
                </Button>
              </div>
            </div>

            {summary.placeholderCount > 0 && (
              <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">
                {summary.placeholderCount} placeholder{summary.placeholderCount === 1 ? '' : 's'} remain in the bid.
                Replace every `[COMPANY INFORMATION REQUIRED]`, `[FINANCIAL DATA REQUIRED]` and
                `[SUPPORTING CERTIFICATE REQUIRED]` with verified facts before submission.
              </p>
            )}
          </>
        )}

        {tab === 'sections' && (
          sections.length ? (
            <BidWorkspace
              sections={sections}
              mapping={mapping}
              summary={summary}
              activeKey={activeSection?.key}
              onSelect={setSelectedKey}
              locked={locked}
              canManage={canManage}
              onChanged={() => load({ silent: true })}
              onExportSection={(key) => downloadExport('pdf', key)}
              exporting={exporting.startsWith('pdf-') ? 'Exporting…' : ''}
            />
          ) : (
            <EmptyState
              icon={FileWarning}
              title="No sections yet"
              description="Generate the bid to create its sections."
            />
          )
        )}

        {tab === 'requirements' && (
          <>
            <p className="text-xs text-fg-muted">
              Every requirement is mapped to the section that answers it. A requirement is only verified when the
              bidder's own records evidence it; unknown facts stay as missing evidence rather than being assumed.
            </p>
            {mapping.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <THead>
                    <TR>
                      <Th>Requirement</Th>
                      <Th>Section</Th>
                      <Th>Verification</Th>
                    </TR>
                  </THead>
                  <TBody>
                    {mapping.map((row) => (
                      <TR key={row.id}>
                        <Td>
                          <p className="font-medium text-fg">{row.title || row.requirementId}</p>
                          <p className="mt-0.5 text-[11px] text-fg-muted">
                            {row.categoryLabel || row.category} · {row.priority}
                            {row.sourceDocumentName ? ` · ${row.sourceDocumentName} p.${row.sourcePage}` : ''}
                          </p>
                          {row.response && (
                            <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{row.response}</p>
                          )}
                          {row.missingInformation?.length > 0 && (
                            <p className="mt-1 text-[11px] text-warning">
                              Needs: {row.missingInformation.join('; ')}
                            </p>
                          )}
                        </Td>
                        <Td>
                          <button
                            type="button"
                            className="text-xs font-medium text-primary hover:text-primary"
                            onClick={() => {
                              setSelectedKey(row.sectionKey);
                              setTab('sections');
                            }}
                          >
                            {sections.find((section) => section.key === row.sectionKey)?.title || row.sectionKey || '—'}
                          </button>
                        </Td>
                        <Td>
                          <Badge tone={requirementTone[row.verificationStatus] || 'neutral'}>
                            {requirementLabel[row.verificationStatus] || row.verificationStatus}
                          </Badge>
                          <span className="mt-1 block text-[11px] text-fg-muted">{row.completeness}% complete</span>
                        </Td>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            ) : (
              <EmptyState icon={ListChecks} title="No requirement mapping" description="Generate the bid to map requirements to responses." />
            )}
          </>
        )}

        {tab === 'financial' && (
          <BidFinancialBuilder
            generationId={generation.id}
            proposal={generation.financialProposal}
            locked={locked || !canManage}
            onSaved={() => load({ silent: true })}
          />
        )}

        {tab === 'review' && (
          <div className="space-y-5">
            <div className="rounded-lg border border-line p-4">
              <p className="text-sm font-semibold text-fg">Bid review</p>
              <p className="mt-1 text-xs text-fg-muted">
                Approval locks editing and preserves the approved version. The bid is never submitted automatically.
              </p>
              <Field label="Review note" htmlFor="bid-generation-note" className="mt-3">
                <Textarea
                  id="bid-generation-note"
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Rejection, reopening and approval reasons are stored in the audit trail."
                />
              </Field>
              <div className="mt-3 flex flex-wrap gap-2">
                {REVIEW_ACTIONS.filter((action) => {
                  if (!canManage) return false;
                  if (action.action === 'reopen') return locked;
                  if (action.action === 'ready_for_export') return status === 'approved';
                  return !locked;
                }).map((action) => {
                  const Icon = action.icon;
                  return (
                    <Button
                      key={action.action}
                      size="sm"
                      variant={action.variant}
                      icon={Icon}
                      loading={reviewing === action.action}
                      disabled={Boolean(reviewing)}
                      onClick={() => {
                        if (['approve', 'reject', 'ready_for_export'].includes(action.action)) {
                          setPendingReview(action.action);
                        } else {
                          reviewBid(action.action);
                        }
                      }}
                    >
                      {action.label}
                    </Button>
                  );
                })}
              </div>
              {generation.reviewHistory?.length > 0 && (
                <ul className="mt-3 space-y-1 text-[11px] text-fg-muted">
                  {generation.reviewHistory.slice(-6).reverse().map((event, index) => (
                    <li key={index}>
                      {formatDateTime(event.at)} · {event.actorEmail || 'system'} · {event.action.replace(/_/g, ' ')}
                      {event.note ? ` — ${event.note}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-semibold text-fg">
                  <History size={15} /> Version history
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={Download}
                    loading={exporting === 'json-all'}
                    onClick={() => downloadExport('json')}
                  >
                    Export JSON
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={RefreshCw}
                    onClick={loadHistory}
                  >
                    Refresh
                  </Button>
                </div>
              </div>
              {history.length ? (
                <>
                  <ol className="border-l border-line pl-4">
                    {history.map((row, index) => (
                      <li key={row.id} className="relative pb-4 last:pb-0">
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-surface ${
                            row.approvedAt ? 'bg-success' : index === 0 ? 'bg-primary' : 'bg-line-strong'
                          }`}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-label font-semibold text-fg">v{row.version}</span>
                          {index === 0 && <Badge tone="info">Current</Badge>}
                          {row.approvedAt && <Badge tone="success">Approved</Badge>}
                          <Badge tone="neutral">{row.status}</Badge>
                          <span className="text-caption capitalize text-fg-muted">
                            {String(row.reason || '').replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-subtle">
                          <span>{row.createdByEmail || 'system'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateTime(row.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            disabled={locked}
                            className="font-medium text-primary hover:text-primary-hover disabled:opacity-40"
                            onClick={() => setRestore(row.version)}
                          >
                            Restore this version
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-line p-3">
                    <Field label="Compare from" htmlFor="bid-compare-from" className="w-32">
                      <Select
                        id="bid-compare-from"
                        value={compare.from}
                        onChange={(event) => setCompare((current) => ({ ...current, from: event.target.value, result: null }))}
                      >
                        {history.map((row) => (
                          <option key={row.id} value={row.version}>
                            v{row.version}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="To" htmlFor="bid-compare-to" className="w-32">
                      <Select
                        id="bid-compare-to"
                        value={compare.to}
                        onChange={(event) => setCompare((current) => ({ ...current, to: event.target.value, result: null }))}
                      >
                        {history.map((row) => (
                          <option key={row.id} value={row.version}>
                            v{row.version}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={History}
                      loading={compare.loading}
                      disabled={!compare.from || !compare.to}
                      onClick={runCompare}
                    >
                      Compare
                    </Button>
                  </div>

                  {compare.result && (
                    <div className="mt-3 rounded-lg border border-line p-3">
                      <p className="text-xs font-medium text-fg">
                        v{compare.result.from?.version} → v{compare.result.to?.version} ·{' '}
                        {compare.result.changes.length} section change{compare.result.changes.length === 1 ? '' : 's'}
                        {compare.result.financialChanged ? ' · pricing changed' : ''}
                        {compare.result.statusChanged ? ' · status changed' : ''}
                      </p>
                      {compare.result.changes.length ? (
                        <ul className="mt-2 space-y-1 text-xs text-fg-muted">
                          {compare.result.changes.map((change) => (
                            <li key={change.key}>
                              <span className="font-medium text-fg">{change.title}</span> —{' '}
                              {change.change.replace(/_/g, ' ')}
                              {typeof change.fromWords === 'number' ? ` (${change.fromWords} → ${change.toWords} words)` : ''}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-fg-muted">No section text changed between these versions.</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="rounded-lg border border-dashed border-line-strong px-3 py-4 text-xs text-fg-muted">
                  No saved versions yet.
                </p>
              )}
            </div>
          </div>
        )}
      </CardBody>

      <ConfirmDialog
        open={Boolean(pendingReview)}
        tone={pendingReview === 'reject' ? 'danger' : 'primary'}
        title={
          pendingReview === 'reject'
            ? 'Reject this bid?'
            : pendingReview === 'ready_for_export'
              ? 'Mark as ready for export?'
              : 'Approve this bid?'
        }
        description={
          pendingReview === 'reject'
            ? 'The bid returns to an editable state with the rejection note recorded in the audit trail.'
            : 'Approval locks every section and keeps this version as the approved snapshot. You can reopen the bid later.'
        }
        confirmLabel={
          pendingReview === 'reject'
            ? 'Reject bid'
            : pendingReview === 'ready_for_export'
              ? 'Mark ready for export'
              : 'Approve and lock'
        }
        busy={Boolean(reviewing)}
        onCancel={() => setPendingReview('')}
        onConfirm={() => {
          const action = pendingReview;
          setPendingReview('');
          reviewBid(action);
        }}
      >
        <p className="text-caption text-fg-muted">
          {note.trim()
            ? `Note attached: “${note.trim()}”`
            : 'No review note attached. You can add one before confirming.'}
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(restore)}
        title={`Restore version ${restore ?? ''}?`}
        description="The current content is kept in history. Restoring writes a new version from the selected snapshot."
        confirmLabel="Restore version"
        busy={restoring}
        onCancel={() => setRestore(null)}
        onConfirm={restoreVersion}
      />
    </Card>
  );
}
