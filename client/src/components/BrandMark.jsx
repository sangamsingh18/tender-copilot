import { cn } from '../utils/cn.js';

/**
 * Official BidQuiver logo component backed by the approved vector assets in /public/brand/.
 * - variant="wordmark": Full BidQuiver logo (aspect 1526:321)
 * - variant="mark": Exact Q-target emblem cropped directly from the official SVG (aspect 1:1)
 * - tone="auto": Swaps light/dark variants automatically using the Tailwind `dark` class
 * - tone="light": Always renders the dark-ink logo (for light surfaces)
 * - tone="dark": Always renders the light-ink logo (for dark surfaces)
 */
export default function BrandMark({
  variant = 'mark',
  tone = 'auto',
  size = 30,
  height = 24,
  className = '',
  alt = 'BidQuiver',
}) {
  if (variant === 'wordmark') {
    const imgStyle = { height: `${height}px`, width: 'auto' };
    if (tone === 'dark') {
      return (
        <img
          src="/brand/bidquiver-logo-dark.svg"
          alt={alt}
          width={Math.round(height * (1526 / 321))}
          height={height}
          style={imgStyle}
          className={cn('block shrink-0 select-none', className)}
          decoding="async"
        />
      );
    }
    if (tone === 'light') {
      return (
        <img
          src="/brand/BidQuiver_logo_v1.svg"
          alt={alt}
          width={Math.round(height * (1526 / 321))}
          height={height}
          style={imgStyle}
          className={cn('block shrink-0 select-none', className)}
          decoding="async"
        />
      );
    }
    return (
      <span className={cn('inline-flex shrink-0 items-center', className)}>
        <img
          src="/brand/BidQuiver_logo_v1.svg"
          alt={alt}
          width={Math.round(height * (1526 / 321))}
          height={height}
          style={imgStyle}
          className="block select-none dark:hidden"
          decoding="async"
        />
        <img
          src="/brand/bidquiver-logo-dark.svg"
          alt={alt}
          width={Math.round(height * (1526 / 321))}
          height={height}
          style={imgStyle}
          className="hidden select-none dark:block"
          decoding="async"
        />
      </span>
    );
  }

  const markStyle = { width: `${size}px`, height: `${size}px` };
  if (tone === 'dark' || tone === 'inverse') {
    return (
      <span
        className={cn('inline-flex shrink-0 items-center justify-center', className)}
        style={markStyle}
      >
        <img
          src="/brand/bidquiver-mark-dark.svg"
          alt={alt}
          width={size}
          height={size}
          className="h-full w-full select-none object-contain"
          decoding="async"
        />
      </span>
    );
  }
  if (tone === 'light') {
    return (
      <span
        className={cn('inline-flex shrink-0 items-center justify-center', className)}
        style={markStyle}
      >
        <img
          src="/brand/bidquiver-mark.svg"
          alt={alt}
          width={size}
          height={size}
          className="h-full w-full select-none object-contain"
          decoding="async"
        />
      </span>
    );
  }
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      style={markStyle}
    >
      <img
        src="/brand/bidquiver-mark.svg"
        alt={alt}
        width={size}
        height={size}
        className="block h-full w-full select-none object-contain dark:hidden"
        decoding="async"
      />
      <img
        src="/brand/bidquiver-mark-dark.svg"
        alt={alt}
        width={size}
        height={size}
        className="hidden h-full w-full select-none object-contain dark:block"
        decoding="async"
      />
    </span>
  );
}
