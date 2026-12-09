import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, Award, X } from 'lucide-react';
import { useUpdateThesisStatus } from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage } from '@/lib/apiErrors';
import { MasarForm } from './MasarForm';
import { MasarInput } from './MasarInputs';
import { MasarButton, MasarNotice } from './MasarPrimitives';

export interface MasarThesisLifecycleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thesisId: string;
  thesisCode: string;
  mode: 'complete' | 'withdraw';
}

export function MasarThesisLifecycleModal({
  open,
  onOpenChange,
  thesisId,
  thesisCode,
  mode,
}: MasarThesisLifecycleModalProps) {
  const updateStatus = useUpdateThesisStatus();
  const [confirmCode, setConfirmCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isComplete = mode === 'complete';
  const canWithdraw = confirmCode.trim() === thesisCode;

  const handleClose = (next: boolean) => {
    if (!next) {
      setConfirmCode('');
      setErrorMsg(null);
    }
    onOpenChange(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isComplete && !canWithdraw) {
      setErrorMsg(`يرجى كتابة رمز الرسالة (${thesisCode}) للتأكيد.`);
      return;
    }
    updateStatus.mutate(
      { thesisId, status: isComplete ? 'completed' : 'withdrawn' },
      {
        onSuccess: () => handleClose(false),
        onError: (err) => setErrorMsg(extractArabicErrorMessage(err, 'تعذر تحديث حالة الرسالة.')),
      }
    );
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed start-1/2 top-1/2 z-50 w-[min(94vw,500px)] -translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2">
          <div className="bg-[#D4D8DF] p-px shadow-card masar-chamfer-lg">
            <div className="space-y-4 bg-[#FFFFFF] p-6 masar-chamfer-lg">
              <div className="flex items-center justify-between border-b border-divider pb-3">
                <div className="flex items-center gap-2">
                  {isComplete ? (
                    <Award className="h-5 w-5 text-status-available" strokeWidth={1.6} />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-status-full-cap" strokeWidth={1.6} />
                  )}
                  <Dialog.Title className="font-title text-title-md font-semibold text-on-surface">
                    {isComplete ? 'اعتماد الإجازة وإغلاق الرسالة (نموذج 25)' : 'تأكيد سحب قيد الرسالة'}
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

              <MasarForm onSubmit={handleSubmit} className="space-y-3">
                {isComplete ? (
                  <p className="text-body-sm text-on-surface-muted">
                    سيتم إغلاق الرسالة <span className="font-mono font-semibold text-on-surface">{thesisCode}</span> كمكتملة (نموذج 25) وتحرير مقعد الإشراف في النصاب الوطني (7/7) للمشرف العلمي.
                  </p>
                ) : (
                  <>
                    <p className="text-body-sm text-on-surface-muted">
                      إجراء سحب القيد نهائي ويحرر مقعد الإشراف في النصاب الوطني. اكتب رمز الرسالة{' '}
                      <span className="font-mono font-semibold text-status-full-cap">{thesisCode}</span> للتأكيد:
                    </p>
                    <MasarInput
                      label="رمز الرسالة للتأكيد"
                      required
                      dir="ltr"
                      value={confirmCode}
                      onChange={(e) => setConfirmCode(e.target.value)}
                      placeholder={thesisCode}
                    />
                  </>
                )}

                {errorMsg && <MasarNotice tone="full-cap">{errorMsg}</MasarNotice>}

                <div className="flex justify-end gap-2 border-t border-divider pt-3">
                  <MasarButton type="button" variant="ghost" onClick={() => handleClose(false)}>
                    إلغاء
                  </MasarButton>
                  <MasarButton
                    type="submit"
                    variant={isComplete ? 'primary' : 'destructive'}
                    disabled={updateStatus.isPending || (!isComplete && !canWithdraw)}
                  >
                    {updateStatus.isPending
                      ? 'جارٍ التنفيذ...'
                      : isComplete
                        ? 'اعتماد الإجازة (نموذج 25)'
                        : 'تأكيد سحب القيد'}
                  </MasarButton>
                </div>
              </MasarForm>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
