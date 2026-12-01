import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  MessageSquare,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { Field, Input } from '../ui/Field.jsx';
import Tabs from '../ui/Tabs.jsx';
import { useToast } from '../ui/Toast.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { formatDateTime } from '../../utils/format.js';
import { verificationMeta } from './BidSectionEditor.jsx';

const SOURCE_LABELS = {
  tender: 'Tender document',
  'company-document': 'Company document',
  'company-profile': 'Company profile',
  compliance: 'Compliance assessment',
  risk: 'Risk assessment',
};

const REVIEW_META = {
  pending: { label: 'Pending review', tone: 'neutral' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  changes_requested: { label: 'Changes requested', tone: 'warning' },
};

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

export default function BidContextRail({ section, mapping = [], locked, canManage, onChanged }) {
  const { push } = useToast();
  const [tab, setTab] = useState('evidence');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');

  const verification = verificationMeta(section.verificationStatus);
  const review = REVIEW_META[section.reviewStatus] || REVIEW_META.pending;
  const sectionRequirements = mapping.filter((row) => row.sectionKey === section.key);

  const act = async (action) => {
    setBusy(action);
    try {
      await api.post(`/bid-sections/${section.id}/review`, { action, note });
      push({ tone: 'success', title: `Section ${action.replace(/_/g, ' ')}` });
      setNote('');
      onChanged?.();
    } catch (err) {
      push({ tone: 'error', title: 'Could not update the section', description: apiErrorMessage(err) });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="px-3 pt-3">
        <Tabs
          variant="segmented"
          tabs={[
            { key: 'evidence', label: 'Evidence', count: section.evidence.length },
            { key: 'requirements', label: 'Map', count: sectionRequirements.length },
            { key: 'review', label: 'Review' },
          ]}
          value={tab}
          onChange={setTab}
          aria-label="Section context"
          className="w-full"
        />
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'evidence' && (
          <div className="space-y-3">
            <div className="rounded-lg border border-line bg-surface-muted px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption font-medium text-fg">Verification</span>
                <Badge tone={verification.tone}>{verification.label}</Badge>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-caption text-fg-muted">Review state</span>
                <Badge tone={review.tone}>{review.label}</Badge>
              </div>
            </div>

            {section.evidence.length ? (
              <ul className="space-y-2">
                {section.evidence.map((item, index) => (
                  <li key={`${item.ref}-${index}`} className="rounded-lg border border-line bg-surface px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-fg-subtle">
                      {item.ref && (
                        <span className="rounded bg-primary-soft px-1.5 py-0.5 font-mono font-semibold text-primary">
                          [{item.ref}]
                        </span>
                      )}
                      <span className="rounded bg-surface-muted px-1.5 py-0.5 ring-1 ring-inset ring-line">
                        {SOURCE_LABELS[item.source] || item.source}
                      </span>
                    </div>
                    {item.documentId ? (
                      <Link
                        to={`/documents/${item.documentId}`}
                        className="mt-1.5 block truncate text-[11px] font-medium text-primary hover:underline"
                      >
                        {item.documentName || 'Document'} · page {item.page}
                      </Link>
                    ) : (
                      <p className="mt-1.5 truncate text-[11px] font-medium text-fg-muted">
                        {item.documentName || item.label || 'Stored record'}
                        {item.page ? ` · page ${item.page}` : ''}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] leading-relaxed text-fg-muted">{item.text}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-line-strong px-3 py-4 text-caption text-fg-subtle">
                No evidence was attached. Add company information or upload supporting documents before
                approving this section.
              </p>
            )}
          </div>
        )}

        {tab === 'requirements' && (
          <div className="space-y-2">
            {sectionRequirements.length ? (
              sectionRequirements.map((row) => (
                <div key={row.id} className="rounded-lg border border-line bg-surface px-3 py-2">
                  <p className="text-[11px] font-medium leading-snug text-fg">
                    {row.title || row.requirementId}
                  </p>
                  <p className="mt-1 text-[10px] text-fg-subtle">
                    {(row.categoryLabel || row.category || '').toString()} · {row.priority || 'normal'}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <Badge tone={requirementTone[row.verificationStatus] || 'neutral'}>
                      {requirementLabel[row.verificationStatus] || row.verificationStatus}
                    </Badge>
                    <span className="text-[10px] tabular text-fg-subtle">{row.completeness}%</span>
                  </div>
                  {row.missingInformation?.length > 0 && (
                    <p className="mt-1 text-[10px] text-warning">Needs: {row.missingInformation.join('; ')}</p>
                  )}
                </div>
              ))
            ) : (
              <p className="rounded-lg border border-dashed border-line-strong px-3 py-4 text-caption text-fg-subtle">
                No requirements are mapped to this section.
              </p>
            )}
          </div>
        )}

        {tab === 'review' && (
          <div className="space-y-3">
            <div className="rounded-lg border border-line bg-surface px-3 py-2 text-caption text-fg-muted">
              <p className="font-medium text-fg">Reviewer actions</p>
              <p className="mt-1 leading-relaxed">
                Rejections and change requests require a note. Approving a section records your decision.
              </p>
            </div>

            <Field label="Review note" htmlFor="section-review-note">
              <Input
                id="section-review-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="What did you check?"
              />
            </Field>

            <div className="grid gap-2">
              <Button
                size="sm"
                icon={CheckCircle2}
                loading={busy === 'approve'}
                disabled={!canManage || Boolean(busy)}
                onClick={() => act('approve')}
              >
                Approve section
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={MessageSquare}
                loading={busy === 'request_changes'}
                disabled={!canManage || Boolean(busy)}
                onClick={() => act('request_changes')}
              >
                Request changes
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={XCircle}
                loading={busy === 'reject'}
                disabled={!canManage || Boolean(busy)}
                onClick={() => act('reject')}
              >
                Reject section
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={ShieldCheck}
                loading={busy === 'verify_evidence'}
                disabled={!canManage || Boolean(busy) || locked}
                onClick={() => act('verify_evidence')}
              >
                Verify evidence
              </Button>
            </div>

            {section.reviewerNote && (
              <p className="rounded-lg bg-surface-muted px-3 py-2 text-[11px] text-fg-muted">
                Latest note: {section.reviewerNote}
              </p>
            )}

            {section.reviewHistory?.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-caption font-medium text-fg">
                  <FileText size={13} aria-hidden="true" /> Review history
                </p>
                <ul className="space-y-1.5">
                  {section.reviewHistory.slice(-5).reverse().map((event, index) => (
                    <li key={index} className="rounded border border-line px-2 py-1.5 text-[10px] text-fg-muted">
                      <span className="font-medium text-fg">{event.action.replace(/_/g, ' ')}</span> ·{' '}
                      {event.actorEmail || 'system'} · {formatDateTime(event.at)}
                      {event.note ? ` — ${event.note}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
