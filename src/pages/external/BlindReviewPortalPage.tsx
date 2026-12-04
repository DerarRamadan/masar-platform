import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { AlertCircle, CheckCircle2, Send, ShieldCheck } from 'lucide-react';
import {
  MasarBadge,
  MasarBlindCountdown,
  MasarButton,
  MasarCard,
  MasarDropzone,
  MasarSelect,
  MasarTextarea,
  PublicPortalLayout,
  type SelectOption,
} from '@/components/masar';
import { computeBlindReviewCountdown } from '@/domain/rules';
import { BLIND_REVIEW_RECOMMENDATION_LABELS, type BlindReviewRecommendation } from '@/domain/schemas';
import { useBlindReviewByToken, useSubmitBlindReview } from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

const RECOMMENDATION_OPTIONS: SelectOption[] = (
  Object.keys(BLIND_REVIEW_RECOMMENDATION_LABELS) as BlindReviewRecommendation[]
).map((value) => ({ value, label: BLIND_REVIEW_RECOMMENDATION_LABELS[value] }));

export function BlindReviewPortalPage() {
  const { token } = useParams();
  const { data: review, isLoading } = useBlindReviewByToken(token);
  const submitMutation = useSubmitBlindReview();
  const [recommendation, setRecommendation] = useState<BlindReviewRecommendation>('accept_minor_revisions');
  const [comments, setComments] = useState('');
  const [reportFile, setReportFile] = useState<File | null>(null);

  if (isLoading) {
    return (
      <PublicPortalLayout portalBadge="بوابة التحكيم السري — نموذج 23">
        <MasarCard><p className="text-body-md text-on-surface-muted">جارٍ التحقق من رابط التحكيم المشفر...</p></MasarCard>
      </PublicPortalLayout>
    );
  }

  if (!review) {
    return (
      <PublicPortalLayout portalBadge="بوابة التحكيم السري — نموذج 23">
        <MasarCard>
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2 text-status-full-cap">
              <AlertCircle className="h-5 w-5" strokeWidth={1.6} />
              <h1 className="font-headline text-title-md font-bold">رابط التحكيم غير صالح أو منتهي الصلاحية</h1>
            </div>
            <Link to="/" className="text-label-md font-medium text-primary underline">العودة إلى الواجهة الرئيسية</Link>
          </div>
        </MasarCard>
      </PublicPortalLayout>
    );
  }

  const countdown = computeBlindReviewCountdown({ dueAt: review.dueAt, status: review.status });
  const isSubmitted = review.status === 'submitted' || submitMutation.isSuccess;

  return (
    <PublicPortalLayout
      portalBadge="بوابة التحكيم السري — نموذج 23"
      portalSubtitle={`رمز المحكّم المجهول: ${review.reviewerAlias} · هوية الطالب والمشرف محجوبة كلياً`}
    >
      <div className="space-y-6">
        <MasarBlindCountdown
          remainingDays={countdown.daysRemaining}
          totalDays={30}
          dueDateLabel={formatArabicDate(review.dueAt)}
          anonymityCode={review.anonymousCode}
        />

        <MasarCard chamfer="lg">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                {review.thesisCode} · {review.anonymousCode}
              </span>
              <MasarBadge tone="info">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>نسخة مجهولة الهوية بالكامل</span>
              </MasarBadge>
            </div>
            <h1 className="font-headline text-headline-md font-bold text-on-surface">{review.title}</h1>
            <p className="text-body-md leading-relaxed text-on-surface-muted">{review.abstract}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {review.keywords.map((keyword) => (
                <MasarBadge key={keyword} tone="neutral">{keyword}</MasarBadge>
              ))}
            </div>
          </div>
        </MasarCard>

        <MasarCard>
          {isSubmitted ? (
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-available" strokeWidth={1.6} />
              <div className="space-y-1">
                <h2 className="font-headline text-title-md font-bold text-on-surface">تم استلام تقرير التحكيم السري بنجاح</h2>
                <p className="text-body-sm text-on-surface-muted">
                  التوصية المسجلة: {BLIND_REVIEW_RECOMMENDATION_LABELS[review.recommendation ?? recommendation]}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <h2 className="font-headline text-title-md font-bold text-on-surface">تقديم تقرير التحكيم السري</h2>
              <MasarSelect
                label="التوصية العلمية"
                value={recommendation}
                onChange={(val) => setRecommendation(val as BlindReviewRecommendation)}
                options={RECOMMENDATION_OPTIONS}
              />
              <MasarTextarea
                label="الملاحظات والتعديلات العلمية السرية"
                placeholder="اكتب تقييمك العلمي التفصيلي دون الإشارة إلى هويتك..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                rows={4}
              />
              <MasarDropzone
                label="إرفاق تقرير التحكيم السري (PDF اختياري)"
                accept=".pdf"
                helperText="اسحب ملف التقرير السري بصيغة PDF هنا أو انقر للاختيار"
                selectedFileName={reportFile?.name ?? null}
                selectedFileSize={reportFile ? `${Math.max(1, Math.round(reportFile.size / 1024))} KB` : undefined}
                onFileSelect={setReportFile}
                onClear={() => setReportFile(null)}
              />
              <div className="flex justify-end pt-1">
                <MasarButton
                  variant="primary"
                  disabled={!token || !comments.trim() || submitMutation.isPending}
                  onClick={() => token && submitMutation.mutate({ token, recommendation, comments: comments.trim() })}
                  leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}
                >
                  {submitMutation.isPending ? 'جارٍ الإرسال...' : 'اعتماد وإرسال التحكيم السري'}
                </MasarButton>
              </div>
            </div>
          )}
        </MasarCard>
      </div>
    </PublicPortalLayout>
  );
}

export default BlindReviewPortalPage;
