import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Calendar, CalendarClock, CheckCircle2, Send } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarDatePicker, MasarForm, MasarNotice,
  MasarPageHeader, MasarSelect, MasarTimeRange, type SelectOption,
} from '@/components/masar';
import type { PreferredDateSlot } from '@/domain/schemas';
import { submitForm19AvailabilityInputSchema } from '@/domain/validation';
import { useFacultyList, useForm19List, useSubmitForm19, useThesesList } from '@/hooks/queries/useMasarQueries';
import { applyApiErrorsToForm } from '@/lib/apiErrors';
import { formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

const INITIAL_SLOTS: PreferredDateSlot[] = [
  { date: '2026-12-12', startTime: '09:00', endTime: '11:00' },
  { date: '2026-12-14', startTime: '10:30', endTime: '12:30' },
  { date: '2026-12-16', startTime: '11:00', endTime: '13:00' },
];

interface Form19Values {
  facultyId: string;
  thesisId: string;
  preferredDates: PreferredDateSlot[];
}

export function FacultyDatePickerForm19Page() {
  const activeFacultyId = useUiStore((s) => s.activeFacultyId);
  const { data: theses = [] } = useThesesList();
  const { data: faculty = [] } = useFacultyList();
  const { data: form19List = [] } = useForm19List();
  const submitForm19 = useSubmitForm19();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [submittedOk, setSubmittedOk] = useState(false);

  const thesisMap = useMemo(() => new Map(theses.map((t) => [t.id, t])), [theses]);
  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);
  const activeFaculty = facultyMap.get(activeFacultyId);
  const thesisOptions = useMemo<SelectOption[]>(() => theses.map((t) => ({ value: t.id, label: `${t.code} — ${t.title}` })), [theses]);

  const { control, handleSubmit, setError, formState: { errors } } = useForm<Form19Values>({
    resolver: zodResolver(submitForm19AvailabilityInputSchema),
    defaultValues: { facultyId: activeFacultyId, thesisId: '', preferredDates: INITIAL_SLOTS },
  });

  const onValidSubmit = async (vals: Form19Values) => {
    setGlobalError(null);
    setSubmittedOk(false);
    try {
      await submitForm19.mutateAsync({ ...vals, facultyId: activeFacultyId });
      setSubmittedOk(true);
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="الجدولة والمناقشات · نموذج 19"
        title="اختيار المواعيد المفضلة للمناقشة (نموذج 19)"
        subtitle={`تقديم 3 مواعيد مقترحة للمناقشة عبر تقويم يبدأ بيوم السبت${activeFaculty ? ` — ${activeFaculty.fullName}` : ''}.`}
        actions={<Link to="/scheduling/studio"><MasarButton variant="secondary" leadingIcon={<Calendar className="h-4 w-4" strokeWidth={1.6} />}>استوديو الجدولة</MasarButton></Link>}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard className="lg:col-span-6">
          <MasarForm onSubmit={handleSubmit(onValidSubmit)} showRequiredLegend errorCount={Object.keys(errors).length} className="space-y-4">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <h2 className="font-title text-title-md font-semibold text-on-surface">تقديم تفضيلات نموذج 19</h2>
              <MasarBadge tone="info">3 مواعيد مطلوبة</MasarBadge>
            </div>
            <Controller control={control} name="thesisId" render={({ field }) => (
              <MasarSelect label="الرسالة العلمية" required value={field.value} onChange={field.onChange} options={thesisOptions} placeholder="اختر الرسالة المراد جدولتها..." error={errors.thesisId?.message} />
            )} />
            <div className="space-y-3">
              {[0, 1, 2].map((idx) => {
                const slotErr = errors.preferredDates?.[idx];
                return (
                  <MasarCard key={idx} chamfer="md" innerClassName="bg-surface-subtle space-y-3">
                    <p className="text-label-md font-semibold text-primary">الموعد المفضل {idx + 1}</p>
                    <Controller control={control} name={`preferredDates.${idx}.date`} render={({ field }) => (
                      <MasarDatePicker label="تاريخ المناقشة المقترح" required value={field.value} onChange={(d) => field.onChange(d ?? '')} error={slotErr?.date?.message} />
                    )} />
                    <Controller control={control} name={`preferredDates.${idx}`} render={({ field }) => (
                      <MasarTimeRange label="الفترة الزمنية" required startTime={field.value.startTime} endTime={field.value.endTime} onStartTimeChange={(startTime) => field.onChange({ ...field.value, startTime })} onEndTimeChange={(endTime) => field.onChange({ ...field.value, endTime })} error={slotErr?.endTime?.message ?? slotErr?.startTime?.message} />
                    )} />
                  </MasarCard>
                );
              })}
            </div>
            {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}
            {submittedOk && <MasarNotice tone="available" icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />}>تم إرسال المواعيد المفضلة (نموذج 19) بنجاح وإتاحتها لمحرك الجدولة.</MasarNotice>}
            <MasarButton type="submit" fullWidth disabled={submitForm19.isPending} leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}>
              {submitForm19.isPending ? 'جاري الإرسال...' : 'إرسال تفضيلات المواعيد (نموذج 19)'}
            </MasarButton>
          </MasarForm>
        </MasarCard>

        <div className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-on-surface">التفضيلات المسجلة مسبقاً</h2>
            <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{form19List.length} سجل</span>
          </div>
          {form19List.map((entry) => {
            const thesis = thesisMap.get(entry.thesisId);
            const member = facultyMap.get(entry.facultyId);
            return (
              <MasarCard key={entry.id} chamfer="md">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-title-sm text-on-surface">{thesis?.title ?? entry.thesisId}</p>
                    <MasarBadge tone="available">مُقدَّم</MasarBadge>
                  </div>
                  <p className="text-label-md text-on-surface-muted">{member?.fullName ?? entry.facultyId} · {formatArabicDate(entry.submittedAt)}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {entry.preferredDates.map((pref, i) => (
                      <MasarCard key={i} chamfer="md" padded={false} innerClassName="bg-surface-subtle px-2.5 py-2">
                        <p className="flex items-center gap-1 text-label-sm font-medium text-on-surface tabular-nums">
                          <CalendarClock className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.6} />
                          <span>{formatArabicDate(pref.date)}</span>
                        </p>
                        <p className="mt-0.5 font-mono text-label-sm text-on-surface-muted tabular-nums">{pref.startTime} – {pref.endTime}</p>
                      </MasarCard>
                    ))}
                  </div>
                </div>
              </MasarCard>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default FacultyDatePickerForm19Page;
