import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Copy, MessageCircle, ShieldCheck, X } from 'lucide-react';
import type { Form23BlindReview } from '@/domain/schemas';
import { useIssueBlindReview } from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage } from '@/lib/apiErrors';
import { formatArabicDate } from '@/lib/utils';
import { MasarForm } from './MasarForm';
import { MasarInput } from './MasarInputs';
import { MasarBadge, MasarButton, MasarNotice } from './MasarPrimitives';

export interface MasarIssueBlindReviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thesisId: string;
  thesisTitle: string;
}

export function MasarIssueBlindReviewModal({
  open,
  onOpenChange,
  thesisId,
  thesisTitle,
}: MasarIssueBlindReviewModalProps) {
  const issueMutation = useIssueBlindReview();
  const [reviewerAlias, setReviewerAlias] = useState('المحكم السري الخارجي');
  const [issued, setIssued] = useState<Form23BlindReview | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = (next: boolean) => {
    if (!next) {
      setIssued(null);
      setCopied(false);
      setErrorMsg(null);
    }
    onOpenChange(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    issueMutation.mutate(
      { thesisId, reviewerAlias: reviewerAlias.trim() || 'محكم علمي سري' },
      {
        onSuccess: (data) => setIssued(data),
        onError: (err) => setErrorMsg(extractArabicErrorMessage(err, 'تعذر إصدار رابط التحكيم السري.')),
      }
    );
  };

  const portalPath = issued ? `/external/blind-review/${issued.token}` : '';
  const fullUrl =
    typeof window !== 'undefined' && issued ? `${window.location.origin}${portalPath}` : portalPath;

  const handleCopy = async () => {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // Strictly Zero-PII WhatsApp share (only anonymousCode, title, and link)
  const whatsappShareUrl = issued
    ? `https://wa.me/?text=${encodeURIComponent(
        `دعوة تحكيم علمي سري (نموذج 23) — جامعة الزاوية\nالرمز المجهول: ${issued.anonymousCode}\nعنوان الرسالة: ${thesisTitle}\nرابط البوابة السرية: ${fullUrl}`
      )}`
    : '';

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed start-1/2 top-1/2 z-50 w-[min(94vw,560px)] -translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2">
          <div className="bg-[#D4D8DF] p-px shadow-card masar-chamfer-lg">
            <div className="space-y-4 bg-[#FFFFFF] p-6 masar-chamfer-lg">
              <div className="flex items-center justify-between border-b border-divider pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <Dialog.Title className="font-title text-title-md font-semibold text-on-surface">
                    إحالة للتحكيم السري (نموذج 23)
                  </Dialog.Title>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="إغلاق النافذة"
                    className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
                  >
                    <X className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </Dialog.Close>
              </div>

              {issued ? (
                <div className="space-y-3">
                  <MasarNotice tone="available">
                    تم إصدار رابط التحكيم السري بنجاح والانتقال إلى المرحلة الثالثة (نموذج 23).
                  </MasarNotice>
                  <div className="space-y-2 rounded-[3px] border border-border bg-surface-subtle p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-label-sm text-on-surface-muted">الرمز المجهول:</span>
                      <MasarBadge tone="info">
                        <span className="font-mono tabular-nums">{issued.anonymousCode}</span>
                      </MasarBadge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-label-sm text-on-surface-muted">المهلة القانونية (30 يوماً):</span>
                      <span className="text-body-sm font-medium text-on-surface">
                        {formatArabicDate(issued.dueAt)}
                      </span>
                    </div>
                    <div className="pt-1">
                      <p className="mb-1 text-label-sm text-on-surface-muted">رابط بوابة المحكم السري:</p>
                      <p
                        dir="ltr"
                        className="break-all rounded-[3px] border border-divider bg-[#FFFFFF] px-2.5 py-2 font-mono text-mono-sm text-primary"
                      >
                        {portalPath}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex flex-wrap gap-2">
                      <MasarButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleCopy()}
                        leadingIcon={copied ? <Check className="h-4 w-4" strokeWidth={1.6} /> : <Copy className="h-4 w-4" strokeWidth={1.6} />}
                      >
                        {copied ? 'تم النسخ' : 'نسخ الرابط'}
                      </MasarButton>
                      <a href={whatsappShareUrl} target="_blank" rel="noreferrer">
                        <MasarButton
                          type="button"
                          variant="whatsapp"
                          size="sm"
                          leadingIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.6} />}
                        >
                          مشاركة عبر واتساب
                        </MasarButton>
                      </a>
                    </div>
                    <MasarButton type="button" variant="primary" size="sm" onClick={() => handleClose(false)}>
                      إغلاق
                    </MasarButton>
                  </div>
                </div>
              ) : (
                <MasarForm onSubmit={handleSubmit} showRequiredLegend className="space-y-3">
                  <p className="text-body-sm text-on-surface-muted">
                    سيتم توليد رمز مجهول الهوية ورابط مشفر صالح لمدة 30 يوماً بدون كشف اسم الطالب أو المشرف.
                  </p>
                  <MasarInput
                    label="الاسم المستعار للمحكم السري"
                    required
                    value={reviewerAlias}
                    onChange={(e) => setReviewerAlias(e.target.value)}
                    placeholder="مثال: المحكم السري (أ)"
                  />
                  {errorMsg && <MasarNotice tone="full-cap">{errorMsg}</MasarNotice>}
                  <div className="flex justify-end gap-2 border-t border-divider pt-3">
                    <MasarButton type="button" variant="ghost" onClick={() => handleClose(false)}>
                      إلغاء
                    </MasarButton>
                    <MasarButton type="submit" variant="primary" disabled={issueMutation.isPending}>
                      {issueMutation.isPending ? 'جارٍ الإصدار...' : 'إصدار رابط نموذج 23'}
                    </MasarButton>
                  </div>
                </MasarForm>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
