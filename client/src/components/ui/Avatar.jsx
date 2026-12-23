import { useEffect, useState } from 'react';
import { cn } from '../../utils/cn.js';
import { initials, resolveAssetUrl } from '../../utils/format.js';

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

const TONES = {
  primary: 'bg-primary-solid text-on-primary',
  neutral: 'bg-surface-muted text-fg-muted ring-1 ring-inset ring-line',
  accent: 'bg-accent-soft text-accent ring-1 ring-inset ring-accent/25',
};

export default function Avatar({ name, src, size = 'md', tone = 'primary', className = '' }) {
  const [failed, setFailed] = useState(false);
  // Reset the failure flag whenever the source changes so a newly uploaded
  // photo is never hidden behind a stale load error.
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const showImage = Boolean(src) && !failed;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-semibold',
        SIZES[size] || SIZES.md,
        !showImage && (TONES[tone] || TONES.primary),
        className
      )}
      aria-hidden={showImage ? 'true' : 'true'}
      title={name || undefined}
    >
      {showImage ? (
        <img
          src={resolveAssetUrl(src)}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
          loading="lazy"
          decoding="async"
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
