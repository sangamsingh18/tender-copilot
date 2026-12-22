import { useRef, useState } from 'react';
import { FileCheck2, FileText, UploadCloud, X } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { useToast } from '../ui/Toast.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatFileSize } from '../../utils/format.js';

const ACCEPTED_EXTENSIONS = ['.pdf', '.docx'];
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_FILES = 5;

function extensionOf(name = '') {
  const index = name.lastIndexOf('.');
  return index === -1 ? '' : name.slice(index).toLowerCase();
}

function validateFile(file) {
  if (!ACCEPTED_EXTENSIONS.includes(extensionOf(file.name))) {
    return 'Only PDF and DOCX files are supported';
  }
  if (file.size === 0) return 'The file is empty';
  if (file.size > MAX_FILE_BYTES) {
    return `File is larger than ${formatFileSize(MAX_FILE_BYTES)}`;
  }
  return null;
}

export default function DocumentUploader({ tenderId, onUploaded, disabled = false }) {
  const inputRef = useRef(null);
  const { push } = useToast();
  const [queue, setQueue] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    setQueue((current) => {
      const next = [...current];
      for (const file of incoming) {
        if (next.length >= MAX_FILES) {
          push({
            tone: 'error',
            title: 'Too many files',
            description: `A single upload accepts up to ${MAX_FILES} documents.`,
          });
          break;
        }
        const duplicate = next.some(
          (entry) => entry.file.name === file.name && entry.file.size === file.size
        );
        if (duplicate) continue;
        next.push({ id: `${file.name}-${file.size}-${Math.random()}`, file, error: validateFile(file) });
      }
      return next;
    });
  };

  const removeFromQueue = (id) => setQueue((current) => current.filter((entry) => entry.id !== id));

  const resetInput = () => {
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (disabled || busy) return;
    addFiles(event.dataTransfer.files);
  };

  const validEntries = queue.filter((entry) => !entry.error);

  const upload = async () => {
    if (!validEntries.length) return;
    setBusy(true);
    setProgress(0);

    const form = new FormData();
    for (const entry of validEntries) form.append('files', entry.file, entry.file.name);

    try {
      const { data } = await api.post(`/tenders/${tenderId}/documents`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
        onUploadProgress: (event) => {
          if (event.total) setProgress(Math.round((event.loaded / event.total) * 100));
        },
      });

      if (data.uploaded) {
        push({
          tone: 'success',
          title: `${data.uploaded} document${data.uploaded === 1 ? '' : 's'} uploaded`,
          description: 'Extraction has been queued and status will update automatically.',
        });
      }
      for (const error of data.errors || []) {
        push({
          tone: 'error',
          title: error.duplicate ? 'Duplicate file skipped' : `Could not upload ${error.fileName}`,
          description: error.error,
        });
      }

      const failedNames = new Set((data.errors || []).map((error) => error.fileName));
      setQueue((current) => current.filter((entry) => failedNames.has(entry.file.name)));
      resetInput();
      onUploaded?.();
    } catch (err) {
      const details = err.response?.data?.details;
      push({
        tone: 'error',
        title: 'Upload failed',
        description: details?.length
          ? details.map((item) => `${item.fileName}: ${item.error}`).join(' · ')
          : apiErrorMessage(err, 'The documents could not be uploaded.'),
      });
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload documents"
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && !busy && inputRef.current?.click()}
        onKeyDown={(event) => {
          if ((event.key === 'Enter' || event.key === ' ') && !disabled && !busy) {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragging
            ? 'border-primary bg-primary-soft'
            : 'border-line-strong bg-surface-muted/60 hover:border-primary/60 hover:bg-primary-soft'
        } ${disabled || busy ? 'pointer-events-none opacity-60' : ''}`}
      >
        <span className="rounded-full bg-surface p-3 text-primary shadow-xs">
          <UploadCloud size={22} />
        </span>
        <p className="mt-3 text-sm font-medium text-fg">
          Drag and drop PDF or DOCX files here
        </p>
        <p className="mt-1 text-xs text-fg-muted">
          or <span className="font-medium text-primary">browse files</span> · up to {MAX_FILES} files,
          25 MB each
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(event) => {
            addFiles(event.target.files);
            resetInput();
          }}
        />
      </div>

      {queue.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {queue.map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <FileText size={16} className="shrink-0 text-fg-subtle" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-fg">{entry.file.name}</p>
                <p className={`text-xs ${entry.error ? 'text-danger' : 'text-fg-muted'}`}>
                  {entry.error || formatFileSize(entry.file.size)}
                </p>
              </div>
              {!entry.error && <FileCheck2 size={15} className="text-success" />}
              <button
                type="button"
                aria-label={`Remove ${entry.file.name}`}
                className="rounded p-1 text-fg-subtle hover:bg-bg-subtle"
                onClick={() => removeFromQueue(entry.id)}
                disabled={busy}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {busy && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-bg-subtle">
            <div
              className="h-full rounded-full bg-primary-solid transition-[width] duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-fg-muted">Uploading… {progress}%</p>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-fg-muted">
          Files are validated by extension, size and actual file signature.
        </p>
        <Button
          onClick={upload}
          loading={busy}
          disabled={disabled || busy || validEntries.length === 0}
          icon={UploadCloud}
        >
          Upload {validEntries.length > 0 ? `(${validEntries.length})` : ''}
        </Button>
      </div>
    </div>
  );
}
