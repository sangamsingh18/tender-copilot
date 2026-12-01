import { cn } from '../../utils/cn.js';

const TONES = {
  neutral: 'bg-surface-muted text-fg-muted ring-line',
  primary: 'bg-primary-soft text-primary ring-primary/20',
  accent: 'bg-accent-soft text-accent ring-accent/25',
  success: 'bg-success-soft text-success ring-success/25',
  warning: 'bg-warning-soft text-warning ring-warning/25',
  danger: 'bg-danger-soft text-danger ring-danger/25',
  info: 'bg-info-soft text-info ring-info/25',
  // Legacy tone name kept for existing call sites.
  teal: 'bg-primary-soft text-primary ring-primary/20',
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

const TENDER_LABELS = {
  draft: 'Draft',
  submitted: 'Submitted',
  processing: 'Processing',
  under_review: 'Under review',
  won: 'Won',
  lost: 'Lost',
  archived: 'Archived',
};

const DOT_COLORS = {
  neutral: 'bg-fg-subtle',
  primary: 'bg-primary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  teal: 'bg-primary',
};

export default function Badge({ children, tone = 'neutral', dot = false, className = '' }) {
  const resolved = TONES[tone] ? tone : 'neutral';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption font-medium ring-1 ring-inset',
        TONES[resolved],
        className
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', DOT_COLORS[resolved])} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function TenderStatusBadge({ status }) {
  return (
    <Badge tone={TENDER_TONES[status] || 'neutral'} dot>
      {TENDER_LABELS[status] || status || 'Unknown'}
    </Badge>
  );
}

export function RoleBadge({ role }) {
  return (
    <Badge tone={role === 'admin' ? 'primary' : 'neutral'}>
      {role === 'admin' ? 'Admin' : 'User'}
    </Badge>
  );
}

const PROCESSING_TONES = {
  pending: 'warning',
  processing: 'info',
  completed: 'success',
  failed: 'danger',
};

const PROCESSING_LABELS = {
  pending: 'Queued',
  processing: 'Processing',
  completed: 'Processed',
  failed: 'Failed',
};

export function ProcessingStatusBadge({ status }) {
  return (
    <Badge tone={PROCESSING_TONES[status] || 'neutral'} dot>
      {PROCESSING_LABELS[status] || status || 'Unknown'}
    </Badge>
  );
}

export function UserStatusBadge({ status }) {
  return (
    <Badge tone={status === 'active' ? 'success' : 'danger'} dot>
      {status === 'active' ? 'Active' : 'Disabled'}
    </Badge>
  );
}

const BID_TONES = {
  draft: 'neutral',
  generating: 'info',
  generated: 'accent',
  needs_information: 'warning',
  under_review: 'primary',
  approved: 'success',
  ready_for_export: 'success',
  rejected: 'danger',
  generation_failed: 'danger',
};

const BID_LABELS = {
  draft: 'Draft',
  generating: 'Generating',
  generated: 'Generated',
  needs_information: 'Needs information',
  under_review: 'Under review',
  approved: 'Approved',
  ready_for_export: 'Ready for export',
  rejected: 'Rejected',
  generation_failed: 'Generation failed',
};

export function BidStatusBadge({ status }) {
  return (
    <Badge tone={BID_TONES[status] || 'neutral'} dot>
      {BID_LABELS[status] || status || 'Unknown'}
    </Badge>
  );
}
