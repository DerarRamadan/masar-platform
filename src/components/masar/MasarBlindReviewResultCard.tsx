import { CheckCircle2, FileText, ShieldCheck } from 'lucide-react';
import {
  BLIND_REVIEW_RECOMMENDATION_LABELS,
  type ThesisBlindReviewSummary,
} from '@/domain/schemas';
import { formatArabicDate } from '@/lib/utils';
import { MasarBadge, MasarCard } from './MasarPrimitives';

export interface MasarBlindReviewResultCardProps {
  review: ThesisBlindReviewSummary;
  className?: string;
}

/**
 * Chamfered green status card rendered on ThesisWorkspacePage once Form 23 is submitted.
 * Strictly shows anonymous alias & blind code — never real reviewer identity.
 */
export function MasarBlindReviewResultCard({
  review,
  className,
}: MasarBlindReviewResultCardProps) {
  const recommendationLabel = review.recommendation
    ? BLIND_REVIEW_RECOMMENDATION_LABELS[review.recommendation]
    : 'غير محدد';

  const recommendationTone =
    review.recommendation === 'reject'
      ? 'full-cap'
      : review.recommendation === 'major_revisions'
        ? 'near-cap'
        : 'available';

  return (
    <MasarCard
      chamfer="lg"
      borderClassName="bg-status-available"
      className={className}
      innerClassName="space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-status-available" strokeWidth={1.7} />
          <div>
            <h2 className="font-title text-title-md font-semibold text-on-surface">
              تم استلام تقرير التحكيم السري
            </h2>
            <p className="text-label-sm text-on-surface-muted">
              {review.anonymousAlias} · الرمز المجهول:{' '}
              <span className="font-mono tabular-nums">{review.blindCode}</span>
              {review.submittedAt ? ` · أودع في ${formatArabicDate(review.submittedAt)}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MasarBadge tone="info">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>نموذج 23 سري</span>
          </MasarBadge>
          <MasarBadge tone={recommendationTone}>{recommendationLabel}</MasarBadge>
        </div>
      </div>

      {review.comments && (
        <div className="rounded-[3px] border border-border bg-surface-subtle p-3">
          <p className="mb-1 text-label-sm font-semibold text-on-surface-muted">
            التوصيات والملاحظات العلمية السرية:
          </p>
          <p className="whitespace-pre-line text-body-sm leading-relaxed text-on-surface">
            {review.comments}
          </p>
        </div>
      )}

      {review.reportAttachment && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-border bg-[#FFFFFF] px-3 py-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
            <span className="text-body-sm font-medium text-on-surface">
              {review.reportAttachment.fileName}
            </span>
          </div>
          <span className="font-mono text-label-sm text-on-surface-muted tabular-nums">
            {Math.max(1, Math.round(review.reportAttachment.fileSizeBytes / 1024))} KB
          </span>
        </div>
      )}
    </MasarCard>
  );
}
