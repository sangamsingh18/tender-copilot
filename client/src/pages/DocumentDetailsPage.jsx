import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardList,
  Database,
  Download,
  FileText,
  ListTree,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import DocumentSections from '../components/document/DocumentSections.jsx';
import ExtractedTextViewer from '../components/document/ExtractedTextViewer.jsx';
import RequirementPanel from '../components/document/RequirementPanel.jsx';
import Badge, { ProcessingStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { ErrorAlert, LoadingState, PageHeader } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import api from '../services/api.js';
import { apiErrorMessage } from '../utils/api-error.js';
import { formatDateTime, formatFileSize } from '../utils/format.js';
import { confidencePercent } from '../utils/document.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: FileText },
  { id: 'text', label: 'Extracted text', icon: FileText },
  { id: 'sections', label: 'Sections', icon: ListTree },
  { id: 'requirements', label: 'Requirements', icon: ClipboardList },
];

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-lg border border-line px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-fg-muted">{label}</p>
      <p className="mt-0.5 text-lg font-semibold text-fg">{value}</p>
      {hint && <p className="text-[11px] text-fg-muted">{hint}</p>}
    </div>
  );
}

function MetadataList({ metadata }) {
  const entries = Object.entries(metadata || {}).filter(([, value]) => value !== '' && value != null);
  if (!entries.length) return <p className="text-sm text-fg-muted">No embedded metadata found.</p>;
  return (
    <dl className="space-y-1 text-xs text-fg-muted">
      {entries.slice(0, 12).map(([key, value]) => (
        <div key={key} className="flex justify-between gap-3">
          <dt className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</dt>
          <dd className="max-w-[60%] truncate text-right font-medium" title={String(value)}>
            {Array.isArray(value) ? value.join(', ') : String(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function DocumentDetailsPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { push } = useToast();

  const requestedPage = Number(searchParams.get('page')) || 0;
  const [state, setState] = useState({ document: null, tender: null, loading: true, error: null });
  const [tab, setTab] = useState(requestedPage ? 'text' : 'overview');
  const [initialPage, setInitialPage] = useState(requestedPage || 1);
  const [busy, setBusy] = useState(false);

  // Citation links (?page=N) open the extracted text at that page.
  useEffect(() => {
    if (requestedPage) {
      setInitialPage(requestedPage);
      setTab('text');
    }
  }, [requestedPage]);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState((prev) => ({ ...prev, loading: !prev.document, error: null }));
      try {
        const { data } = await api.get(`/documents/${id}`);
        setState({ document: data.document, tender: data.tender, loading: false, error: null });
      } catch (err) {
        if (!silent) {
          setState({
            document: null,
            tender: null,
            loading: false,
            error: apiErrorMessage(err, 'Could not load this document.'),
          });
        }
      }
    },
    [id]
  );

  useEffect(() => {
    load();
  }, [load]);

  const document = state.document;
  const processing = document?.processingStatus === 'pending' || document?.processingStatus === 'processing';

  useEffect(() => {
    if (!processing) return undefined;
    const timer = setInterval(() => load(true), 2500);
    return () => clearInterval(timer);
  }, [processing, load]);

  const reprocess = async () => {
    setBusy(true);
    try {
      await api.post(`/documents/${id}/reprocess`);
      push({
        tone: 'info',
        title: 'Reprocessing queued',
        description: 'Extraction will run again and replace the stored text when it succeeds.',
      });
      await load(true);
    } catch (err) {
      push({ tone: 'error', title: 'Could not reprocess', description: apiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const downloadBlob = async (url, filename, label) => {
    setBusy(true);
    try {
      const response = await api.get(url, { responseType: 'blob', timeout: 120000 });
      const objectUrl = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      push({ tone: 'success', title: label, description: filename });
    } catch (err) {
      push({ tone: 'error', title: 'Download failed', description: apiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const downloadOriginal = () =>
    downloadBlob(
      `/documents/${id}/download`,
      document?.originalName || 'document',
      'Download started'
    );

  const indexForAi = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/documents/${id}/index`);
      push({
        tone: 'success',
        title: data.skipped ? 'Indexing already in progress' : 'Document indexed for AI search',
        description: data.index
          ? `${data.index.chunkCount} chunks · ${data.index.embeddingModel}`
          : undefined,
      });
      await load(true);
    } catch (err) {
      push({ tone: 'error', title: 'Indexing failed', description: apiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const downloadText = () =>
    downloadBlob(
      `/documents/${id}/full-text`,
      `${(document?.originalName || 'document').replace(/\.[^.]+$/, '')}.txt`,
      'Extracted text downloaded'
    );

  const counts = useMemo(
    () => ({
      pages: document?.pageCount || 0,
      sections: document?.sectionCount || 0,
      requirements: document?.requirementCount || 0,
      tables: document?.tableCount || 0,
    }),
    [document]
  );

  if (state.loading) return <LoadingState label="Loading document…" />;
  if (state.error) {
    return (
      <div className="space-y-4">
        <PageHeader title="Document" />
        <ErrorAlert message={state.error} onRetry={load} />
        <Button as={Link} to="/tenders" variant="secondary" icon={ArrowLeft}>
          Back to tenders
        </Button>
      </div>
    );
  }

  const quality = document?.quality;
  const ocr = document?.ocr;
  const lowCoverage = quality && quality.pageCount > 0 && quality.textCoverage < 0.9;

  return (
    <div className="space-y-6">
      <Link
        to={state.tender ? `/tenders/${state.tender.id}` : '/tenders'}
        className="inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeft size={16} /> Back to {state.tender?.title || 'tenders'}
      </Link>

      <PageHeader
        title={document?.originalName || 'Document'}
        description={
          state.tender
            ? `${state.tender.title}${state.tender.referenceNumber ? ` · ${state.tender.referenceNumber}` : ''}`
            : 'Document intelligence'
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              as={Link}
              to={`/documents/${id}/chat`}
              icon={Sparkles}
              disabled={processing}
            >
              Ask AI
            </Button>
            <Button
              variant="secondary"
              icon={Database}
              loading={busy}
              disabled={processing || document?.processingStatus !== 'completed'}
              onClick={indexForAi}
            >
              {document?.indexing?.status === 'indexed' ? 'Re-index' : 'Index for AI'}
            </Button>
            <Button
              variant="secondary"
              icon={RefreshCw}
              loading={busy}
              disabled={processing}
              onClick={reprocess}
            >
              {processing ? 'Processing…' : 'Reprocess'}
            </Button>
            <Button variant="secondary" icon={Download} onClick={downloadOriginal} disabled={busy}>
              Original file
            </Button>
            {counts.pages > 0 && (
              <Button icon={FileText} onClick={downloadText} disabled={busy}>
                Extracted text
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <ProcessingStatusBadge status={document?.processingStatus} />
        <Badge tone="neutral">{document?.fileExtension?.replace('.', '').toUpperCase()}</Badge>
        <span className="text-fg-muted">{formatFileSize(document?.fileSize)}</span>
        <span className="text-fg-muted">·</span>
        <span className="text-fg-muted">Uploaded {formatDateTime(document?.uploadedAt)}</span>
        {document?.processorVersion && (
          <Badge tone="info">Processor v{document.processorVersion}</Badge>
        )}
        {ocr?.enabled && ocr?.available && (ocr?.appliedPages?.length || 0) > 0 && (
          <Badge tone="info">OCR · {ocr.appliedPages.length} page(s)</Badge>
        )}
        {ocr?.enabled && !ocr?.available && <Badge tone="warning">OCR enabled · engine unavailable</Badge>}
        {lowCoverage && <Badge tone="warning">Low text coverage</Badge>}
        {counts.requirements > 0 && <Badge tone="teal">{counts.requirements} requirements</Badge>}
      </div>

      {processing && (
        <div className="rounded-lg border border-info/25 bg-info-soft px-4 py-3 text-sm text-info">
          Extraction is running. This page refreshes automatically when it finishes.
        </div>
      )}

      {document?.errorMessage && (
        <div className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Extraction issue</p>
            <p className="mt-0.5">{document.errorMessage}</p>
            {document?.processingStatus === 'failed' && (
              <p className="mt-1 text-xs text-danger">
                The uploaded file is still stored and can be retried.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-line">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const count =
            item.id === 'sections'
              ? counts.sections
              : item.id === 'requirements'
                ? counts.requirements
                : item.id === 'text'
                  ? counts.pages
                  : null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium transition ${
                active
                  ? 'border-navy-900 text-fg'
                  : 'border-transparent text-fg-muted hover:text-fg'
              }`}
            >
              <Icon size={15} />
              {item.label}
              {count != null && count > 0 && (
                <span className="rounded-full bg-bg-subtle px-1.5 text-[11px] text-fg-muted">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Extraction summary" subtitle="Deterministic, rule-based processing" />
            <CardBody className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Pages" value={counts.pages} hint={`${quality?.pagesWithText ?? 0} with text`} />
                <Stat label="Sections" value={counts.sections} />
                <Stat label="Requirements" value={counts.requirements} hint="rule-based candidates" />
                <Stat label="Tables" value={counts.tables} />
              </div>

              {document?.content && (
                <p className="text-xs text-fg-muted">
                  {document.content.charCount.toLocaleString()} characters of text stored across{' '}
                  {document.content.pagesStored} page records · stored{' '}
                  {formatDateTime(document.content.storedAt)}
                </p>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
                  Document metadata
                </p>
                <div className="mt-2">
                  <MetadataList metadata={document?.extraction?.metadata} />
                </div>
              </div>

              {(document?.extraction?.warnings?.length || 0) > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
                    Processing warnings
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-warning">
                    {document.extraction.warnings.map((warning) => (
                      <li key={warning}>• {warning}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader title="Extraction quality" />
              <CardBody className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-fg-muted">Text coverage</span>
                  <span className="font-semibold text-fg">
                    {quality ? confidencePercent(quality.textCoverage) : '—'}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-bg-subtle">
                  <div
                    className={`h-full rounded-full ${lowCoverage ? 'bg-warning' : 'bg-success'}`}
                    style={{ width: `${Math.round((quality?.textCoverage || 0) * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Pages without text</span>
                  <span className="font-medium">{quality?.pagesWithoutText ?? 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Scanned pages</span>
                  <span className="font-medium">{quality?.scannedPages ?? 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Pages processed by OCR</span>
                  <span className="font-medium">{quality?.ocrPages ?? 0}</span>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="OCR status" />
              <CardBody className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-fg-muted">
                    <ScanLine size={15} /> Engine
                  </span>
                  <span className="font-medium text-fg">{ocr?.engine || 'not run'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-fg-muted">Available</span>
                  <Badge tone={ocr?.available ? 'success' : 'warning'}>
                    {ocr?.available ? 'Yes' : 'No'}
                  </Badge>
                </div>
                {!ocr?.available && ocr?.reason && (
                  <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">{ocr.reason}</p>
                )}
                {(document?.quality?.scannedPages || 0) > 0 && !ocr?.available && (
                  <p className="text-xs text-fg-muted">
                    Scanned pages are flagged but not recognised. Install Tesseract, enable OCR and
                    reprocess to add their text.
                  </p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="AI search index" subtitle="ChromaDB vector index for chat" />
              <CardBody className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-fg-muted">Status</span>
                  <Badge
                    tone={
                      document?.indexing?.status === 'indexed'
                        ? 'success'
                        : document?.indexing?.status === 'failed'
                          ? 'danger'
                          : document?.indexing?.status
                            ? 'warning'
                            : 'neutral'
                    }
                  >
                    {document?.indexing?.status || 'not indexed'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Chunks</span>
                  <span className="font-medium">{document?.indexing?.chunkCount ?? 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Embedding model</span>
                  <span className="max-w-[60%] truncate font-medium">
                    {document?.indexing?.embeddingModel || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Indexed at</span>
                  <span className="font-medium">
                    {formatDateTime(document?.indexing?.indexedAt)}
                  </span>
                </div>
                {document?.indexing?.errorMessage && (
                  <p className="rounded bg-warning-soft px-2 py-1 text-xs text-warning">
                    {document.indexing.errorMessage}
                  </p>
                )}
                <Link
                  to={`/documents/${id}/chat`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary"
                >
                  <Sparkles size={13} /> Ask questions about this document
                </Link>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Processing" />
              <CardBody className="space-y-2 text-sm">
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Attempts</span>
                  <span className="font-medium">{document?.processingAttempts ?? 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Last processed</span>
                  <span className="font-medium">{formatDateTime(document?.lastProcessedAt)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Extraction version</span>
                  <span className="font-medium">{document?.extractionVersion ?? 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted">
                  <span>Owner</span>
                  <span className="font-medium">{document?.owner?.email || '—'}</span>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {tab === 'text' && (
        <Card>
          <CardHeader
            title="Complete extracted text"
            subtitle="Every page is stored individually with its original page number"
          />
          <CardBody>
            <ExtractedTextViewer
              documentId={id}
              pageCount={counts.pages}
              initialPage={initialPage}
              onDownloadFullText={downloadText}
            />
          </CardBody>
        </Card>
      )}

      {tab === 'sections' && (
        <Card>
          <CardHeader title="Detected sections" subtitle="Rule-based heading detection with page ranges" />
          <CardBody>
            <DocumentSections
              documentId={id}
              onShowPage={(page) => {
                setTab('text');
                window.setTimeout(() => {
                  const input = window.document.getElementById('jump-page');
                  if (input) {
                    input.value = String(page);
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                  }
                }, 150);
              }}
            />
          </CardBody>
        </Card>
      )}

      {tab === 'requirements' && (
        <Card>
          <CardHeader
            title="Extracted requirements"
            subtitle="Candidate obligations with category, source page and confidence"
            action={
              <span className="inline-flex items-center gap-1 text-xs text-fg-muted">
                <ShieldAlert size={13} /> Rule-based, not legal advice
              </span>
            }
          />
          <CardBody>
            <RequirementPanel documentId={id} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
