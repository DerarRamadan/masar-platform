import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { AlertCircle, CheckCircle2, Send, ShieldCheck } from 'lucide-react';
import {
  MasarBadge, MasarBlindCountdown, MasarButton, MasarCard, MasarDropzone, MasarForm,
  MasarInlineTags, MasarNotice, MasarSelect, MasarTextarea, PublicPortalLayout, type SelectOption,
} from '@/components/masar';
import { computeBlindReviewCountdown } from '@/domain/rules';
import { BLIND_REVIEW_RECOMMENDATION_LABELS, type BlindReviewRecommendation } from '@/domain/schemas';
import { submitBlindReviewInputSchema } from '@/domain/validation';
import { useBlindReviewByToken, useSubmitBlindReview } from '@/hooks/queries/useMasarQueries';
import { applyApiErrorsToForm, extractArabicErrorMessage } from '@/lib/apiErrors';
import { formatArabicDate } from '@/lib/utils';

const RECOMMENDATION_OPTIONS: SelectOption[] = (
  Object.keys(BLIND_REVIEW_RECOMMENDATION_LABELS) as BlindReviewRecommendation[]
).map((value) => ({ value, label: BLIND_REVIEW_RECOMMENDATION_LABELS[value] }));

interface BlindReviewFormValues {
  recommendation: BlindReviewRecommendation;
  comments: string;
}

export function BlindReviewPortalPage() {
  const { token } = useParams();
  const { data: review, isLoading, error: loadError } = useBlindReviewByToken(token);
  const submitMutation = useSubmitBlindReview();
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const { control, register, handleSubmit, setError, watch, formState: { errors } } = useForm<BlindReviewFormValues>({
    resolver: zodResolver(submitBlindReviewInputSchema),
    defaultValues: { recommendation: 'accept_minor_revisions', comments: '' },
  });

  const onValidSubmit = async (values: BlindReviewFormValues) => {
    if (!token) return;
    setGlobalError(null);
    try {
      await submitMutation.mutateAsync({
        token,
        ...values,
        reportAttachment: reportFile
          ? { fileName: reportFile.name, fileSizeBytes: Math.max(1024, reportFile.size), mimeType: reportFile.type || 'application/pdf' }
          : null,
      });
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  if (isLoading) {
    return (
      <PublicPortalLayout portalBadge="بوابة التحكيم السري — نموذج 23">
        <MasarCard><p className="text-body-md text-on-surface-muted">جارٍ التحقق من رابط التحكيم المشفر...</p></MasarCard>
      </PublicPortalLayout>
    );
  }

  if (loadError || !review) {
    return (
      <PublicPortalLayout portalBadge="بوابة التحكيم السري — نموذج 23">
        <MasarCard>
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2 text-status-full-cap">
              <AlertCircle className="h-5 w-5" strokeWidth={1.6} />
              <h1 className="font-headline text-headline-md text-on-surface">
                {loadError ? extractArabicErrorMessage(loadError) : 'رابط التحكيم غير صالح أو منتهي الصلاحية'}
              </h1>
            </div>
            <Link to="/login" className="text-label-md font-medium text-primary underline">العودة لتسجيل الدخول</Link>
          </div>
        </MasarCard>
      </PublicPortalLayout>
    );
  }

  const countdown = computeBlindReviewCountdown({ dueAt: review.dueAt, status: review.status });
  const isSubmitted = review.status === 'submitted' || submitMutation.isSuccess;
  const currentRecommendation = watch('recommendation');
  const attachedName = review.reportAttachment?.fileName ?? reportFile?.name ?? null;

  return (
    <PublicPortalLayout
      portalBadge="بوابة التحكيم السري — نموذج 23"
      portalSubtitle={`رمز المحكّم المجهول: ${review.reviewerAlias} · هوية الطالب والمشرف محجوبة كلياً`}
    >
      <div className="space-y-6">
        {!isSubmitted && (
          <MasarBlindCountdown remainingDays={countdown.daysRemaining} totalDays={30} dueDateLabel={formatArabicDate(review.dueAt)} anonymityCode={review.anonymousCode} />
        )}
        <MasarCard chamfer="lg">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{review.anonymousCode}</span>
              <MasarBadge tone="info"><ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} /><span>نسخة مجهولة الهوية بالكامل</span></MasarBadge>
            </div>
            <h1 className="font-headline text-headline-md text-on-surface">{review.title}</h1>
            <p className="text-body-md leading-relaxed text-on-surface-muted">{review.abstract}</p>
            <div className="border-t border-divider pt-2"><MasarInlineTags items={review.keywords} /></div>
          </div>
        </MasarCard>
        <MasarCard>
          {isSubmitted ? (
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-available" strokeWidth={1.6} />
              <div className="space-y-1">
                <h2 className="font-title text-title-md font-semibold text-on-surface">تم استلام تقرير التحكيم السري بنجاح</h2>
                <p className="text-body-sm text-on-surface-muted">التوصية المسجلة: {BLIND_REVIEW_RECOMMENDATION_LABELS[review.recommendation ?? currentRecommendation]}</p>
                {attachedName && (
                  <p className="text-label-sm text-on-surface-muted">المرفق المسجل: {attachedName}</p>
                )}
              </div>
            </div>
          ) : (
            <MasarForm onSubmit={handleSubmit(onValidSubmit)} showRequiredLegend errorCount={Object.keys(errors).length} className="space-y-4">
              <h2 className="font-title text-title-md font-semibold text-on-surface">تقديم تقرير التحكيم السري</h2>
              <Controller
                control={control}
                name="recommendation"
                render={({ field }) => (
                  <MasarSelect label="التوصية العلمية" required value={field.value} onChange={field.onChange} options={RECOMMENDATION_OPTIONS} error={errors.recommendation?.message} />
                )}
              />
              <MasarTextarea label="الملاحظات والتعديلات العلمية السرية" required placeholder="اكتب تقييمك العلمي التفصيلي دون الإشارة إلى هويتك..." rows={4} error={errors.comments?.message} {...register('comments')} />
              <MasarDropzone label="إرفاق تقرير التحكيم السري (PDF اختياري)" accept=".pdf" helperText="اسحب ملف التقرير السري بصيغة PDF هنا أو انقر للاختيار" selectedFileName={reportFile?.name ?? null} selectedFileSize={reportFile ? `${Math.max(1, Math.round(reportFile.size / 1024))} KB` : undefined} onFileSelect={setReportFile} onClear={() => setReportFile(null)} />
              {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}
              <div className="flex justify-end pt-1">
                <MasarButton type="submit" variant="primary" disabled={submitMutation.isPending} leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}>
                  {submitMutation.isPending ? 'جارٍ الإرسال...' : 'اعتماد وإرسال التحكيم السري'}
                </MasarButton>
              </div>
            </MasarForm>
          )}
        </MasarCard>
      </div>
    </PublicPortalLayout>
  );
}

export default BlindReviewPortalPage;
