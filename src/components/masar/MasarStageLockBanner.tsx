import { Lock } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';

export interface MasarStageLockBannerProps {
  title?: string;
  reason: string;
  actionLabel?: string;
  actionTo?: string;
  className?: string;
}

export function MasarStageLockBanner({
  title = 'هذا الإجراء مقفل في المرحلة الحالية',
  reason,
  actionLabel,
  actionTo,
  className,
}: MasarStageLockBannerProps) {
  return (
    <div
      role="status"
      data-stage-lock-banner="true"
      className={cn(
        'flex flex-col gap-2 rounded-[4px] border border-[#F59E0B]/40 bg-[#FFFBEB] p-3.5 text-[#92400E] sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" strokeWidth={1.8} />
        <div className="space-y-0.5">
          <p className="text-[13px] font-bold text-[#78350F]">{title}</p>
          <p className="text-[12px] leading-relaxed text-[#92400E]">{reason}</p>
        </div>
      </div>
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex shrink-0 items-center justify-center rounded-[3px] border border-[#D97706]/40 bg-white px-3 py-1.5 text-[12px] font-semibold text-[#92400E] transition-colors hover:bg-[#FEF3C7]"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
