import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  Download,
  FileStack,
  MessagesSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import BidGenerationPanel from '../components/bid/BidGenerationPanel.jsx';
import ComplianceAssessmentPanel from '../components/compliance/ComplianceAssessmentPanel.jsx';
import DocumentList from '../components/document/DocumentList.jsx';
import DocumentUploader from '../components/document/DocumentUploader.jsx';
import TenderRequirementsPanel from '../components/document/TenderRequirementsPanel.jsx';
import RiskAssessmentPanel from '../components/risk/RiskAssessmentPanel.jsx';
import { TenderStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader, CardStat } from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import Dropdown, { MenuItem, MenuSeparator } from '../components/ui/Dropdown.jsx';
import { Field, Input, Select, Textarea } from '../components/ui/Field.jsx';
import { ErrorAlert, LoadingState } from '../components/ui/States.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../hooks/useAuth.js';
import api from '../services/api.js';
import { apiErrorMessage } from '../utils/api-error.js';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format.js';

const STATUSES = ['draft', 'submitted', 'processing', 'under_review', 'won', 'lost', 'archived'];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'AED'];

const STATUS_LABELS = {
  draft: 'Draft',
  submitted: 'Submitted',
  processing: 'Processing',
  under_review: 'Under review',
  won: 'Won',
  lost: 'Lost',
  archived: 'Archived',
};

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'documents', label: 'Documents' },
  { key: 'requirements', label: 'Requirements' },
  { key: 'compliance', label: 'Compliance' },
  { key: 'risk', label: 'Risk analysis' },
  { key: 'search', label: 'AI search' },
  { key: 'bid', label: 'Generated bid' },
];

const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

function buildForm(tender) {
  return {
    title: tender?.title ?? '',
    referenceNumber: tender?.referenceNumber ?? '',
    buyer: tender?.buyer ?? '',
    category: tender?.category ?? '',
    status: tender?.status ?? 'draft',
    currency: tender?.currency ?? 'USD',
    estimatedValue: tender?.estimatedValue ?? 0,
    submissionDeadline: toDateInput(tender?.submissionDeadline),
    description: tender?.description ?? '',
  };
}

export default function TenderDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, isAdmin } = useAuth();
  const { push } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get('tab');
  const tab = TABS.some((entry) => entry.key === requestedTab) ? requestedTab : 'overview';

  const tenderQuery = useApi(`/tenders/${id}`);
  const documentsQuery = useApi(`/tenders/${id}/documents`);

  const tender = tenderQuery.data?.tender;
  const documents = documentsQuery.data?.items ?? [];

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (tender && !editing) setForm(buildForm(tender));
  }, [tender, editing]);

  const isOwner = Boolean(profile?.id && tender?.owner?.id === profile.id);
  const canManage = isOwner || isAdmin;

  const hasActiveProcessing = useMemo(
    () =>
      documents.some(
        (document) => document.processingStatus === 'pending' || document.processingStatus === 'processing'
      ),
    [documents]
  );

  const refresh = () => {
    tenderQuery.refetch();
    documentsQuery.refetch();
  };

  useEffect(() => {
    if (!hasActiveProcessing) return undefined;
    const timer = setInterval(refresh, 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActiveProcessing, id]);

  const handleChange = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const saveTender = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/tenders/${id}`, {
        ...form,
        estimatedValue: form.estimatedValue === '' ? 0 : Number(form.estimatedValue),
        submissionDeadline: form.submissionDeadline || null,
      });
      push({ tone: 'success', title: 'Tender updated' });
      setEditing(false);
      refresh();
    } catch (err) {
      push({ tone: 'error', title: 'Update failed', description: apiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const downloadDocument = async (document) => {
    setBusyId(document.id);
    try {
      const response = await api.get(`/documents/${document.id}/download`, {
        responseType: 'blob',
        timeout: 120000,
      });
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = document.originalName;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      push({ tone: 'success', title: 'Download started', description: document.originalName });
    } catch (err) {
      push({ tone: 'error', title: 'Download failed', description: apiErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const reprocessDocument = async (document) => {
    setBusyId(document.id);
    try {
      await api.post(`/documents/${document.id}/reprocess`);
      push({
        tone: 'info',
        title: 'Reprocessing queued',
        description: 'The document will be sent to the extraction service again.',
      });
      refresh();
    } catch (err) {
      push({ tone: 'error', title: 'Could not reprocess', description: apiErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!confirm) return;
    setDeleting(true);
    try {
      if (confirm.type === 'tender') {
        await api.delete(`/tenders/${id}`);
        push({ tone: 'success', title: 'Tender deleted', description: 'Documents and files were removed.' });
        navigate('/tenders', { replace: true });
        return;
      }

      await api.delete(`/documents/${confirm.document.id}`);
      push({ tone: 'success', title: 'Document deleted', description: confirm.document.originalName });
      setConfirm(null);
      refresh();
    } catch (err) {
      push({ tone: 'error', title: 'Delete failed', description: apiErrorMessage(err) });
    } finally {
      setDeleting(false);
    }
  };

  if (tenderQuery.loading && !tender) {
    return <LoadingState label="Loading tender…" />;
  }

  if (tenderQuery.error) {
    return (
      <div className="space-y-4">
        <ErrorAlert message={tenderQuery.error} onRetry={tenderQuery.refetch} />
        <Button as={Link} to="/tenders" variant="secondary" icon={ArrowLeft}>
          Back to tenders
        </Button>
      </div>
    );
  }

  const totalPages = documents.reduce((sum, document) => sum + (document.pageCount || 0), 0);
  const processed = documents.filter((document) => document.processingStatus === 'completed').length;
  const activeProcesses = documents.filter((document) =>
    ['pending', 'processing'].includes(document.processingStatus)
  ).length;

  const tabItems = TABS.map((entry) =>
    entry.key === 'documents' ? { ...entry, count: documents.length } : entry
  );

  return (
    <div className="space-y-6">
      <Link
        to={isAdmin && !isOwner ? '/admin/tenders' : '/tenders'}
        className="inline-flex items-center gap-1.5 text-caption text-fg-muted transition hover:text-fg"
      >
        <ArrowLeft size={14} aria-hidden="true" /> {isAdmin && !isOwner ? 'Tender monitoring' : 'Tenders'}
      </Link>

      {/* Workspace header */}
      <div className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow mb-1">{tender?.referenceNumber || 'Tender workspace'}</p>
            <h1 className="text-h1 text-fg">{tender?.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-fg-muted">
              <TenderStatusBadge status={tender?.status} />
              <span>{tender?.buyer || 'Buyer not set'}</span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock size={13} aria-hidden="true" />
                {formatDate(tender?.submissionDeadline)}
              </span>
              <span className="tabular">{formatCurrency(tender?.estimatedValue, tender?.currency)}</span>
              {isAdmin && !isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
                  <ShieldAlert size={11} aria-hidden="true" /> Admin view · {tender?.owner?.email}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button as={Link} to={`/tenders/${id}/chat`} variant="secondary" icon={MessagesSquare}>
              Ask AI
            </Button>
            {canManage && tab === 'overview' && (
              <Button
                variant={editing ? 'secondary' : 'primary'}
                icon={editing ? X : Pencil}
                onClick={() => setEditing((value) => !value)}
              >
                {editing ? 'Cancel editing' : 'Edit tender'}
              </Button>
            )}
            {canManage && (
              <Dropdown
                align="right"
                label="Tender actions"
                trigger={
                  <button
                    type="button"
                    aria-label="More tender actions"
                    className="rounded-lg border border-line p-2 text-fg-muted transition hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <MoreHorizontal size={17} aria-hidden="true" />
                  </button>
                }
              >
                <MenuItem icon={RefreshCw} onClick={refresh}>
                  Refresh data
                </MenuItem>
                <MenuItem icon={ArrowUpRight} onClick={() => navigate(`/tenders/${id}?tab=bid`)}>
                  Open generated bid
                </MenuItem>
                <MenuSeparator />
                <MenuItem icon={Trash2} className="text-danger" onClick={() => setConfirm({ type: 'tender' })}>
                  Delete tender
                </MenuItem>
              </Dropdown>
            )}
          </div>
        </div>

        <div className="mt-5">
          <Tabs
            tabs={tabItems}
            value={tab}
            onChange={(next) => setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true })}
            aria-label="Tender workspace sections"
          />
        </div>
      </div>

      {tab === 'overview' && (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader
              title="Tender information"
              subtitle={editing ? 'Update the tender details below' : 'Core details for this tender'}
              action={
                editing && (
                  <Button size="sm" type="submit" form="tender-edit-form" icon={Save} loading={saving}>
                    Save changes
                  </Button>
                )
              }
            />
            <CardBody>
              {editing && form ? (
                <form id="tender-edit-form" onSubmit={saveTender} className="grid gap-4 sm:grid-cols-2">
                  <Field label="Title" htmlFor="title" className="sm:col-span-2" required>
                    <Input id="title" name="title" value={form.title} onChange={handleChange} required />
                  </Field>
                  <Field label="Reference number" htmlFor="referenceNumber">
                    <Input id="referenceNumber" name="referenceNumber" value={form.referenceNumber} onChange={handleChange} />
                  </Field>
                  <Field label="Buyer" htmlFor="buyer">
                    <Input id="buyer" name="buyer" value={form.buyer} onChange={handleChange} />
                  </Field>
                  <Field label="Category" htmlFor="category">
                    <Input id="category" name="category" value={form.category} onChange={handleChange} />
                  </Field>
                  <Field label="Status" htmlFor="status">
                    <Select id="status" name="status" value={form.status} onChange={handleChange}>
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {STATUS_LABELS[status]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Submission deadline" htmlFor="submissionDeadline">
                    <Input
                      id="submissionDeadline"
                      name="submissionDeadline"
                      type="date"
                      value={form.submissionDeadline}
                      onChange={handleChange}
                    />
                  </Field>
                  <Field label="Estimated value" htmlFor="estimatedValue">
                    <Input
                      id="estimatedValue"
                      name="estimatedValue"
                      type="number"
                      min="0"
                      step="1000"
                      value={form.estimatedValue}
                      onChange={handleChange}
                    />
                  </Field>
                  <Field label="Currency" htmlFor="currency">
                    <Select id="currency" name="currency" value={form.currency} onChange={handleChange}>
                      {CURRENCIES.map((currency) => (
                        <option key={currency} value={currency}>
                          {currency}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Description" htmlFor="description" className="sm:col-span-2">
                    <Textarea id="description" name="description" rows={4} value={form.description} onChange={handleChange} />
                  </Field>
                </form>
              ) : (
                <dl className="grid gap-x-6 gap-y-5 text-sm sm:grid-cols-2">
                  {[
                    ['Buyer', tender?.buyer || '—'],
                    ['Category', tender?.category || '—'],
                    ['Estimated value', formatCurrency(tender?.estimatedValue, tender?.currency)],
                    ['Deadline', formatDate(tender?.submissionDeadline)],
                    ['Owner', tender?.owner?.email || '—'],
                    ['Created', formatDateTime(tender?.createdAt)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">{label}</dt>
                      <dd className="mt-1 font-medium text-fg">{value}</dd>
                    </div>
                  ))}
                  <div className="sm:col-span-2">
                    <dt className="text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">Description</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-fg-muted">
                      {tender?.description || 'No description provided.'}
                    </dd>
                  </div>
                </dl>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Workspace summary" subtitle="Document and extraction state" />
            <CardBody className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <CardStat label="Documents" value={documents.length} hint={`${processed} processed`} />
                <CardStat label="Pages" value={totalPages} hint="Extracted text" />
              </div>
              <div className="border-t border-line pt-4">
                <div className="flex items-center justify-between text-caption">
                  <span className="text-fg-muted">Processing</span>
                  <span className="tabular font-medium text-fg">
                    {processed}/{documents.length || 0}
                  </span>
                </div>
                {hasActiveProcessing && (
                  <p className="mt-2 rounded-lg bg-info-soft px-3 py-2 text-[11px] text-info">
                    Extraction in progress — status refreshes automatically.
                  </p>
                )}
              </div>
              <div className="space-y-2 border-t border-line pt-4">
                <Button as={Link} to={`/tenders/${id}?tab=documents`} variant="secondary" size="sm" fullWidth icon={Plus}>
                  Manage documents
                </Button>
                <Button as={Link} to={`/tenders/${id}?tab=bid`} variant="secondary" size="sm" fullWidth icon={Sparkles}>
                  Open bid workspace
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === 'documents' && (
        <Card>
          <CardHeader
            title="Documents"
            subtitle="Upload PDF or DOCX files to extract text, pages and requirements"
            action={
              <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refresh}>
                Refresh
              </Button>
            }
          />
          <CardBody className="space-y-4">
            {canManage && <DocumentUploader tenderId={id} onUploaded={refresh} />}

            {documentsQuery.error ? (
              <ErrorAlert message={documentsQuery.error} onRetry={documentsQuery.refetch} />
            ) : documentsQuery.loading && !documentsQuery.data ? (
              <LoadingState label="Loading documents…" />
            ) : (
              <div className="overflow-hidden rounded-lg border border-line">
                <DocumentList
                  documents={documents}
                  busyId={busyId}
                  onDownload={downloadDocument}
                  onOpen={(document) => navigate(`/documents/${document.id}`)}
                  onReprocess={reprocessDocument}
                  onDelete={(document) => setConfirm({ type: 'document', document })}
                />
              </div>
            )}

            {activeProcesses > 0 && (
              <p className="text-caption text-fg-subtle" role="status">
                {activeProcesses} document{activeProcesses === 1 ? '' : 's'} still processing.
              </p>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'requirements' && <TenderRequirementsPanel tenderId={id} />}
      {tab === 'compliance' && <ComplianceAssessmentPanel tenderId={id} canManage={canManage} />}
      {tab === 'risk' && <RiskAssessmentPanel tenderId={id} canManage={canManage} />}

      {tab === 'search' && (
        <Card>
          <CardHeader title="Ask the tender" subtitle="Grounded answers with citations" />
          <CardBody className="space-y-4">
            <p className="max-w-2xl text-sm leading-relaxed text-fg-muted">
              Search across the extracted tender text and company knowledge. Answers cite the document
              and page they came from, and say so when the evidence is insufficient rather than
              guessing.
            </p>
            <Button as={Link} to={`/tenders/${id}/chat`} icon={MessagesSquare}>
              Open AI search
            </Button>
            <p className="text-caption text-fg-subtle">
              Conversations are stored per tender so a colleague can review what was asked.
            </p>
          </CardBody>
        </Card>
      )}

      {tab === 'bid' && <BidGenerationPanel tenderId={id} canManage={canManage} />}

      <ConfirmDialog
        open={Boolean(confirm)}
        busy={deleting}
        tone="danger"
        title={confirm?.type === 'tender' ? 'Delete this tender?' : 'Delete this document?'}
        description={
          confirm?.type === 'tender'
            ? 'The tender, every uploaded document, generated bids and all stored files will be permanently removed.'
            : `"${confirm?.document?.originalName ?? ''}" and its stored file will be permanently removed.`
        }
        confirmLabel={confirm?.type === 'tender' ? 'Delete tender' : 'Delete document'}
        onCancel={() => setConfirm(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
