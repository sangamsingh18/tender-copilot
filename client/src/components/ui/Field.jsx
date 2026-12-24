import { forwardRef } from 'react';
import { Search } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = '',
  required = false,
  optional = false,
}) {
  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="mb-1.5 flex items-baseline gap-1.5 text-label font-medium text-fg"
        >
          <span>{label}</span>
          {required && (
            <span className="text-danger" aria-hidden="true">
              *
            </span>
          )}
          {optional && <span className="text-caption font-normal text-fg-subtle">Optional</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 flex items-start gap-1 text-caption text-danger" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-caption text-fg-subtle">{hint}</p>
      )}
    </div>
  );
}

const inputClasses = 'field-base';

export const Input = forwardRef(function Input({ className = '', icon: Icon, ...props }, ref) {
  if (!Icon) {
    return <input ref={ref} className={cn(inputClasses, className)} {...props} />;
  }
  return (
    <span className="relative block">
      <Icon
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle"
      />
      <input ref={ref} className={cn(inputClasses, 'pl-9', className)} {...props} />
    </span>
  );
});

export const Select = forwardRef(function Select({ className = '', children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(inputClasses, 'cursor-pointer pr-8', className)} {...props}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef(function Textarea({ className = '', ...props }, ref) {
  return <textarea ref={ref} className={cn(inputClasses, 'resize-y', className)} {...props} />;
});

export function SearchInput({ value, onChange, onClear, placeholder = 'Search…', className = '', id, ...props }) {
  return (
    <div className={cn('relative', className)}>
      <Search
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle"
      />
      <input
        id={id}
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={cn(inputClasses, 'pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden')}
        {...props}
      />
      {value && onClear && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={onClear}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle transition hover:bg-bg-subtle hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}

export function Checkbox({ id, label, className = '', ...props }) {
  return (
    <label
      htmlFor={id}
      className={cn('flex cursor-pointer items-center gap-2.5 text-sm text-fg', className)}
    >
      <input
        id={id}
        type="checkbox"
        className="h-4 w-4 rounded border-line-strong bg-bg-subtle accent-primary focus:ring-2 focus:ring-primary/30 focus:ring-offset-0"
        {...props}
      />
      {label}
    </label>
  );
}

export function Switch({ id, checked, onChange, label, description, disabled = false }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={description ? id + '-description' : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed"
    >
      <span className="min-w-0">
        <span className="block text-label font-medium text-fg">{label}</span>
        {description && (
          <span id={id + '-description'} className="mt-0.5 block text-caption text-fg-muted">{description}</span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-primary-solid' : 'bg-line-strong',
          disabled && 'opacity-50'
        )}
      >
        <span className={cn(
          'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none',
          checked ? 'translate-x-5' : 'translate-x-0'
        )} />
      </span>
    </button>
  );
}
