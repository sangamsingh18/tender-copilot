import { cn } from '../../utils/cn.js';

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  className = '',
  children,
}) {
  return (
    <div
      className={cn(
        'max-w-2xl',
        align === 'center' && 'mx-auto text-center',
        className
      )}
    >
      {eyebrow && (
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft/60 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
          <span className="h-1 w-1 rounded-full bg-primary" aria-hidden="true" />
          {eyebrow}
        </p>
      )}
      <h2 className="font-display text-h2 font-medium tracking-[-0.03em] text-fg sm:text-[2.15rem] sm:leading-[1.12]">
        {title}
      </h2>
      {description && (
        <p className={cn('mt-4 text-body leading-relaxed text-fg-muted', align === 'center' && 'mx-auto max-w-xl')}>
          {description}
        </p>
      )}
      {children}
    </div>
  );
}
