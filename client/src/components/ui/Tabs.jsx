import { useRef } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Accessible tab strip.
 * `tabs` items: { key, label, count?, icon? }
 */
export default function Tabs({
  tabs = [],
  value,
  onChange,
  variant = 'underline',
  className = '',
  'aria-label': ariaLabel = 'Sections',
}) {
  const listRef = useRef(null);

  const move = (direction) => {
    const index = tabs.findIndex((tab) => tab.key === value);
    const next = (index + direction + tabs.length) % tabs.length;
    onChange?.(tabs[next].key);
    const buttons = listRef.current?.querySelectorAll('[role="tab"]');
    buttons?.[next]?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange?.(tabs[0]?.key);
    } else if (event.key === 'End') {
      event.preventDefault();
      onChange?.(tabs[tabs.length - 1]?.key);
    }
  };

  if (variant === 'segmented') {
    return (
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
        className={cn(
          'scrollbar-none inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-line bg-surface-muted p-1',
          className
        )}
      >
        {tabs.map((tab) => {
          const active = tab.key === value;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange?.(tab.key)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-label transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                active
                  ? 'bg-surface text-fg shadow-xs ring-1 ring-primary/30'
                  : 'text-fg-muted hover:bg-surface/50 hover:text-fg'
              )}
            >
              {Icon && <Icon size={14} aria-hidden="true" />}
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular',
                    active ? 'bg-primary-soft text-primary' : 'bg-surface text-fg-subtle'
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={cn('border-b border-line', className)}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
        className="scrollbar-none flex items-stretch gap-1 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const active = tab.key === value;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange?.(tab.key)}
              className={cn(
                'relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-label transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                active
                  ? 'text-fg'
                  : 'text-fg-muted hover:text-fg'
              )}
            >
              {Icon && <Icon size={14} aria-hidden="true" />}
              {tab.label}
              {tab.count !== undefined && (
                <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold tabular text-fg-subtle">
                  {tab.count}
                </span>
              )}
              <span
                className={cn(
                  'absolute inset-x-2 -bottom-px h-0.5 rounded-full transition-opacity',
                  active ? 'bg-primary opacity-100' : 'opacity-0'
                )}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
