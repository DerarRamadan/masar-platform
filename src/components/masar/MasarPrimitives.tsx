import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { X } from 'lucide-react';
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
 * Chamfered double-wrapper card: outer `bg-[#D4D8DF] p-px` + inner `bg-[#FFFFFF]`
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
        'bg-[#D4D8DF] p-px transition-colors duration-[120ms]',
        chamferClass,
        interactive && 'hover:bg-[#003B8E]/45',
        borderClassName,
        className
      )}
      {...rest}
    >
      <div
        className={cn(
          'h-full w-full bg-[#FFFFFF] text-[#1B2430]',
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

  if (variant === 'secondary' || variant === 'whatsapp') {
    const isWhatsApp = variant === 'whatsapp';
    return (
      <span
        className={cn(
          'inline-flex p-px masar-chamfer-sm transition-colors duration-[120ms]',
          isWhatsApp
            ? 'bg-[#D4D8DF] hover:bg-[#0C8B51]/70'
            : 'bg-[#D4D8DF] hover:bg-[#003B8E]/50',
          fullWidth && 'w-full',
          disabled && 'opacity-50 pointer-events-none'
        )}
      >
        <button
          type={type}
          disabled={disabled}
          className={cn(
            'inline-flex w-full items-center justify-center bg-[#FFFFFF] text-[#1B2430] font-medium masar-chamfer-sm transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2',
            isWhatsApp
              ? 'hover:bg-[#F0FDF4] active:bg-[#DCFCE7] [&_svg]:text-[#0C8B51] focus-visible:ring-[#0C8B51]/25'
              : 'hover:bg-[#F3F5F8] active:bg-[#E2E8F0] focus-visible:ring-[#003B8E]/25',
            sizeClasses[size],
            disabled && 'cursor-not-allowed',
            className
          )}
          {...rest}
        >
          {leadingIcon && <span className="inline-flex shrink-0 items-center">{leadingIcon}</span>}
          <span>{children}</span>
          {trailingIcon && <span className="inline-flex shrink-0 items-center">{trailingIcon}</span>}
        </button>
      </span>
    );
  }

  const variantClasses: Record<'primary' | 'ghost' | 'destructive', string> = {
    primary:
      'masar-btn-primary bg-[#003B8E] hover:bg-[#002559] active:bg-[#002559] text-white font-semibold [&_svg]:text-white focus-visible:ring-2 focus-visible:ring-[#003B8E]/30',
    ghost:
      'bg-transparent text-[#1B2430] hover:bg-[#F3F5F8] active:bg-[#E2E8F0] font-medium focus-visible:ring-2 focus-visible:ring-[#003B8E]/20',
    destructive:
      'masar-btn-destructive bg-[#B91C1C] hover:bg-[#991B1B] active:bg-[#991B1B] text-white font-semibold [&_svg]:text-white focus-visible:ring-2 focus-visible:ring-[#B91C1C]/30',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center masar-chamfer-sm transition-colors duration-[120ms] focus-visible:outline-none',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
      {...rest}
    >
      {leadingIcon && <span className="inline-flex shrink-0 items-center">{leadingIcon}</span>}
      <span>{children}</span>
      {trailingIcon && <span className="inline-flex shrink-0 items-center">{trailingIcon}</span>}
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

const BADGE_TONE_STYLES: Record<MasarBadgeTone, { dot: string; text: string }> = {
  available: { dot: 'bg-[#0C8B51]', text: 'text-[#0C8B51]' },
  'near-cap': { dot: 'bg-[#B45309]', text: 'text-[#B45309]' },
  'full-cap': { dot: 'bg-[#991B1B]', text: 'text-[#991B1B]' },
  info: { dot: 'bg-[#003B8E]', text: 'text-[#003B8E]' },
  frozen: { dot: 'bg-[#54647B]', text: 'text-[#54647B]' },
  neutral: { dot: 'bg-[#64748B]', text: 'text-[#1B2430]' },
};

/**
 * Editorial Status Dot (6px circle) + crisp text — zero pill-badge soup.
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
        'inline-flex max-w-full items-center gap-1.5 text-label-md font-medium',
        styles.text,
        className
      )}
      {...rest}
    >
      <span aria-hidden="true" className={cn('h-1.5 w-1.5 shrink-0 rounded-full', styles.dot)} />
      <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5">{children}</span>
    </span>
  );
}

export interface MasarInlineTagsProps {
  items: string[];
  emptyText?: string;
  className?: string;
}

/**
 * Lightweight plain inline text tags separated by `·` (replaces table pill-badge soup).
 */
export function MasarInlineTags({
  items,
  emptyText = '—',
  className,
}: MasarInlineTagsProps) {
  if (items.length === 0) {
    return <span className={cn('text-body-sm text-on-surface-muted', className)}>{emptyText}</span>;
  }
  return (
    <span className={cn('text-body-sm text-on-surface-muted', className)}>
      {items.join(' · ')}
    </span>
  );
}

export interface MasarRemovableTagsProps {
  tags: string[];
  onRemove: (tag: string) => void;
  className?: string;
}

export function MasarRemovableTags({
  tags,
  onRemove,
  className,
}: MasarRemovableTagsProps) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm"
        >
          <span className="inline-flex items-center gap-1.5 bg-[#FFFFFF] px-2.5 py-1 text-label-md font-medium text-[#1B2430] masar-chamfer-sm">
            <span>{tag}</span>
            <button
              type="button"
              onClick={() => onRemove(tag)}
              aria-label={`حذف ${tag}`}
              className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] text-[#54647B] hover:bg-[#F3F5F8] hover:text-[#991B1B]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          </span>
        </span>
      ))}
    </div>
  );
}

export interface MasarNoticeProps {
  tone?: 'info' | 'available' | 'near-cap' | 'full-cap';
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

const NOTICE_STYLES: Record<NonNullable<MasarNoticeProps['tone']>, { border: string; bg: string; text: string }> = {
  info: { border: 'bg-[#003B8E]/35', bg: 'bg-[#EEF4FF]', text: 'text-[#003B8E]' },
  available: { border: 'bg-[#0C8B51]/40', bg: 'bg-[#FFFFFF]', text: 'text-[#0C8B51]' },
  'near-cap': { border: 'bg-[#B45309]/40', bg: 'bg-[#FFFFFF]', text: 'text-[#B45309]' },
  'full-cap': { border: 'bg-[#B91C1C]/45', bg: 'bg-[#FEF2F2]', text: 'text-[#991B1B]' },
};

export function MasarNotice({
  tone = 'info',
  icon,
  action,
  children,
  className,
}: MasarNoticeProps) {
  const s = NOTICE_STYLES[tone];
  return (
    <div className={cn('p-px masar-chamfer-sm', s.border, className)}>
      <div className={cn('flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-body-sm masar-chamfer-sm', s.bg, s.text)}>
        <div className="flex items-start gap-2 min-w-0 flex-1">
          {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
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
        'scroll-mt-20 flex flex-col gap-3 border-b border-divider pb-5 lg:flex-row lg:items-start lg:justify-between',
        className
      )}
    >
      <div className="min-w-0 flex-1 space-y-1 text-start">
        {eyebrow && (
          <p className="text-label-md font-medium text-on-surface-muted">
            {eyebrow}
          </p>
        )}
        <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-canvas">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-3xl break-words text-body-md text-on-surface-muted">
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

export interface MasarMetricItem {
  id: string;
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'primary' | 'available' | 'near-cap' | 'full-cap';
}

const STAT_VALUE_TONE: Record<NonNullable<MasarMetricItem['tone']>, string> = {
  default: 'text-[#1B2430]',
  primary: 'text-[#003B8E]',
  available: 'text-[#0C8B51]',
  'near-cap': 'text-[#B45309]',
  'full-cap': 'text-[#991B1B]',
};

/**
 * Compact Horizontal Editorial Metric Strip (`masar-chamfer-lg` pure white bar divided by 1px hairlines).
 */
export function MasarMetricStrip({
  items,
  className,
}: {
  items: MasarMetricItem[];
  className?: string;
}) {
  const colsClass =
    items.length === 3 ? 'sm:grid-cols-3' : items.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4';
  return (
    <MasarCard chamfer="lg" padded={false} className={className}>
      <div className={cn('grid grid-cols-1 divide-y divide-[#E2E8F0] sm:divide-y-0 sm:divide-x sm:divide-x-reverse', colsClass)}>
        {items.map((item) => (
          <div key={item.id} className="flex flex-col justify-center gap-0.5 px-5 py-3.5 text-start">
            <span className="text-label-md text-[#54647B]">{item.label}</span>
            <div className="flex items-baseline gap-2">
              <span
                className={cn(
                  'font-mono text-xl font-semibold leading-tight tabular-nums',
                  STAT_VALUE_TONE[item.tone ?? 'default']
                )}
              >
                {item.value}
              </span>
              {item.hint && (
                <span className="truncate text-label-sm text-[#64748B]">{item.hint}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </MasarCard>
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

/**
 * Clean daylight metric card with tabular-nums and chamfered geometry.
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
        <div className="min-w-0 flex-1 space-y-1 text-start">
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
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-surface-subtle text-primary">
            {icon}
          </div>
        )}
      </div>
    </MasarCard>
  );
}
