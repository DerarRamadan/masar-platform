import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type MasarCardSize = 'lg' | 'md';

export interface MasarCardProps extends HTMLAttributes<HTMLDivElement> {
  chamfer?: MasarCardSize;
  padded?: boolean;
  interactive?: boolean;
  borderClassName?: string;
  innerClassName?: string;
  children: ReactNode;
}

/**
 * Chamfered double-wrapper card: outer `bg-border p-px` + inner `bg-surface`
 * produces a razor-sharp 1px editorial border along all 45-degree chamfers.
 */
export function MasarCard({
  chamfer = 'lg',
  padded = true,
  interactive = false,
  borderClassName,
  innerClassName,
  className,
  children,
  ...rest
}: MasarCardProps) {
  const chamferClass = chamfer === 'lg' ? 'masar-chamfer-lg' : 'masar-chamfer-md';

  return (
    <div
      className={cn(
        'bg-border p-px transition-colors duration-[120ms]',
        chamferClass,
        interactive && 'hover:bg-primary/40',
        borderClassName,
        className
      )}
      {...rest}
    >
      <div
        className={cn(
          'h-full w-full bg-surface text-on-surface',
          chamferClass,
          padded && (chamfer === 'lg' ? 'p-5' : 'p-4'),
          innerClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}

export type MasarButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'destructive'
  | 'whatsapp';

export type MasarButtonSize = 'sm' | 'md' | 'lg';

export interface MasarButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MasarButtonVariant;
  size?: MasarButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
}

export function MasarButton({
  variant = 'primary',
  size = 'md',
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  className,
  disabled,
  type = 'button',
  children,
  ...rest
}: MasarButtonProps) {
  const sizeClasses: Record<MasarButtonSize, string> = {
    sm: 'min-h-[44px] sm:min-h-[34px] px-3 text-label-md gap-1.5',
    md: 'min-h-[44px] sm:min-h-[40px] px-4 text-label-lg gap-2',
    lg: 'min-h-[46px] px-5 text-label-lg gap-2',
  };

  if (variant === 'secondary') {
    return (
      <span
        className={cn(
          'inline-flex bg-input-border p-px masar-chamfer-sm transition-colors duration-[120ms]',
          !disabled && 'hover:bg-primary/50',
          disabled && 'opacity-50',
          fullWidth && 'w-full',
          className
        )}
      >
        <button
          type={type}
          disabled={disabled}
          className={cn(
            'inline-flex w-full items-center justify-center bg-surface text-on-surface font-medium masar-chamfer-sm transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
            !disabled && 'hover:bg-surface-hover active:bg-input-bg',
            disabled && 'cursor-not-allowed',
            sizeClasses[size]
          )}
          {...rest}
        >
          {leadingIcon && <span className="shrink-0">{leadingIcon}</span>}
          <span>{children}</span>
          {trailingIcon && <span className="shrink-0">{trailingIcon}</span>}
        </button>
      </span>
    );
  }

  const variantClasses: Record<Exclude<MasarButtonVariant, 'secondary'>, string> = {
    primary:
      'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary/30',
    ghost:
      'bg-transparent text-on-surface hover:bg-surface-hover active:bg-input-bg focus-visible:ring-2 focus-visible:ring-primary/20',
    destructive:
      'bg-status-full-cap text-on-primary hover:opacity-95 active:opacity-90 focus-visible:ring-2 focus-visible:ring-status-full-cap/30',
    whatsapp:
      'bg-[#15803D] text-on-primary hover:bg-[#166534] active:bg-[#166534] focus-visible:ring-2 focus-visible:ring-[#15803D]/30',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center font-medium masar-chamfer-sm transition-colors duration-[120ms] focus-visible:outline-none',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
      {...rest}
    >
      {leadingIcon && <span className="shrink-0">{leadingIcon}</span>}
      <span>{children}</span>
      {trailingIcon && <span className="shrink-0">{trailingIcon}</span>}
    </button>
  );
}

export type MasarBadgeTone =
  | 'available'
  | 'near-cap'
  | 'full-cap'
  | 'info'
  | 'frozen'
  | 'neutral';

export interface MasarBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: MasarBadgeTone;
  children: ReactNode;
}

const BADGE_TONE_STYLES: Record<
  MasarBadgeTone,
  { dot: string; text: string; bg: string; border: string }
> = {
  available: {
    dot: 'bg-status-available',
    text: 'text-status-available',
    bg: 'bg-surface',
    border: 'bg-border',
  },
  'near-cap': {
    dot: 'bg-status-near-cap',
    text: 'text-status-near-cap',
    bg: 'bg-surface',
    border: 'bg-border',
  },
  'full-cap': {
    dot: 'bg-status-full-cap',
    text: 'text-status-full-cap',
    bg: 'bg-status-full-cap-bg',
    border: 'bg-status-full-cap/30',
  },
  info: {
    dot: 'bg-primary',
    text: 'text-primary',
    bg: 'bg-active-bg',
    border: 'bg-primary/25',
  },
  frozen: {
    dot: 'bg-on-surface-muted',
    text: 'text-on-surface-muted',
    bg: 'bg-surface-subtle',
    border: 'bg-input-border',
  },
  neutral: {
    dot: 'bg-placeholder',
    text: 'text-on-surface',
    bg: 'bg-surface-subtle',
    border: 'bg-border',
  },
};

/**
 * Editorial minimal Status Dot + high-contrast label inside a subtle chamfered chip.
 */
export function MasarBadge({
  tone = 'neutral',
  className,
  children,
  ...rest
}: MasarBadgeProps) {
  const styles = BADGE_TONE_STYLES[tone];
  return (
    <span
      className={cn(
        'inline-flex p-px masar-chamfer-xs',
        styles.border,
        className
      )}
      {...rest}
    >
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-0.5 text-label-md font-medium masar-chamfer-xs',
          styles.bg,
          styles.text
        )}
      >
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', styles.dot)} />
        <span>{children}</span>
      </span>
    </span>
  );
}

export interface MasarPageHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}

export function MasarPageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
  className,
}: MasarPageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-3 border-b border-divider pb-5 sm:flex-row sm:items-end sm:justify-between',
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow && (
          <p className="text-label-md font-medium text-on-surface-muted">
            {eyebrow}
          </p>
        )}
        <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-canvas">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-3xl text-body-md text-on-surface-muted">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </header>
  );
}

export interface MasarStatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: 'default' | 'primary' | 'available' | 'near-cap' | 'full-cap';
  className?: string;
}

const STAT_VALUE_TONE: Record<NonNullable<MasarStatCardProps['tone']>, string> = {
  default: 'text-on-surface',
  primary: 'text-primary',
  available: 'text-status-available',
  'near-cap': 'text-status-near-cap',
  'full-cap': 'text-status-full-cap',
};

/**
 * Clean daylight metric card with tabular-nums and zero decorative sparklines.
 */
export function MasarStatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  className,
}: MasarStatCardProps) {
  return (
    <MasarCard chamfer="md" className={className}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-label-md text-on-surface-muted">{label}</p>
          <p
            className={cn(
              'font-mono text-2xl font-semibold leading-tight tabular-nums',
              STAT_VALUE_TONE[tone]
            )}
          >
            {value}
          </p>
          {hint && (
            <p className="text-label-sm text-placeholder">{hint}</p>
          )}
        </div>
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-surface-subtle text-primary masar-chamfer-sm">
            {icon}
          </div>
        )}
      </div>
    </MasarCard>
  );
}
