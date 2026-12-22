import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function Table({ children, className = '', sticky = false }) {
  return (
    <div className="scroll-x">
      <table
        className={cn('min-w-full divide-y divide-line text-sm', className)}
        data-sticky={sticky || undefined}
      >
        {children}
      </table>
    </div>
  );
}

export function THead({ children, sticky = false }) {
  return (
    <thead className={cn('bg-surface-muted/90 backdrop-blur-sm', sticky && 'sticky top-0 z-10')}>
      {children}
    </thead>
  );
}

export function TBody({ children }) {
  return <tbody className="divide-y divide-line bg-surface">{children}</tbody>;
}

export function TR({ children, className = '', interactive = true, ...props }) {
  return (
    <tr
      className={cn(interactive && 'transition-colors hover:bg-primary-soft/20', className)}
      {...props}
    >
      {children}
    </tr>
  );
}

export function Th({
  children,
  className = '',
  sortable = false,
  sorted = false,
  onSort,
  align = 'left',
  ...props
}) {
  const alignment = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
  const ariaSort = sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : sortable ? 'none' : undefined;
  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={cn(
        'whitespace-nowrap px-5 py-3 text-caption font-medium tracking-[0.01em] text-fg-subtle',
        alignment,
        className
      )}
      {...props}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            'inline-flex items-center gap-1 rounded transition hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            alignment === 'text-right' && 'flex-row-reverse'
          )}
        >
          {children}
          {sorted === 'asc' ? (
            <ArrowUp size={12} aria-hidden="true" />
          ) : sorted === 'desc' ? (
            <ArrowDown size={12} aria-hidden="true" />
          ) : (
            <ChevronsUpDown size={12} className="opacity-50" aria-hidden="true" />
          )}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function Td({ children, className = '', align = 'left', ...props }) {
  const alignment = align === 'right' ? 'text-right tabular' : align === 'center' ? 'text-center' : 'text-left';
  return (
    <td className={cn('px-5 py-3 align-middle text-fg', alignment, className)} {...props}>
      {children}
    </td>
  );
}

export function TableEmpty({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-0">
        {children}
      </td>
    </tr>
  );
}
