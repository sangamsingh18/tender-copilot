import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from './ui/Button.jsx';
import { cn } from '../utils/cn.js';

function pageWindow(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  const values = new Set([1, pages, page - 1, page, page + 1]);
  const sorted = [...values].filter((value) => value >= 1 && value <= pages).sort((a, b) => a - b);
  const output = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) output.push('…');
    output.push(value);
  });
  return output;
}

export default function Pagination({ page, pages, total, onChange, label = 'records' }) {
  if (!total) return null;
  const safePages = Math.max(1, pages || 1);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3"
    >
      <p className="text-caption text-fg-muted">
        Page <span className="font-medium text-fg">{page}</span> of{' '}
        <span className="font-medium text-fg">{safePages}</span> ·{' '}
        <span className="tabular">{total}</span> {label}
      </p>
      <div className="flex items-center gap-1">
        <Button
          variant="secondary"
          size="sm"
          icon={ChevronLeft}
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="hidden sm:inline-flex"
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={ChevronLeft}
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="sm:hidden"
        />
        <span className="hidden items-center gap-1 sm:flex">
          {pageWindow(page, safePages).map((value, index) =>
            value === '…' ? (
              <span key={`gap-${index}`} className="px-1 text-caption text-fg-subtle" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={value}
                type="button"
                aria-current={value === page ? 'page' : undefined}
                aria-label={`Page ${value}`}
                onClick={() => onChange(value)}
                className={cn(
                  'h-8 min-w-8 rounded-md px-2 text-caption font-medium tabular transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  value === page
                    ? 'bg-primary-soft text-primary'
                    : 'text-fg-muted hover:bg-surface-muted hover:text-fg'
                )}
              >
                {value}
              </button>
            )
          )}
        </span>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Next page"
          disabled={page >= safePages}
          onClick={() => onChange(page + 1)}
          className="hidden sm:inline-flex"
        >
          Next
          <ChevronRight size={15} aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={ChevronRight}
          aria-label="Next page"
          disabled={page >= safePages}
          onClick={() => onChange(page + 1)}
          className="sm:hidden"
        />
      </div>
    </nav>
  );
}
