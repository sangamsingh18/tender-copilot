/**
 * Classic hero backdrop: soft ivory wash, fine architectural rules and a
 * restrained champagne-gold accent line. Built with CSS and SVG only.
 */
export default function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Warm ivory wash with a quiet forest tint on the right */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#FAFBF8_0%,#F6F7F2_70%,#F6F7F2_100%)] dark:bg-none" />
      <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,#101D18_0%,#101D18_100%)] dark:block" />
      <div className="absolute right-[-12%] top-[-18%] h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(closest-side,rgba(23,76,60,0.08),transparent_72%)] dark:bg-[radial-gradient(closest-side,rgba(129,180,154,0.12),transparent_72%)]" />

      {/* Fine vertical rules */}
      <div className="absolute inset-y-0 left-1/2 hidden w-full max-w-6xl -translate-x-1/2 lg:block">
        <span className="absolute inset-y-0 left-0 w-px bg-line/60" />
        <span className="absolute inset-y-0 right-0 w-px bg-line/60" />
      </div>

      {/* Gold hairline accent */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#B49A65]/50 to-transparent" />
    </div>
  );
}
