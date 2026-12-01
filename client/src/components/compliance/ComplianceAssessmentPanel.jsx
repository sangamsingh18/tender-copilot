import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Filter,
  History,
  MinusCircle,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../ui/Card.jsx';
import { Field, Input, Select, Textarea } from '../ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState } from '../ui/States.jsx';
import { Table, TBody, Td, THead, Th, TR } from '../ui/Table.jsx';
import { useToast } from '../ui/Toast.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatDateTime } from '../../utils/format.js';

export const COMPLIANCE_CATEGORY_LABELS = {
  technical: 'Technical',
  financial: 'Financial',
  legal: 'Legal',
  company_eligibility: 'Company eligibility',
  experience: 'Experience',
  certifications: 'Certifications',
  manpower: 'Manpower',
  equipment: 'Equipment',
  documentation: 'Documentation',
  submission: 'Submission',
  delivery: 'Delivery and execution',
  other: 'Other mandatory conditions',
};

export const COMPLIANCE_STATUS_META = {
  compliant: { label: 'Compliant', style: 'bg-success-soft text-success ring-emerald-200' },
  partially_compliant: { label: 'Partially compliant', style: 'bg-warning-soft text-warning ring-amber-200' },
  non_compliant: { label: 'Non-compliant', style: 'bg-danger-soft text-danger ring-red-200' },
  needs_review: { label: 'Needs review', style: 'bg-violet-50 text-violet-700 ring-violet-200' },
  not_verifiable: { label: 'Not verifiable', style: 'bg-bg-subtle text-fg-muted ring-line' },
};

const REVIEW_META = {
  pending: { label: 'Pending', style: 'bg-bg-subtle text-fg-muted ring-line' },
  approved: { label: 'Approved', style: 'bg-success-soft text-success ring-emerald-200' },
  rejected: { label: 'Rejected', style: 'bg-danger-soft text-danger ring-red-200' },
  overridden: { label: 'Overridden', style: 'bg-info-soft text-info ring-sky-200' },
  evidence_added: { label: 'Evidence added', style: 'bg-primary-soft text-primary ring-primary/20' },
};

const PRIORITY_STYLE = {
  mandatory: 'bg-danger-soft text-danger ring-red-200',
  important: 'bg-warning-soft text-warning ring-amber-200',
  optional: 'bg-bg-subtle text-fg-muted ring-line',
};

const emptyFilters = { search: '', category: '', status: '', priority: '', documentId: '' };
const PAGE_SIZE = 10;

function ComplianceStatusBadge({ status }) {
  const meta = COMPLIANCE_STATUS_META[status] || COMPLIANCE_STATUS_META.not_verifiable;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.style}`}>
      {meta.label}
    </span>
  );
}

function PriorityBadge({ priority }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${PRIORITY_STYLE[priority] || PRIORITY_STYLE.important}`}>
      {priority}
    </span>
  );
}

function parseList(value, fields) {
  return String(value || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((part) => part.trim());
      const row = {};
      fields.forEach((field, index) => {
        if (parts[index]) row[field] = parts[index];
      });
      return row;
    });
}

function listToText(items, fields) {
  return (items || []).map((item) => fields.map((field) => item[field] ?? '').join(' | ')).join('\n');
}

const emptyProfile = {
  companyName: '',
  registrationNumber: '',
  taxId: '',
  yearsExperience: '',
  annualTurnover: '',
  currency: 'USD',
  workforce: '',
  certificationsText: '',
  licencesText: '',
  keyPersonnelText: '',
  equipmentText: '',
  documentsText: '',
  acceptsTenderTerms: false,
  notes: '',
};

export default function ComplianceAssessmentPanel({ tenderId, canManage = true }) {
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [history, setHistory] = useState([]);
  const [viewVersion, setViewVersion] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [sort, setSort] = useState('sequence');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewStatus, setReviewStatus] = useState('compliant');
  const [reviewing, setReviewing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState(emptyProfile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [evidenceForm, setEvidenceForm] = useState({ documentId: '', page: '', text: '', label: '' });

  const assessment = data?.assessment ?? null;
  const requirements = useMemo(() => data?.requirements ?? [], [data]);
  const status = assessment?.assessmentStatus;

  const load = useCallback(
    async ({ silent = false, version = viewVersion } = {}) => {
      if (!silent) setLoading(true);
      try {
        const response = await api.get(`/tenders/${tenderId}/compliance-assessment`, {
          params: version ? { version } : {},
        });
        setData(response.data);
        setError('');
        const rows = response.data?.requirements ?? [];
        setSelectedId((current) => {
          if (current && rows.some((row) => row.id === current)) return current;
          return rows[0]?.id ?? null;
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
      const response = await api.get(`/tenders/${tenderId}/compliance-assessment/history`);
      setHistory(response.data.items ?? []);
    } catch {
      // History is supplementary.
    }
  }, [tenderId]);

  const loadProfile = useCallback(async () => {
    try {
      const response = await api.get(`/tenders/${tenderId}/bidder-profile`);
      const value = response.data?.profile ?? null;
      setProfile(value);
      setProfileForm({
        companyName: value?.companyName ?? '',
        registrationNumber: value?.registrationNumber ?? '',
        taxId: value?.taxId ?? '',
        yearsExperience: value?.yearsExperience ?? '',
        annualTurnover: value?.annualTurnover ?? '',
        currency: value?.currency ?? 'USD',
        workforce: value?.workforce ?? '',
        certificationsText: listToText(value?.certifications, ['name', 'issuer', 'validUntil']),
        licencesText: listToText(value?.licences, ['name', 'authority', 'validUntil']),
        keyPersonnelText: listToText(value?.keyPersonnel, ['role', 'count', 'qualification']),
        equipmentText: listToText(value?.equipment, ['name', 'quantity']),
        documentsText: listToText(value?.documents, ['name', 'reference']),
        acceptsTenderTerms: Boolean(value?.acceptsTenderTerms),
        notes: value?.notes ?? '',
      });
    } catch {
      // A missing profile is normal; the matrix then reports NOT_VERIFIABLE.
    }
  }, [tenderId]);

  useEffect(() => {
    load();
    loadHistory();
    loadProfile();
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

  const runAssessment = async (path, body) => {
    setStarting(true);
    try {
      await api.post(path, body);
      setViewVersion(null);
      push({ tone: 'success', title: 'Compliance assessment started' });
      await load({ version: null });
      await loadHistory();
    } catch (err) {
      push({ tone: 'error', title: 'Could not start the assessment', description: apiErrorMessage(err) });
    } finally {
      setStarting(false);
    }
  };

  const analyze = () => runAssessment(`/tenders/${tenderId}/compliance-assessment`);
  const reassess = () => {
    if (!assessment) return;
    runAssessment(`/compliance-assessments/${assessment.id}/reassess`);
  };
  const retry = () => {
    if (!assessment) return;
    runAssessment(`/compliance-assessments/${assessment.id}/retry`);
  };

  const download = async (format) => {
    if (!assessment) return;
    setDownloading(format);
    try {
      const response = await api.get(`/compliance-assessments/${assessment.id}/report`, {
        params: { format },
        responseType: 'blob',
        timeout: 120000,
      });
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = `compliance-${format}-v${assessment.analysisVersion}.${format === 'csv' ? 'csv' : 'pdf'}`;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      push({ tone: 'success', title: `${format.toUpperCase()} downloaded` });
    } catch (err) {
      push({ tone: 'error', title: `Could not build the ${format.toUpperCase()}`, description: apiErrorMessage(err) });
    } finally {
      setDownloading('');
    }
  };

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      await api.put(`/tenders/${tenderId}/bidder-profile`, {
        companyName: profileForm.companyName,
        registrationNumber: profileForm.registrationNumber,
        taxId: profileForm.taxId,
        yearsExperience: profileForm.yearsExperience === '' ? null : Number(profileForm.yearsExperience),
        annualTurnover: profileForm.annualTurnover === '' ? null : Number(profileForm.annualTurnover),
        currency: profileForm.currency,
        workforce: profileForm.workforce === '' ? null : Number(profileForm.workforce),
        certifications: parseList(profileForm.certificationsText, ['name', 'issuer', 'validUntil']),
        licences: parseList(profileForm.licencesText, ['name', 'authority', 'validUntil']),
        keyPersonnel: parseList(profileForm.keyPersonnelText, ['role', 'count', 'qualification']).map((row) => ({
          ...row,
          count: Number(row.count) || 1,
        })),
        equipment: parseList(profileForm.equipmentText, ['name', 'quantity']).map((row) => ({
          ...row,
          quantity: Number(row.quantity) || 1,
        })),
        documents: parseList(profileForm.documentsText, ['name', 'reference']),
        acceptsTenderTerms: profileForm.acceptsTenderTerms,
        notes: profileForm.notes,
      });
      push({ tone: 'success', title: 'Bidder profile saved', description: 'Run a new assessment to apply it.' });
      await loadProfile();
    } catch (err) {
      push({ tone: 'error', title: 'Could not save the bidder profile', description: apiErrorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const filtered = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    const rows = requirements.filter((row) => {
      if (filters.category && row.category !== filters.category) return false;
      if (filters.status && row.status !== filters.status) return false;
      if (filters.priority && row.priority !== filters.priority) return false;
      if (filters.documentId && row.sourceDocumentId !== filters.documentId) return false;
      if (!term) return true;
      return (
        row.title.toLowerCase().includes(term) ||
        row.sourceText.toLowerCase().includes(term) ||
        (row.requirementId || '').toLowerCase().includes(term)
      );
    });
    const direction = sort.endsWith('Desc') ? -1 : 1;
    const key = sort.replace(/(Asc|Desc)$/, '');
    return [...rows].sort((left, right) => {
      if (key === 'priority') {
        const order = { mandatory: 0, important: 1, optional: 2 };
        return (order[left.priority] - order[right.priority]) * direction;
      }
      if (key === 'status') return String(left.status).localeCompare(String(right.status)) * direction;
      if (key === 'category') return String(left.category).localeCompare(String(right.category)) * direction;
      if (key === 'confidence') return ((left.confidence || 0) - (right.confidence || 0)) * direction;
      return (left.sequence - right.sequence) * direction;
    });
  }, [requirements, filters, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selected = visible.find((row) => row.id === selectedId) || visible[0] || null;

  useEffect(() => {
    setReviewNote(selected?.reviewerComment ?? '');
    if (selected?.status) setReviewStatus(selected.status);
  }, [selected?.id, selected?.reviewerComment, selected?.status]);

  const review = async (payload) => {
    if (!selected) return;
    setReviewing(true);
    try {
      const response = await api.patch(`/compliance-requirements/${selected.id}/review`, payload);
      const updated = response.data.requirement;
      setData((current) => ({
        ...current,
        requirements: (current?.requirements ?? []).map((row) => (row.id === updated.id ? updated : row)),
      }));
      setReviewNote(updated.reviewerComment ?? '');
      setEvidenceForm({ documentId: '', page: '', text: '', label: '' });
      push({ tone: 'success', title: 'Review saved' });
      await loadHistory();
    } catch (err) {
      push({ tone: 'error', title: 'Could not save the review', description: apiErrorMessage(err) });
    } finally {
      setReviewing(false);
    }
  };

  const attachEvidence = async () => {
    if (!selected) return;
    await review({
      action: 'attach_evidence',
      note: reviewNote,
      evidence: {
        documentId: evidenceForm.documentId,
        page: Number(evidenceForm.page),
        text: evidenceForm.text,
        label: evidenceForm.label || 'Reviewer evidence',
      },
    });
  };

  if (loading && !data) {
    return (
      <Card>
        <CardHeader title="Compliance assessment" subtitle="Requirement-by-requirement eligibility matrix" />
        <LoadingState label="Loading compliance assessment…" />
      </Card>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <CardHeader title="Compliance assessment" />
        <CardBody>
          <ErrorAlert message={error} onRetry={() => load()} />
        </CardBody>
      </Card>
    );
  }

  const busy = status === 'queued' || status === 'running';
  const totals = assessment?.totals ?? {};
  const categories = assessment?.categoryScores ?? [];
  const documents = assessment?.documents ?? [];

  return (
    <Card>
      <CardHeader
        title="Compliance assessment"
        subtitle="Every mandatory requirement evaluated against tender evidence and the bidder profile"
        action={
          <div className="flex flex-wrap gap-2">
            {assessment?.assessmentStatus === 'completed' && (
              <>
                <Button variant="secondary" size="sm" icon={Download} loading={downloading === 'csv'} onClick={() => download('csv')}>
                  CSV matrix
                </Button>
                <Button variant="secondary" size="sm" icon={Download} loading={downloading === 'pdf'} onClick={() => download('pdf')}>
                  PDF report
                </Button>
              </>
            )}
            {canManage && (
              <Button
                size="sm"
                icon={busy ? RefreshCw : assessment ? RefreshCw : Sparkles}
                loading={starting}
                disabled={busy || data?.canAssess === false}
                onClick={assessment ? reassess : analyze}
              >
                {assessment ? 'Reassess' : 'Assess compliance'}
              </Button>
            )}
          </div>
        }
      />
      <CardBody className="space-y-6">
        {data?.canAssess === false && (
          <p className="rounded-lg border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-warning">
            {data?.indexedDocuments
              ? 'No extracted requirements are available. Reprocess the tender documents so requirements are extracted, then run the assessment.'
              : 'No indexed documents are available. Open a completed document, index it for AI, then run the compliance assessment.'}
          </p>
        )}

        {busy && (
          <div className="flex items-start gap-3 rounded-lg border border-info/25 bg-info-soft px-4 py-3 text-sm text-info">
            <RefreshCw size={17} className="mt-0.5 animate-spin" />
            <div>
              <p className="font-medium">{status === 'queued' ? 'Assessment queued' : 'Evaluating requirements'}</p>
              <p className="text-xs text-info">
                {assessment?.progress?.replace(/-/g, ' ') || 'collecting requirements'} · version {assessment?.analysisVersion}.
                This page refreshes automatically.
              </p>
            </div>
          </div>
        )}

        {status === 'failed' && (
          <div className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5" />
              <div className="space-y-2">
                <p className="font-medium">The compliance assessment failed</p>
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
            icon={ClipboardCheck}
            title="No compliance assessment yet"
            description="Assess every extracted tender requirement against the bidder profile and produce an evidence-backed compliance matrix."
            action={canManage && <Button icon={Sparkles} loading={starting} disabled={data?.canAssess === false} onClick={analyze}>Assess compliance</Button>}
          />
        )}

        {assessment?.assessmentStatus === 'completed' && (
          <>
            {viewVersion && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-muted px-4 py-2 text-xs text-fg-muted">
                <span>Viewing version {assessment.analysisVersion} of {history.length || '—'}</span>
                <Button variant="ghost" size="sm" onClick={() => setViewVersion(null)}>Back to latest</Button>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
              <div className="rounded-xl border border-line bg-surface-muted/60 p-5">
                <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Overall compliance</p>
                <div className="mt-2 flex items-end gap-2">
                  <span className="text-4xl font-semibold text-fg">{assessment.overallCompliance}%</span>
                  <span className="pb-1 text-sm text-fg-muted">weighted</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                    assessment.eligibility?.eligible
                      ? 'bg-success-soft text-success ring-emerald-200'
                      : 'bg-violet-50 text-violet-700 ring-violet-200'
                  }`}>
                    {assessment.eligibility?.label || 'Eligibility pending'}
                  </span>
                  <span className="text-xs text-fg-muted">{assessment.mandatoryCompliance}% mandatory</span>
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-xs text-fg-muted">Requirements</dt><dd className="font-semibold text-fg">{totals.total ?? 0}</dd></div>
                  <div><dt className="text-xs text-fg-muted">Compliant</dt><dd className="font-semibold text-success">{totals.compliant ?? 0}</dd></div>
                  <div><dt className="text-xs text-fg-muted">Partially compliant</dt><dd className="font-semibold text-warning">{totals.partiallyCompliant ?? 0}</dd></div>
                  <div><dt className="text-xs text-fg-muted">Non-compliant</dt><dd className="font-semibold text-danger">{totals.nonCompliant ?? 0}</dd></div>
                  <div><dt className="text-xs text-fg-muted">Not verifiable</dt><dd className="font-semibold text-fg-muted">{totals.notVerifiable ?? 0}</dd></div>
                  <div><dt className="text-xs text-fg-muted">Needs review</dt><dd className="font-semibold text-violet-700">{totals.needsReview ?? 0}</dd></div>
                </dl>
                <p className="mt-4 text-[11px] leading-relaxed text-fg-muted">
                  {assessment.evaluationMode === 'hybrid'
                    ? 'Deterministic statuses, LLM-rephrased explanations verified against the evidence.'
                    : 'Fully deterministic evaluation. No LLM key configured.'}{' '}
                  Version {assessment.analysisVersion} · {formatDateTime(assessment.completedAt)}
                </p>
              </div>

              <div className="rounded-xl border border-line p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Eligibility readiness</p>
                  <span className="text-xs text-fg-muted">
                    {assessment.eligibility?.blockingCount || 0} mandatory blocker(s)
                  </span>
                </div>
                {(assessment.eligibility?.reasons || []).length ? (
                  <ul className="mt-3 space-y-2">
                    {assessment.eligibility.reasons.slice(0, 5).map((reason) => (
                      <li key={`${reason.requirementId}-${reason.title}`} className="rounded-lg border border-violet-200 bg-violet-50/50 px-3 py-2">
                        <p className="text-xs font-medium text-fg">{reason.title}</p>
                        <p className="mt-0.5 text-[11px] text-fg-muted">{reason.reason}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 flex items-center gap-2 text-sm text-success">
                    <CheckCircle2 size={16} /> Every mandatory requirement is fully compliant.
                  </p>
                )}
                <p className="mt-4 text-sm leading-relaxed text-fg-muted">{assessment.executiveSummary}</p>
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-fg">Category breakdown</h3>
                <span className="text-xs text-fg-muted">{categories.length} categories assessed</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {categories.map((row) => (
                  <div key={row.key} className="rounded-lg border border-line p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-fg">{COMPLIANCE_CATEGORY_LABELS[row.key] || row.label}</span>
                      <span className="text-fg-muted">{row.score}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bg-subtle">
                      <div
                        className={`h-full rounded-full ${row.score >= 85 ? 'bg-success' : row.score >= 50 ? 'bg-warning' : 'bg-danger'}`}
                        style={{ width: `${Math.max(row.score, row.total ? 2 : 0)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-fg-muted">
                      {row.total} requirement{row.total === 1 ? '' : 's'} · {row.mandatory} mandatory
                      {row.blocking ? ` · ${row.blocking} blocking` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-line">
              <button
                type="button"
                className="flex w-full items-center justify-between px-4 py-3 text-left"
                onClick={() => setProfileOpen((value) => !value)}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-fg">
                  <UserCheck size={16} /> Bidder profile
                </span>
                <span className="text-xs text-fg-muted">
                  {profile ? `${profile.companyName || 'Profile saved'} · ${profile.yearsExperience ?? 0} years` : 'Not provided — requirements will be not verifiable'} {profileOpen ? '▾' : '▸'}
                </span>
              </button>
              {profileOpen && (
                <div className="space-y-4 border-t border-line px-4 py-4">
                  <p className="text-xs text-fg-muted">
                    Everything here is entered by you; the assessor never invents company data. Lists use one item per line with
                    fields separated by <code className="rounded bg-bg-subtle px-1">|</code>.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Company name" htmlFor="bidder-company"><Input id="bidder-company" value={profileForm.companyName} onChange={(e) => setProfileForm({ ...profileForm, companyName: e.target.value })} /></Field>
                    <Field label="Registration number" htmlFor="bidder-reg"><Input id="bidder-reg" value={profileForm.registrationNumber} onChange={(e) => setProfileForm({ ...profileForm, registrationNumber: e.target.value })} /></Field>
                    <Field label="Years of experience" htmlFor="bidder-years"><Input id="bidder-years" type="number" min="0" value={profileForm.yearsExperience} onChange={(e) => setProfileForm({ ...profileForm, yearsExperience: e.target.value })} /></Field>
                    <Field label="Annual turnover" htmlFor="bidder-turnover"><Input id="bidder-turnover" type="number" min="0" value={profileForm.annualTurnover} onChange={(e) => setProfileForm({ ...profileForm, annualTurnover: e.target.value })} /></Field>
                    <Field label="Currency" htmlFor="bidder-currency"><Input id="bidder-currency" value={profileForm.currency} onChange={(e) => setProfileForm({ ...profileForm, currency: e.target.value.toUpperCase() })} /></Field>
                    <Field label="Workforce" htmlFor="bidder-workforce"><Input id="bidder-workforce" type="number" min="0" value={profileForm.workforce} onChange={(e) => setProfileForm({ ...profileForm, workforce: e.target.value })} /></Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Certifications (name | issuer | valid until)" htmlFor="bidder-certs"><Textarea id="bidder-certs" rows={3} value={profileForm.certificationsText} onChange={(e) => setProfileForm({ ...profileForm, certificationsText: e.target.value })} /></Field>
                    <Field label="Licences (name | authority | valid until)" htmlFor="bidder-licences"><Textarea id="bidder-licences" rows={3} value={profileForm.licencesText} onChange={(e) => setProfileForm({ ...profileForm, licencesText: e.target.value })} /></Field>
                    <Field label="Key personnel (role | count | qualification)" htmlFor="bidder-personnel"><Textarea id="bidder-personnel" rows={3} value={profileForm.keyPersonnelText} onChange={(e) => setProfileForm({ ...profileForm, keyPersonnelText: e.target.value })} /></Field>
                    <Field label="Equipment (name | quantity)" htmlFor="bidder-equipment"><Textarea id="bidder-equipment" rows={3} value={profileForm.equipmentText} onChange={(e) => setProfileForm({ ...profileForm, equipmentText: e.target.value })} /></Field>
                    <Field label="Document register (name | reference)" htmlFor="bidder-docs" className="sm:col-span-2"><Textarea id="bidder-docs" rows={3} value={profileForm.documentsText} onChange={(e) => setProfileForm({ ...profileForm, documentsText: e.target.value })} /></Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-fg">
                    <input
                      type="checkbox"
                      checked={profileForm.acceptsTenderTerms}
                      onChange={(e) => setProfileForm({ ...profileForm, acceptsTenderTerms: e.target.checked })}
                    />
                    The bidder accepts the tender's technical and contractual terms
                  </label>
                  <div className="flex justify-end">
                    <Button size="sm" loading={savingProfile} onClick={saveProfile} disabled={!canManage}>Save bidder profile</Button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <h3 className="text-sm font-semibold text-fg">Compliance matrix</h3>
                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-fg-subtle" />
                    <Input
                      aria-label="Search requirements"
                      className="w-56 pl-8 text-xs"
                      placeholder="Search requirements…"
                      value={filters.search}
                      onChange={(event) => { setFilters({ ...filters, search: event.target.value }); setPage(1); }}
                    />
                  </div>
                  <Select aria-label="Filter by category" className="w-auto text-xs" value={filters.category} onChange={(event) => { setFilters({ ...filters, category: event.target.value }); setPage(1); }}>
                    <option value="">All categories</option>
                    {Object.entries(COMPLIANCE_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </Select>
                  <Select aria-label="Filter by status" className="w-auto text-xs" value={filters.status} onChange={(event) => { setFilters({ ...filters, status: event.target.value }); setPage(1); }}>
                    <option value="">All statuses</option>
                    {Object.entries(COMPLIANCE_STATUS_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
                  </Select>
                  <Select aria-label="Filter by priority" className="w-auto text-xs" value={filters.priority} onChange={(event) => { setFilters({ ...filters, priority: event.target.value }); setPage(1); }}>
                    <option value="">All priorities</option>
                    <option value="mandatory">Mandatory</option>
                    <option value="important">Important</option>
                    <option value="optional">Optional</option>
                  </Select>
                  <Select aria-label="Filter by document" className="w-auto max-w-[12rem] text-xs" value={filters.documentId} onChange={(event) => { setFilters({ ...filters, documentId: event.target.value }); setPage(1); }}>
                    <option value="">All documents</option>
                    {documents.map((document) => <option key={document.documentId} value={document.documentId}>{document.documentName}</option>)}
                  </Select>
                  <Select aria-label="Sort requirements" className="w-auto text-xs" value={sort} onChange={(event) => setSort(event.target.value)}>
                    <option value="sequence">Original order</option>
                    <option value="priority">Priority</option>
                    <option value="status">Status</option>
                    <option value="confidenceDesc">Confidence (high → low)</option>
                  </Select>
                </div>
              </div>

              {visible.length ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                  <div className="overflow-hidden rounded-lg border border-line">
                    <div className="overflow-x-auto">
                      <Table>
                        <THead>
                          <TR>
                            <Th>Requirement</Th>
                            <Th>Priority</Th>
                            <Th>Status</Th>
                            <Th>Source</Th>
                            <Th>Review</Th>
                          </TR>
                        </THead>
                        <TBody>
                          {visible.map((row) => (
                            <TR key={row.id} className={`cursor-pointer ${selected?.id === row.id ? 'bg-primary-soft' : ''}`} onClick={() => setSelectedId(row.id)}>
                              <Td>
                                <span className="block max-w-[20rem] font-medium text-fg">{row.title}</span>
                                <span className="block text-[11px] text-fg-muted">
                                  {row.requirementId} · {COMPLIANCE_CATEGORY_LABELS[row.category] || row.category}
                                </span>
                              </Td>
                              <Td><PriorityBadge priority={row.priority} /></Td>
                              <Td><ComplianceStatusBadge status={row.status} /></Td>
                              <Td>
                                <span className="block max-w-[9rem] truncate text-[11px] text-fg-muted" title={row.sourceDocumentName}>{row.sourceDocumentName}</span>
                                <span className="block text-[11px] text-fg-subtle">p. {row.sourcePage}</span>
                              </Td>
                              <Td>
                                <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${(REVIEW_META[row.reviewerStatus] || REVIEW_META.pending).style}`}>
                                  {(REVIEW_META[row.reviewerStatus] || REVIEW_META.pending).label}
                                </span>
                              </Td>
                            </TR>
                          ))}
                        </TBody>
                      </Table>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-xs text-fg-muted">
                      <span>{filtered.length} requirement{filtered.length === 1 ? '' : 's'} · page {currentPage} of {pages}</span>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
                        <Button variant="ghost" size="sm" disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next</Button>
                      </div>
                    </div>
                  </div>

                  {selected && (
                    <div className="rounded-xl border border-line p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-fg-muted">{selected.requirementId} · {COMPLIANCE_CATEGORY_LABELS[selected.category] || selected.category}</p>
                          <h4 className="text-sm font-semibold text-fg">{selected.title}</h4>
                        </div>
                        <ComplianceStatusBadge status={selected.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-fg-muted">
                        {selected.priority} · confidence {Math.round((selected.confidence || 0) * 100)}% · section {selected.sectionReference}
                      </p>

                      <div className="mt-3 space-y-3 text-sm">
                        <div className="rounded-lg bg-surface-muted p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Original tender clause</p>
                          <p className="mt-1 text-xs italic leading-relaxed text-fg">“{selected.sourceText}”</p>
                          <Link to={`/documents/${selected.sourceDocumentId}?page=${selected.sourcePage}`} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary">
                            {selected.sourceDocumentName} p. {selected.sourcePage} — open source page <ExternalLink size={12} />
                          </Link>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">AI evaluation</p>
                          <p className="text-xs text-fg">{selected.explanation}</p>
                          <p className="mt-1 text-[11px] text-fg-muted">
                            Machine status: {COMPLIANCE_STATUS_META[selected.aiStatus]?.label || selected.aiStatus}
                            {selected.explanationSource === 'llm' ? ' · explanation rephrased by the model' : ' · deterministic explanation'}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Evaluation criteria</p>
                          <p className="text-xs text-fg-muted">{selected.evaluationCriteria}</p>
                          <p className="mt-1 text-[11px] text-fg-muted">Required evidence: {selected.requiredEvidence}</p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Supporting evidence</p>
                          {(selected.evidence || []).length ? (
                            <ul className="mt-1 space-y-2">
                              {selected.evidence.map((item, index) => (
                                <li key={`${item.label}-${index}`} className="rounded-lg border border-line px-2.5 py-2">
                                  <p className="text-[11px] font-medium text-fg-muted">
                                    {item.source === 'bidder-profile' ? 'Bidder profile' : item.source === 'attachment' ? 'Reviewer attachment' : 'Tender document'}
                                    {item.documentId && ` · ${item.documentName} p. ${item.page}`}
                                  </p>
                                  <p className="mt-0.5 text-xs text-fg">“{item.text}”</p>
                                  {item.documentId && (
                                    <Link to={`/documents/${item.documentId}?page=${item.page}`} className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary">
                                      Open cited page <ExternalLink size={11} />
                                    </Link>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-fg-muted">No supporting evidence was found for this requirement.</p>
                          )}
                        </div>

                        {(selected.missingEvidence || []).length > 0 && (
                          <div className="rounded-lg border border-violet-200 bg-violet-50/60 p-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-700">Missing evidence</p>
                            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-fg">
                              {selected.missingEvidence.map((item, index) => <li key={index}>{item}</li>)}
                            </ul>
                          </div>
                        )}

                        {selected.recommendedAction && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Recommended action</p>
                            <p className="text-xs text-fg">{selected.recommendedAction}</p>
                          </div>
                        )}

                        {selected.conflict && (
                          <p className="rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-xs text-warning">{selected.conflictNote}</p>
                        )}
                      </div>

                      {(selected.reviewHistory || []).length > 0 && (
                        <div className="mt-3 border-t border-line pt-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Review history</p>
                          <ul className="mt-1 space-y-1">
                            {selected.reviewHistory.map((event, index) => (
                              <li key={index} className="text-[11px] text-fg-muted">
                                <span className="font-medium text-fg">{event.actorEmail || 'user'}</span> {event.action.replace(/_/g, ' ')}
                                {event.fromStatus && event.toStatus && event.fromStatus !== event.toStatus ? ` (${event.fromStatus} → ${event.toStatus})` : ''}
                                {' · '}{formatDateTime(event.at)}
                                {event.note ? ` — ${event.note}` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {canManage && (
                        <div className="mt-3 space-y-3 border-t border-line pt-3">
                          <Field label="Reviewer comment" htmlFor={`compliance-note-${selected.id}`}>
                            <Input id={`compliance-note-${selected.id}`} value={reviewNote} maxLength={2000} placeholder="Optional note for the bid team" onChange={(event) => setReviewNote(event.target.value)} />
                          </Field>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" icon={CheckCircle2} loading={reviewing} onClick={() => review({ action: 'approve', note: reviewNote })}>Approve</Button>
                            <Button size="sm" variant="secondary" icon={XCircle} disabled={reviewing} onClick={() => review({ action: 'reject', note: reviewNote || 'Rejected after review' })}>Reject</Button>
                            <Button size="sm" variant="ghost" icon={RefreshCw} disabled={reviewing} onClick={() => review({ action: 'request_reassessment', note: reviewNote })}>Request reassessment</Button>
                          </div>
                          <div className="flex flex-wrap items-end gap-2">
                            <Field label="Change status" htmlFor={`compliance-status-${selected.id}`} className="min-w-[11rem]">
                              <Select id={`compliance-status-${selected.id}`} className="text-xs" value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value)}>
                                {Object.entries(COMPLIANCE_STATUS_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
                              </Select>
                            </Field>
                            <Button size="sm" variant="secondary" icon={MinusCircle} disabled={reviewing} onClick={() => review({ action: 'set_status', status: reviewStatus, note: reviewNote })}>Apply status</Button>
                          </div>

                          <div className="rounded-lg border border-line p-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Attach additional evidence</p>
                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                              <Select aria-label="Evidence document" className="text-xs" value={evidenceForm.documentId} onChange={(event) => setEvidenceForm({ ...evidenceForm, documentId: event.target.value })}>
                                <option value="">Select a document…</option>
                                {documents.map((document) => <option key={document.documentId} value={document.documentId}>{document.documentName}</option>)}
                              </Select>
                              <Input aria-label="Evidence page" className="text-xs" type="number" min="1" placeholder="Page" value={evidenceForm.page} onChange={(event) => setEvidenceForm({ ...evidenceForm, page: event.target.value })} />
                            </div>
                            <Textarea aria-label="Evidence quote" className="mt-2 text-xs" rows={2} placeholder="Paste the exact evidence text from that page" value={evidenceForm.text} onChange={(event) => setEvidenceForm({ ...evidenceForm, text: event.target.value })} />
                            <div className="mt-2 flex justify-end">
                              <Button size="sm" variant="secondary" icon={Filter} loading={reviewing} disabled={!evidenceForm.documentId || !evidenceForm.page || evidenceForm.text.trim().length < 15} onClick={attachEvidence}>Attach evidence</Button>
                            </div>
                            <p className="mt-1 text-[11px] text-fg-muted">The quote is checked against the cited page before it is stored. Reassess to apply it to the status.</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState icon={Search} title="No requirements match these filters" description="Clear the search and filters to see the full matrix." />
              )}
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <Card className="shadow-none">
                <CardHeader title="Recommended actions" subtitle="Derived from non-compliant and unverifiable requirements" />
                <CardBody>
                  {(assessment.recommendedActions || []).length ? (
                    <ol className="space-y-3">
                      {assessment.recommendedActions.map((action, index) => (
                        <li key={`${action.action}-${index}`} className="flex gap-2 text-sm">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary">{index + 1}</span>
                          <span>
                            <span className="text-fg">{action.action}</span>
                            <span className="mt-0.5 block text-[11px] uppercase tracking-wide text-fg-subtle">{action.priority}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-fg-muted">No corrective actions were generated.</p>
                  )}
                </CardBody>
              </Card>

              <Card className="shadow-none">
                <CardHeader title="Conflicting clauses" subtitle="Flagged for buyer clarification" />
                <CardBody>
                  {(assessment.conflicts || []).length ? (
                    <ul className="space-y-3">
                      {assessment.conflicts.map((conflict, index) => (
                        <li key={index} className="border-b border-line pb-2 text-sm last:border-0 last:pb-0">
                          <p className="font-medium text-fg">{conflict.title}</p>
                          <p className="mt-1 text-xs text-fg-muted">{conflict.description}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">No conflicting requirement clauses were detected.</p>
                  )}
                </CardBody>
              </Card>
            </div>

            <div className="rounded-lg border border-line p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-fg"><History size={16} /> Assessment history</h3>
                <span className="text-xs text-fg-muted">{history.length} version{history.length === 1 ? '' : 's'}</span>
              </div>
              {history.length ? (
                <ul className="divide-y divide-line">
                  {history.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                      <div>
                        <span className="font-medium text-fg">v{item.analysisVersion}</span>
                        <span className="ml-2 text-xs text-fg-muted">
                          {formatDateTime(item.completedAt || item.createdAt)} · {item.totals?.total ?? 0} requirements · {item.evaluationMode}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-fg-muted">
                          {item.overallCompliance}% overall · {item.mandatoryCompliance}% mandatory
                        </span>
                        {item.assessmentStatus === 'completed' && (
                          <Button variant="ghost" size="sm" onClick={() => setViewVersion(item.analysisVersion)}>View</Button>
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
              Automated comparison of tender requirements against the recorded bidder information — not legal advice. Missing
              bidder evidence is reported as not verifiable, not as non-compliance, but it still blocks eligibility. Verify every
              status against the cited page before submitting.
            </p>
          </>
        )}
      </CardBody>
    </Card>
  );
}
