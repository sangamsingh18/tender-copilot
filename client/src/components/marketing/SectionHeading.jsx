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
        <p
          className={cn(
            'mb-4 flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent',
            align === 'center' && 'justify-center'
          )}
        >
          <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />
          {eyebrow}
          {align === 'center' && <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />}
        </p>
      )}
      <h2 className="font-display text-[1.75rem] font-bold leading-[1.12] tracking-[-0.025em] text-fg sm:text-[2.25rem]">
        {title}
      </h2>
      {description && (
        <p className={cn('mt-4 text-[15px] leading-relaxed text-fg-muted', align === 'center' && 'mx-auto max-w-xl')}>
          {description}
        </p>
      )}
      {children}
    </div>
  );
}
