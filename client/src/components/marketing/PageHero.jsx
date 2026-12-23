import { cn } from '../../utils/cn.js';

/**
 * Page header for marketing sub-pages. Titanium surfaces, Manrope headline
 * and a restrained ice-blue accent rule.
 */
export default function PageHero({ eyebrow, title, description, children, align = 'left', className = '' }) {
  const centered = align === 'center';
  return (
    <section className={cn('page-hero-wash relative overflow-hidden border-b border-line', className)}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute right-[-10%] top-[-14rem] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(closest-side,rgba(56,189,248,0.22),transparent_72%)]" />
        <div className="absolute -bottom-40 left-1/2 h-[22rem] w-[70rem] -translate-x-1/2 rounded-[100%] border-t border-[#38BDF8]/20 bg-[radial-gradient(closest-side,rgba(3,105,161,0.1),transparent_75%)]" />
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
              <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />
              {eyebrow}
              {centered && <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />}
            </p>
          )}
          <h1 className="font-display text-display font-bold text-fg">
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
