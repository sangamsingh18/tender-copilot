import { cn } from '../utils/cn.js';

/** "Signal" mark: three ascending bars cut by a forward chevron. */
export default function BrandMark({ size = 32, className = '', tone = 'primary' }) {
  const tones = {
    primary: 'bg-primary text-white',
    inverse: 'bg-white text-primary',
    subtle: 'bg-primary-soft text-primary',
  };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg',
        tones[tone] || tones.primary,
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="none">
        <path d="M4 17.5V13" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M9.3 17.5V9.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M14.6 17.5V6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M17.6 9.6L20 7.2L17.6 4.8"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
