/**
 * Cinematic hero atmosphere: emerald ambient glow, orbital curves, a faint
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
      {/* Ambient emerald light from above */}
      <div className="ambient-glow absolute left-1/2 top-[-24rem] h-[48rem] w-[76rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.32),rgba(16,185,129,0.1)_46%,transparent_76%)] blur-2xl" />
      <div className="absolute left-[8%] top-[18%] h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="absolute right-[6%] top-[10%] h-72 w-72 rounded-full bg-teal-300/10 blur-3xl" />

      {/* Faint perspective grid */}
      <div className="cinematic-grid absolute inset-0 opacity-80" />

      {/* Distant light points */}
      <div className="absolute inset-0">
        {STARS.map(([left, top, size, opacity], index) => (
          <span
            key={index}
            className="absolute rounded-full bg-emerald-100"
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
        className="absolute left-1/2 top-[16rem] hidden h-[58rem] w-[92rem] max-w-none -translate-x-1/2 text-emerald-300/45 sm:block"
        viewBox="0 0 1472 928"
        fill="none"
      >
        <defs>
          <linearGradient id="orbit-line" x1="0" y1="0" x2="1472" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#34D399" stopOpacity="0" />
            <stop offset="0.22" stopColor="#34D399" stopOpacity="0.55" />
            <stop offset="0.5" stopColor="#5EEAD4" stopOpacity="0.85" />
            <stop offset="0.78" stopColor="#34D399" stopOpacity="0.55" />
            <stop offset="1" stopColor="#34D399" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="orbit-line-soft" x1="0" y1="0" x2="1472" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#34D399" stopOpacity="0" />
            <stop offset="0.3" stopColor="#34D399" stopOpacity="0.28" />
            <stop offset="0.7" stopColor="#34D399" stopOpacity="0.28" />
            <stop offset="1" stopColor="#34D399" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="orbit-dot-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#5EEAD4" stopOpacity="0.95" />
            <stop offset="0.4" stopColor="#34D399" stopOpacity="0.55" />
            <stop offset="1" stopColor="#34D399" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="736"
          cy="500"
          rx="700"
          ry="300"
          stroke="url(#orbit-line)"
          strokeWidth="1.2"
          transform="rotate(-9 736 500)"
        />
        <ellipse
          cx="736"
          cy="516"
          rx="560"
          ry="228"
          stroke="url(#orbit-line-soft)"
          strokeWidth="1"
          transform="rotate(-9 736 516)"
        />
        <path
          d="M36 640C240 520 480 420 736 400C992 380 1232 432 1436 570"
          stroke="url(#orbit-line-soft)"
          strokeWidth="1"
        />
        <circle cx="198" cy="400" r="22" fill="url(#orbit-dot-glow)" />
        <circle cx="198" cy="400" r="3" fill="#A7F3D0" />
        <circle cx="1272" cy="332" r="26" fill="url(#orbit-dot-glow)" />
        <circle cx="1272" cy="332" r="3.5" fill="#A7F3D0" />
        <circle cx="1080" cy="646" r="18" fill="url(#orbit-dot-glow)" opacity="0.8" />
        <circle cx="1080" cy="646" r="2.5" fill="#A7F3D0" />
      </svg>
    </div>
  );
}
