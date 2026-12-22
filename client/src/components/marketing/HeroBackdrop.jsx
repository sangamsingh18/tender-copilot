/**
 * Cinematic hero atmosphere: electric-lime ambient glow, orbital curves, a faint
 * perspective grid, and distant light points. Built with SVG and CSS only.
 */
const STARS = [
  [6, 18, 1.5, 0.5],
  [13, 42, 1, 0.35],
  [21, 12, 1.5, 0.55],
  [29, 31, 1, 0.3],
  [36, 9, 1, 0.45],
  [44, 24, 1.5, 0.4],
  [52, 14, 1, 0.3],
  [59, 36, 1.5, 0.5],
  [67, 7, 1, 0.35],
  [74, 27, 1.5, 0.45],
  [82, 15, 1, 0.4],
  [89, 33, 1.5, 0.5],
  [94, 46, 1, 0.3],
  [16, 62, 1, 0.25],
  [85, 60, 1, 0.3],
  [48, 5, 1, 0.5],
];

export default function HeroBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Ambient lime light from above */}
      <div className="ambient-glow absolute left-1/2 top-[-26rem] h-[50rem] w-[82rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(190,242,100,0.24),rgba(101,163,13,0.1)_46%,transparent_76%)] blur-2xl" />
      <div className="absolute left-[6%] top-[20%] h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />
      <div className="absolute right-[5%] top-[12%] h-72 w-72 rounded-full bg-lime-200/10 blur-3xl" />

      {/* Faint perspective grid */}
      <div className="cinematic-grid absolute inset-0 opacity-80" />

      {/* Distant light points */}
      <div className="absolute inset-0 dark:block">
        {STARS.map(([left, top, size, opacity], index) => (
          <span
            key={index}
            className="absolute rounded-full bg-lime-100"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: `${size}px`,
              height: `${size}px`,
              opacity,
            }}
          />
        ))}
      </div>

      {/* Orbital curves */}
      <svg
        className="absolute left-1/2 top-[13rem] hidden h-[62rem] w-[96rem] max-w-none -translate-x-1/2 opacity-80 sm:block"
        viewBox="0 0 1536 992"
        fill="none"
      >
        <defs>
          <linearGradient id="orbit-line" x1="0" y1="0" x2="1536" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#A3E635" stopOpacity="0" />
            <stop offset="0.22" stopColor="#BEF264" stopOpacity="0.45" />
            <stop offset="0.5" stopColor="#D9F99D" stopOpacity="0.8" />
            <stop offset="0.78" stopColor="#BEF264" stopOpacity="0.45" />
            <stop offset="1" stopColor="#A3E635" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="orbit-line-soft" x1="0" y1="0" x2="1536" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#BEF264" stopOpacity="0" />
            <stop offset="0.3" stopColor="#BEF264" stopOpacity="0.22" />
            <stop offset="0.7" stopColor="#BEF264" stopOpacity="0.22" />
            <stop offset="1" stopColor="#BEF264" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="orbit-dot-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#D9F99D" stopOpacity="0.95" />
            <stop offset="0.4" stopColor="#BEF264" stopOpacity="0.5" />
            <stop offset="1" stopColor="#BEF264" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="768"
          cy="520"
          rx="730"
          ry="310"
          stroke="url(#orbit-line)"
          strokeWidth="1.2"
          transform="rotate(-9 768 520)"
        />
        <ellipse
          cx="768"
          cy="536"
          rx="584"
          ry="236"
          stroke="url(#orbit-line-soft)"
          strokeWidth="1"
          transform="rotate(-9 768 536)"
        />
        <path
          d="M36 668C250 544 500 438 768 418C1036 398 1286 450 1500 594"
          stroke="url(#orbit-line-soft)"
          strokeWidth="1"
        />
        <circle cx="198" cy="400" r="22" fill="url(#orbit-dot-glow)" />
        <circle cx="198" cy="400" r="3" fill="#ECFCCB" />
        <circle cx="1312" cy="330" r="26" fill="url(#orbit-dot-glow)" />
        <circle cx="1312" cy="330" r="3.5" fill="#ECFCCB" />
        <circle cx="1104" cy="668" r="18" fill="url(#orbit-dot-glow)" opacity="0.8" />
        <circle cx="1104" cy="668" r="2.5" fill="#ECFCCB" />
      </svg>
    </div>
  );
}
