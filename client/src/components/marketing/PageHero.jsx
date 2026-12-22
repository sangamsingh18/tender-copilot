import { cn } from '../../utils/cn.js';

/**
 * Cinematic page header for marketing sub-pages. Reuses the hero glow, orbital
 * arcs, and grid so every public page carries the same dark emerald identity.
 */
export default function PageHero({ eyebrow, title, description, children, align = 'left', className = '' }) {
  const centered = align === 'center';
  return (
    <section className={cn('page-hero-wash relative overflow-hidden border-b border-line', className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="ambient-glow absolute left-1/2 top-[-26rem] h-[42rem] w-[68rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.26),rgba(16,185,129,0.08)_46%,transparent_76%)] blur-2xl" />
        <div className="cinematic-grid absolute inset-0 opacity-60" />
        <svg
          className="absolute left-1/2 top-[-6rem] h-[30rem] w-[80rem] max-w-none -translate-x-1/2 text-emerald-300/40"
          viewBox="0 0 1280 480"
          fill="none"
        >
          <defs>
            <linearGradient id="page-orbit" x1="0" y1="0" x2="1280" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#34D399" stopOpacity="0" />
              <stop offset="0.5" stopColor="#5EEAD4" stopOpacity="0.7" />
              <stop offset="1" stopColor="#34D399" stopOpacity="0" />
            </linearGradient>
          </defs>
          <ellipse cx="640" cy="250" rx="620" ry="190" stroke="url(#page-orbit)" strokeWidth="1" transform="rotate(-7 640 250)" />
          <ellipse cx="640" cy="262" rx="480" ry="138" stroke="url(#page-orbit)" strokeOpacity="0.45" strokeWidth="1" transform="rotate(-7 640 262)" />
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-bg to-transparent" />
      </div>

      <div className="marketing-section relative py-16 sm:py-20 lg:py-24">
        <div className={cn('max-w-3xl', centered && 'mx-auto text-center')}>
          {eyebrow && (
            <p className="hero-pill mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-glow-sm" aria-hidden="true" />
              {eyebrow}
            </p>
          )}
          <h1 className="font-display text-display text-gradient-hero sm:text-[3.25rem]">{title}</h1>
          {description && (
            <p className={cn('mt-5 text-body leading-relaxed text-fg-muted sm:text-[1.0625rem]', centered && 'mx-auto max-w-2xl')}>
              {description}
            </p>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}
