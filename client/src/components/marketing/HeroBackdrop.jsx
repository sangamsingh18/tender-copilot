/**
 * Titanium & Ice Blue hero backdrop: a quiet titanium wash with a deep-navy
 * planetary horizon arc, soft ice-blue atmospheric glow and fine architectural
 * rules. Built with CSS and SVG only.
 */
export default function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Titanium wash (light) / deep navy wash (dark) */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#F8FAFC_0%,#F4F6F8_62%,#F4F6F8_100%)] dark:hidden" />
      <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,#0B1220_0%,#0B1220_70%,#0B1220_100%)] dark:block" />

      {/* Ice-blue atmospheric glow */}
      <div className="absolute right-[-14%] top-[-20%] h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(closest-side,rgba(56,189,248,0.24),transparent_70%)] dark:bg-[radial-gradient(closest-side,rgba(56,189,248,0.2),transparent_70%)]" />
      <div className="absolute left-[-10%] top-[20%] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(closest-side,rgba(2,132,199,0.1),transparent_72%)] dark:bg-[radial-gradient(closest-side,rgba(2,132,199,0.14),transparent_72%)]" />

      {/* Planetary horizon: layered arcs rising behind the preview */}
      <svg
        className="absolute bottom-[-34%] left-1/2 h-[62rem] w-[110rem] max-w-none -translate-x-1/2 opacity-70 dark:opacity-80"
        viewBox="0 0 1760 992"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
      >
        <defs>
          <linearGradient id="bq-horizon-fill" x1="880" y1="0" x2="880" y2="992" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0F172A" stopOpacity="0.92" />
            <stop offset="0.55" stopColor="#0369A1" stopOpacity="0.36" />
            <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bq-horizon-rim" x1="180" y1="120" x2="1580" y2="120" gradientUnits="userSpaceOnUse">
            <stop stopColor="#BAE6FD" stopOpacity="0" />
            <stop offset="0.5" stopColor="#7DD3FC" stopOpacity="0.95" />
            <stop offset="1" stopColor="#BAE6FD" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="880" cy="380" r="760" fill="url(#bq-horizon-fill)" />
        <circle cx="880" cy="380" r="760" stroke="url(#bq-horizon-rim)" strokeWidth="1.5" />
        <circle cx="880" cy="380" r="860" stroke="#7DD3FC" strokeOpacity="0.16" strokeWidth="1" />
        <circle cx="880" cy="380" r="960" stroke="#7DD3FC" strokeOpacity="0.08" strokeWidth="1" />
      </svg>

      {/* Fade into the page surface at the base */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />

      {/* Fine vertical rules */}
      <div className="absolute inset-y-0 left-1/2 hidden w-full max-w-7xl -translate-x-1/2 lg:block">
        <span className="absolute inset-y-0 left-0 w-px bg-line/60" />
        <span className="absolute inset-y-0 right-0 w-px bg-line/60" />
      </div>

      {/* Ice-blue hairline accent */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#38BDF8]/70 to-transparent" />
    </div>
  );
}
