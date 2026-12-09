import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CalendarClock, CheckCircle2, Pencil, Send } from 'lucide-react';
import type { z } from 'zod';
import type { PreferredDateSlot } from '@/domain/schemas';
import { submitExaminerForm19InputSchema } from '@/domain/validation';
import { applyApiErrorsToForm } from '@/lib/apiErrors';
import { formatArabicDate } from '@/lib/utils';
import type { ExaminerInviteDTO } from '@/repositories';
import { MasarForm } from './MasarForm';
import { MasarTextarea } from './MasarInputs';
import { MasarDatePicker, MasarTimeRange } from './MasarPickers';
import { MasarButton, MasarCard, MasarNotice } from './MasarPrimitives';

const DEFAULT_SLOTS: PreferredDateSlot[] = [
  { date: '2026-12-20', startTime: '09:30', endTime: '11:30' },
  { date: '2026-12-22', startTime: '10:00', endTime: '12:00' },
  { date: '2026-12-24', startTime: '11:00', endTime: '13:00' },
];

type ExaminerFormValues = z.infer<typeof submitExaminerForm19InputSchema>;

export interface MasarExaminerForm19CardProps {
  invite: ExaminerInviteDTO;
  isPending: boolean;
  onSubmitDecision: (payload: {
    status: 'confirmed' | 'submitted';
    preferredDate: string | null;
    preferredDates: PreferredDateSlot[];
    notes: string;
    isEdit: boolean;
  }) => Promise<void>;
}

export function MasarExaminerForm19Card({
  invite,
  isPending,
  onSubmitDecision,
}: MasarExaminerForm19CardProps) {
  const alreadyResponded = invite.committee.externalExaminerStatus !== 'pending';
  const [isEditing, setIsEditing] = useState(!alreadyResponded);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const savedSlots =
    invite.preferredDates && invite.preferredDates.length > 0
      ? invite.preferredDates
      : DEFAULT_SLOTS;

  const {
    control,
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ExaminerFormValues>({
    resolver: zodResolver(submitExaminerForm19InputSchema),
    defaultValues: {
      status: 'confirmed',
      preferredDates: savedSlots,
      notes: invite.committee.externalExaminerNotes ?? '',
    },
  });

  const handleOpenEdit = () => {
    setGlobalError(null);
    setSavedNotice(null);
    reset({
      status: 'confirmed',
      preferredDates: savedSlots,
      notes: invite.committee.externalExaminerNotes ?? '',
    });
    setIsEditing(true);
  };

  const onValidSubmit = async (values: ExaminerFormValues) => {
    setGlobalError(null);
    setSavedNotice(null);
    try {
      const chosenSlots = values.preferredDates ?? savedSlots;
      await onSubmitDecision({
        status: values.status,
        preferredDate: chosenSlots[0]?.date ?? null,
        preferredDates: chosenSlots,
        notes: values.notes.trim(),
        isEdit: alreadyResponded,
      });
      setIsEditing(false);
      setSavedNotice(
        alreadyResponded
          ? 'تم تحديث المواعيد المقترحة وملاحظات نموذج 19 بنجاح.'
          : 'تم تسجيل تأكيد المشاركة والمواعيد الثلاثة المقترحة (نموذج 19) بنجاح.'
      );
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  if (!isEditing && alreadyResponded) {
    return (
      <MasarCard chamfer="lg">
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-available" strokeWidth={1.6} />
              <div className="space-y-1">
                <h2 className="font-title text-title-md font-semibold text-on-surface">
                  تم تسجيل تأكيدك ومقترحات المواعيد (نموذج 19) بنجاح
                </h2>
                <p className="text-body-sm text-on-surface-muted">
                  شكراً لتعاونكم مع كلية تقنية المعلومات بجامعة الزاوية. يمكنك تعديل المواعيد المقترحة في أي وقت قبل تثبيت القاعة النهائية.
                </p>
              </div>
            </div>
            <MasarButton
              variant="secondary"
              size="sm"
              onClick={handleOpenEdit}
              leadingIcon={<Pencil className="h-4 w-4" strokeWidth={1.6} />}
            >
              تعديل الرد والمواعيد المقترحة
            </MasarButton>
          </div>

          {savedNotice && <MasarNotice tone="available">{savedNotice}</MasarNotice>}

          {savedSlots.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {savedSlots.map((slot, idx) => (
                <MasarCard key={idx} chamfer="md" innerClassName="bg-surface-subtle space-y-1 p-3">
                  <p className="text-label-sm font-semibold text-primary">الخيار {idx + 1}</p>
                  <p className="flex items-center gap-1.5 text-body-sm font-medium text-on-surface">
                    <CalendarClock className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
                    <span>{formatArabicDate(slot.date)}</span>
                  </p>
                  <p className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                    {slot.startTime} — {slot.endTime}
                  </p>
                </MasarCard>
              ))}
            </div>
          )}

          {invite.committee.externalExaminerNotes && (
            <div className="border-t border-divider pt-3">
              <p className="text-label-sm font-semibold text-on-surface-muted">الملاحظات المسجلة</p>
              <p className="mt-1 text-body-sm text-on-surface">{invite.committee.externalExaminerNotes}</p>
            </div>
          )}
        </div>
      </MasarCard>
    );
  }

  return (
    <MasarCard chamfer="lg">
      <MasarForm onSubmit={handleSubmit(onValidSubmit)} showRequiredLegend errorCount={Object.keys(errors).length} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-3">
          <h2 className="font-title text-title-md font-semibold text-on-surface">
            تأكيد 3 مواعيد مفضلة للمناقشة وتقرير الممتحن الخارجي (نموذج 19)
          </h2>
          {alreadyResponded && (
            <MasarButton type="button" variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
              إلغاء التعديل
            </MasarButton>
          )}
        </div>

        <div className="space-y-3">
          {[0, 1, 2].map((idx) => {
            const slotErr = errors.preferredDates?.[idx];
            return (
              <MasarCard
                key={idx}
                chamfer="md"
                innerClassName="grid grid-cols-1 gap-3 bg-surface-subtle md:grid-cols-2"
              >
                <Controller
                  control={control}
                  name={`preferredDates.${idx}.date`}
                  render={({ field }) => (
                    <MasarDatePicker
                      label={`التاريخ المفضل ${idx + 1}`}
                      required
                      value={field.value ?? null}
                      onChange={(isoDate) => field.onChange(isoDate ?? '')}
                      error={slotErr?.date?.message}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name={`preferredDates.${idx}`}
                  render={({ field }) => (
                    <MasarTimeRange
                      label={`الفترة الزمنية ${idx + 1}`}
                      required
                      startTime={field.value?.startTime ?? '09:30'}
                      endTime={field.value?.endTime ?? '11:30'}
                      onStartTimeChange={(startTime) =>
                        field.onChange({ ...field.value, startTime })
                      }
                      onEndTimeChange={(endTime) => field.onChange({ ...field.value, endTime })}
                      error={slotErr?.endTime?.message ?? slotErr?.startTime?.message}
                    />
                  )}
                />
              </MasarCard>
            );
          })}
        </div>

        <MasarTextarea
          label="ملاحظات وتقييم الممتحن الخارجي"
          placeholder="أضف ملاحظاتك الأولية حول الرسالة أو متطلبات المناقشة المرئية..."
          rows={4}
          error={errors.notes?.message}
          {...register('notes')}
        />

        {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}

        <div className="flex justify-end">
          <MasarButton
            type="submit"
            variant="primary"
            disabled={isPending}
            leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}
          >
            {isPending
              ? 'جارٍ الإرسال...'
              : alreadyResponded
                ? 'حفظ تعديلات نموذج 19'
                : 'تأكيد المشاركة وإرسال الرد'}
          </MasarButton>
        </div>
      </MasarForm>
    </MasarCard>
  );
}
