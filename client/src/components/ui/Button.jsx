import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn.js';

const BASE =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-50';

const VARIANTS = {
  primary: 'cta-primary font-semibold',
  secondary:
    'border border-line-strong bg-surface text-fg shadow-xs hover:border-primary/45 hover:bg-surface-elevated',
  outline: 'border border-primary/45 bg-transparent text-primary hover:bg-primary-soft',
  ghost: 'bg-transparent text-fg-muted hover:bg-surface-muted hover:text-fg',
  subtle: 'bg-primary-soft text-primary hover:bg-primary/15',
  danger: 'bg-danger text-white shadow-xs hover:brightness-95',
  'danger-ghost': 'text-danger hover:bg-danger-soft',
};

const SIZES = {
  xs: 'h-7 gap-1.5 px-2 text-caption',
  sm: 'h-9 px-3 text-label',
  md: 'h-10 px-4 text-label',
  lg: 'h-12 px-6 text-sm',
};

const ICON_SIZES = { xs: 14, sm: 15, md: 16, lg: 17 };

export default function Button({
  as: Component = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  iconRight: IconRight,
  className = '',
  children,
  disabled,
  fullWidth = false,
  type,
  ...props
}) {
  const isButton = Component === 'button';
  const iconSize = ICON_SIZES[size] ?? 16;
  const iconOnly = !children;

  return (
    <Component
      className={cn(
        BASE,
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        iconOnly && 'px-0',
        iconOnly &&
          (size === 'xs' ? 'w-7' : size === 'sm' ? 'w-9' : size === 'lg' ? 'w-12' : 'w-10'),
        fullWidth && 'w-full',
        className
      )}
      disabled={isButton ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      {...(isButton ? { type: type || 'button' } : {})}
      {...props}
    >
      {loading ? (
        <Loader2 size={iconSize} className="animate-spin" aria-hidden="true" />
      ) : Icon ? (
        <Icon size={iconSize} aria-hidden="true" />
      ) : null}
      {children}
      {IconRight && !loading ? <IconRight size={iconSize} aria-hidden="true" /> : null}
    </Component>
  );
}
