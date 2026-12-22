import { cn } from '../../utils/cn.js';

/**
 * Classic page header for marketing sub-pages. Ivory surfaces, editorial serif
 * headline and a restrained gold accent rule.
 */
export default function PageHero({ eyebrow, title, description, children, align = 'left', className = '' }) {
  const centered = align === 'center';
  return (
    <section className={cn('page-hero-wash relative overflow-hidden border-b border-line', className)}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute right-[-10%] top-[-14rem] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(closest-side,rgba(23,76,60,0.07),transparent_72%)] dark:bg-[radial-gradient(closest-side,rgba(129,180,154,0.1),transparent_72%)]" />
      </div>

      <div className="marketing-section relative py-16 sm:py-20 lg:py-24">
        <div className={cn('max-w-3xl', centered && 'mx-auto text-center')}>
          {eyebrow && (
            <p
              className={cn(
                'mb-5 flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent',
                centered && 'justify-center'
              )}
            >
              <span className="h-px w-6 bg-[#B49A65]" aria-hidden="true" />
              {eyebrow}
              {centered && <span className="h-px w-6 bg-[#B49A65]" aria-hidden="true" />}
            </p>
          )}
          <h1 className="font-display text-display font-semibold text-[#174C3C] dark:text-fg">
            {title}
          </h1>
          {description && (
            <p className={cn('mt-5 text-[15px] leading-relaxed text-fg-muted sm:text-[1.0625rem]', centered && 'mx-auto max-w-2xl')}>
              {description}
            </p>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}
