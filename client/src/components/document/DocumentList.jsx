import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileSearch,
  FileText,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import Button from '../ui/Button.jsx';
import Badge, { ProcessingStatusBadge } from '../ui/Badge.jsx';
import { EmptyState } from '../ui/States.jsx';
import { formatDateTime, formatFileSize } from '../../utils/format.js';

function PageSummary({ document }) {
  const pages = document.extraction?.pages || [];
  const metadata = document.extraction?.metadata || {};
  const metadataEntries = Object.entries(metadata).slice(0, 8);

  return (
    <div className="space-y-4 border-t border-line bg-surface-muted/60 px-4 py-4 text-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Extraction summary
          </p>
          <dl className="mt-2 space-y-1 text-xs text-fg-muted">
            <div className="flex justify-between gap-3">
              <dt>Pages detected</dt>
              <dd className="font-medium">{document.pageCount || 0}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Checksum (SHA-256)</dt>
              <dd className="truncate font-mono text-[10px]" title={document.checksum}>
                {document.checksum?.slice(0, 20)}…
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Processing attempts</dt>
              <dd className="font-medium">{document.processingAttempts}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Last processed</dt>
              <dd className="font-medium">{formatDateTime(document.lastProcessedAt)}</dd>
            </div>
          </dl>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Metadata</p>
          {metadataEntries.length ? (
            <dl className="mt-2 space-y-1 text-xs text-fg-muted">
              {metadataEntries.map(([key, value]) => (
                <div key={key} className="flex justify-between gap-3">
                  <dt className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</dt>
                  <dd className="max-w-[60%] truncate text-right font-medium" title={String(value)}>
                    {String(value)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-xs text-fg-muted">No embedded metadata found.</p>
          )}
        </div>
      </div>

      {pages.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Page-level extraction
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {pages.map((page) => (
              <span
                key={page.pageNumber}
                className={`rounded-md border px-2 py-1 text-xs ${
                  page.isScanned
                    ? 'border-warning/25 bg-warning-soft text-warning'
                    : 'border-line bg-surface text-fg-muted'
                }`}
                title={`${page.charCount} characters${page.ocrApplied ? ' · OCR applied' : ''}`}
              >
                p{page.pageNumber}: {page.charCount} chars
                {page.isScanned ? ' · scanned' : ''}
                {page.ocrApplied ? ' · OCR' : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {document.extraction?.warnings?.length > 0 && (
        <ul className="space-y-1 text-xs text-warning">
          {document.extraction.warnings.map((warning) => (
            <li key={warning}>• {warning}</li>
          ))}
        </ul>
      )}

      {document.textPreview && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Extracted text preview
          </p>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-surface p-3 font-mono text-[11px] leading-5 text-fg-muted">
            {document.textPreview}
          </pre>
        </div>
      )}

      {document.errorMessage && (
        <p className="rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-xs text-danger">
          {document.errorMessage}
        </p>
      )}
    </div>
  );
}

export default function DocumentList({
  documents = [],
  onDownload,
  onDelete,
  onOpen,
  onReprocess,
  busyId = null,
}) {
  const [expanded, setExpanded] = useState(null);

  if (!documents.length) {
    return (
      <EmptyState
        icon={FileText}
        title="No documents uploaded"
        description="Upload a PDF or DOCX to extract requirements, page counts and metadata."
      />
    );
  }

  return (
    <ul className="divide-y divide-line">
      {documents.map((document) => {
        const isOpen = expanded === document.id;
        const isBusy = busyId === document.id;
        return (
          <li key={document.id}>
            <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-bg-subtle text-fg-muted">
                <FileText size={18} />
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg" title={document.originalName}>
                  {document.originalName}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                  <span>{formatFileSize(document.fileSize)}</span>
                  <span>·</span>
                  <span className="uppercase">{document.fileExtension?.replace('.', '')}</span>
                  <span>·</span>
                  <span>{formatDateTime(document.uploadedAt)}</span>
                  {document.pageCount > 0 && (
                    <>
                      <span>·</span>
                      <span>{document.pageCount} pages</span>
                    </>
                  )}
                  {document.requirementCount > 0 && (
                    <>
                      <span>·</span>
                      <span>{document.requirementCount} requirements</span>
                    </>
                  )}
                  {(document.quality?.scannedPages || 0) > 0 && (
                    <>
                      <span>·</span>
                      <span className="text-warning">
                        {document.quality.scannedPages} scanned page
                        {document.quality.scannedPages === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                  {document.owner?.email && (
                    <>
                      <span>·</span>
                      <span>{document.owner.email}</span>
                    </>
                  )}
                </p>
                {document.errorMessage && (
                  <p className="mt-1 line-clamp-2 text-xs text-danger">{document.errorMessage}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ProcessingStatusBadge status={document.processingStatus} />
                {document.uploadStatus !== 'uploaded' && <Badge tone="danger">Upload failed</Badge>}
                {onOpen && document.processingStatus === 'completed' && (
                  <Button
                    size="sm"
                    icon={FileSearch}
                    onClick={() => onOpen(document)}
                    disabled={isBusy}
                  >
                    Open
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  icon={isOpen ? ChevronDown : ChevronRight}
                  onClick={() => setExpanded(isOpen ? null : document.id)}
                >
                  Details
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Download}
                  onClick={() => onDownload(document)}
                  disabled={isBusy}
                >
                  Download
                </Button>
                {document.processingStatus === 'failed' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={RefreshCw}
                    loading={isBusy}
                    onClick={() => onReprocess(document)}
                  >
                    Retry
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  onClick={() => onDelete(document)}
                  disabled={isBusy}
                  aria-label={`Delete ${document.originalName}`}
                >
                  <span className="sr-only">Delete</span>
                </Button>
              </div>
            </div>
            {isOpen && <PageSummary document={document} />}
          </li>
        );
      })}
    </ul>
  );
}
