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
      {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
      <h2 className="text-h2 text-fg sm:text-[1.75rem]">{title}</h2>
      {description && (
        <p className={cn('mt-3 text-body leading-relaxed text-fg-muted', align === 'center' && 'mx-auto max-w-xl')}>
          {description}
        </p>
      )}
      {children}
    </div>
  );
}
