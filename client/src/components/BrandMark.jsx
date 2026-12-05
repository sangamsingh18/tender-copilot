import { cn } from '../utils/cn.js';

/** Architectural tender-dossier & verification mark for Tender Copilot. */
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
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none">
        <path
          d="M6.5 3.75H14.25L18.25 7.75V19.25C18.25 19.8023 17.8023 20.25 17.25 20.25H6.5C5.94772 20.25 5.5 19.8023 5.5 19.25V4.75C5.5 4.19772 5.94772 3.75 6.5 3.75Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M14 3.75V8H18.25"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9 13.4L11.2 15.6L15.2 11.4"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
