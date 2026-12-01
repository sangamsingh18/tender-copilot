import { History } from 'lucide-react';
import { EmptyState } from './ui/States.jsx';
import { timeAgo } from '../utils/format.js';

export default function ActivityFeed({ items = [], compact = false }) {
  if (!items.length) {
    return (
      <EmptyState
        icon={History}
        compact={compact}
        title="No activity yet"
        description="Tender uploads, bid generation and review decisions will appear here."
      />
    );
  }

  return (
    <ol className="divide-y divide-line">
      {items.map((item) => (
        <li key={item.id} className="flex gap-3 px-5 py-3">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-caption leading-snug text-fg">{item.description || item.action}</p>
            <p className="mt-0.5 text-[11px] text-fg-subtle">
              {timeAgo(item.createdAt)}
              {item.actorEmail && item.actorEmail !== 'system' ? ` · ${item.actorEmail}` : ''}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
