import { useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CalendarPlus, X } from 'lucide-react';
import type { DefenseCommittee, DefenseRoom, Thesis } from '@/domain/schemas';
import { createDefenseSessionInputSchema, formatZodErrorToArabic } from '@/domain/validation';
import { useCreateDefenseSession } from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage, MasarApiError } from '@/lib/apiErrors';
import { MasarForm } from './MasarForm';
import { MasarSelect } from './MasarInputs';
import { MasarDatePicker, MasarTimeRange } from './MasarPickers';
import { MasarButton, MasarNotice } from './MasarPrimitives';

export interface MasarManualSessionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  committees: DefenseCommittee[];
  theses: Thesis[];
  rooms: DefenseRoom[];
}

export function MasarManualSessionModal({
  open,
  onOpenChange,
  committees,
  theses,
  rooms,
}: MasarManualSessionModalProps) {
  const createSession = useCreateDefenseSession();
  const [committeeId, setCommitteeId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [date, setDate] = useState<string | null>('2026-12-20');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [status, setStatus] = useState<'confirmed' | 'proposed'>('confirmed');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const thesisMap = useMemo(() => new Map(theses.map((t) => [t.id, t])), [theses]);

  const approvedCommittees = useMemo(
    () =>
      committees.filter((c) => {
        if (c.form17Status !== 'approved') return false;
        const t = thesisMap.get(c.thesisId);
        return t ? t.stage === 'blind_review_form23' || t.stage === 'defense_scheduled_form17' : true;
      }),
    [committees, thesisMap]
  );

  const committeeOptions = useMemo(
    () =>
      approvedCommittees.map((c) => {
        const t = thesisMap.get(c.thesisId);
        return {
          value: c.id,
          label: t ? `${t.code} — ${t.title}` : c.thesisId,
          description: `الممتحن الخارجي: ${c.externalExaminerName}`,
        };
      }),
    [approvedCommittees, thesisMap]
  );

  const roomOptions = useMemo(
    () =>
      rooms.map((r) => ({
        value: r.id,
        label: `${r.name}${r.status === 'maintenance' ? ' (تحت الصيانة)' : ''}`,
        description: `${r.building} · السعة ${r.capacity}`,
      })),
    [rooms]
  );

  const selectedCommittee = approvedCommittees.find((c) => c.id === committeeId) ?? approvedCommittees[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const targetCommitteeId = committeeId || selectedCommittee?.id || '';
    const targetThesisId = selectedCommittee?.thesisId ?? '';
    const targetRoomId = roomId || rooms[0]?.id || '';

    const parsed = createDefenseSessionInputSchema.safeParse({
      thesisId: targetThesisId,
      roomId: targetRoomId,
      committeeId: targetCommitteeId,
      date: date ?? '',
      startTime,
      endTime,
      status,
    });

    if (!parsed.success) {
      const formatted = formatZodErrorToArabic(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      setFormError(formatted.message);
      return;
    }

    createSession.mutate(parsed.data, {
      onSuccess: () => {
        setFormError(null);
        setFieldErrors({});
        onOpenChange(false);
      },
      onError: (err) => {
        if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
        setFormError(extractArabicErrorMessage(err, 'تعذر حجز جلسة المناقشة بسبب تعارض في الجدول.'));
      },
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed start-1/2 top-1/2 z-50 w-[min(94vw,560px)] -translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2">
          <div className="bg-[#D4D8DF] p-px shadow-card masar-chamfer-lg">
            <div className="space-y-4 bg-[#FFFFFF] p-6 masar-chamfer-lg">
              <div className="flex items-center justify-between border-b border-divider pb-3">
                <div className="flex items-center gap-2">
                  <CalendarPlus className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <Dialog.Title className="font-title text-title-md font-semibold text-on-surface">
                    حجز جلسة مناقشة يدويًا
                  </Dialog.Title>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="إغلاق نافذة الحجز"
                    className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
                  >
                    <X className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </Dialog.Close>
              </div>

              <MasarForm onSubmit={handleSubmit} showRequiredLegend errorCount={Object.keys(fieldErrors).length} className="space-y-3">
                <MasarSelect
                  label="الرسالة ولجنة المناقشة (نموذج 17)"
                  required
                  value={committeeId || selectedCommittee?.id || ''}
                  onChange={setCommitteeId}
                  options={committeeOptions}
                  placeholder="اختر اللجنة المعتمدة..."
                  error={fieldErrors.committeeId}
                />

                <MasarSelect
                  label="قاعة المناقشة"
                  required
                  value={roomId || rooms[0]?.id || ''}
                  onChange={setRoomId}
                  options={roomOptions}
                  placeholder="اختر القاعة..."
                  error={fieldErrors.roomId}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <MasarDatePicker
                    label="تاريخ المناقشة"
                    required
                    value={date}
                    onChange={setDate}
                  />
                  <MasarSelect
                    label="حالة الموعد"
                    value={status}
                    onChange={(v) => setStatus(v as 'confirmed' | 'proposed')}
                    options={[
                      { value: 'confirmed', label: 'موعد مؤكد' },
                      { value: 'proposed', label: 'موعد مقترح' },
                    ]}
                  />
                </div>

                <MasarTimeRange
                  label="الفترة الزمنية"
                  required
                  startTime={startTime}
                  endTime={endTime}
                  onStartTimeChange={setStartTime}
                  onEndTimeChange={setEndTime}
                />

                {formError && <MasarNotice tone="full-cap">{formError}</MasarNotice>}

                <div className="flex flex-wrap justify-end gap-2 border-t border-divider pt-3">
                  <MasarButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                    إلغاء
                  </MasarButton>
                  <MasarButton
                    type="submit"
                    variant="primary"
                    disabled={createSession.isPending}
                    leadingIcon={<CalendarPlus className="h-4 w-4" strokeWidth={1.6} />}
                  >
                    {createSession.isPending ? 'جاري التحقق والحجز...' : 'تأكيد حجز الجلسة'}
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
