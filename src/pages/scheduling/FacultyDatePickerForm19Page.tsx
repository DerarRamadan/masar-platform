import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Calendar, CalendarClock, CheckCircle2, Send } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarDatePicker,
  MasarPageHeader, MasarSelect, MasarTimeRange, type SelectOption,
} from '@/components/masar';
import type { PreferredDateSlot } from '@/domain/schemas';
import { useFacultyList, useForm19List, useSubmitForm19, useThesesList } from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

const INITIAL_SLOTS: PreferredDateSlot[] = [
  { date: '2026-12-12', startTime: '09:00', endTime: '11:00' },
  { date: '2026-12-14', startTime: '10:30', endTime: '12:30' },
  { date: '2026-12-16', startTime: '11:00', endTime: '13:00' },
];

export function FacultyDatePickerForm19Page() {
  const activeFacultyId = useUiStore((s) => s.activeFacultyId);
  const { data: theses = [] } = useThesesList();
  const { data: faculty = [] } = useFacultyList();
  const { data: form19List = [] } = useForm19List();
  const submitForm19 = useSubmitForm19();

  const [thesisId, setThesisId] = useState<string>('');
  const [slots, setSlots] = useState<PreferredDateSlot[]>(INITIAL_SLOTS);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submittedOk, setSubmittedOk] = useState<boolean>(false);

  const thesisMap = useMemo(() => new Map(theses.map((t) => [t.id, t])), [theses]);
  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);
  const activeFaculty = facultyMap.get(activeFacultyId);
  const thesisOptions = useMemo<SelectOption[]>(() => theses.map((t) => ({ value: t.id, label: `${t.code} — ${t.title}` })), [theses]);

  const updateSlot = (index: number, patch: Partial<PreferredDateSlot>) => {
    setSlots((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmittedOk(false);
    if (!thesisId) {
      setErrorMsg('يرجى اختيار الرسالة العلمية أولاً.');
      return;
    }
    if (slots.some((s) => !s.date || !s.startTime || !s.endTime)) {
      setErrorMsg('يرجى تحديد التاريخ والوقت لجميع المواعيد الثلاثة المفضلة.');
      return;
    }
    submitForm19.mutate({ facultyId: activeFacultyId, thesisId, preferredDates: slots }, { onSuccess: () => setSubmittedOk(true) });
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="الجدولة والمناقشات · نموذج 19"
        title="اختيار المواعيد المفضلة للمناقشة (نموذج 19)"
        subtitle={`تقديم 3 مواعيد مقترحة للمناقشة عبر تقويم يبدأ بيوم السبت${activeFaculty ? ` — ${activeFaculty.fullName}` : ''}.`}
        actions={
          <Link to="/scheduling/studio">
            <MasarButton variant="secondary" leadingIcon={<Calendar className="h-4 w-4" strokeWidth={1.6} />}>استوديو الجدولة</MasarButton>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard className="lg:col-span-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <h2 className="font-headline text-title-md text-on-surface">تقديم تفضيلات نموذج 19</h2>
              <MasarBadge tone="info">3 مواعيد مطلوبة</MasarBadge>
            </div>
            <MasarSelect label="الرسالة العلمية" value={thesisId} onChange={setThesisId} options={thesisOptions} placeholder="اختر الرسالة المراد جدولتها..." />
            <div className="space-y-3">
              {slots.map((slot, idx) => (
                <div key={idx} className="space-y-3 border border-border bg-surface-subtle/50 p-3.5 masar-chamfer-sm">
                  <p className="text-label-md font-semibold text-primary">الموعد المفضل {idx + 1}</p>
                  <MasarDatePicker label="تاريخ المناقشة المقترح" value={slot.date} onChange={(date) => updateSlot(idx, { date })} />
                  <MasarTimeRange label="الفترة الزمنية" startTime={slot.startTime} endTime={slot.endTime} onStartTimeChange={(startTime) => updateSlot(idx, { startTime })} onEndTimeChange={(endTime) => updateSlot(idx, { endTime })} />
                </div>
              ))}
            </div>
            {errorMsg && <p role="alert" className="text-label-sm font-medium text-status-full-cap">{errorMsg}</p>}
            {submittedOk && (
              <div className="flex items-center gap-2 bg-active-bg px-3 py-2 text-body-sm text-primary masar-chamfer-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>تم إرسال المواعيد المفضلة (نموذج 19) بنجاح وإتاحتها لمحرك OR-Tools.</span>
              </div>
            )}
            <MasarButton type="submit" fullWidth disabled={submitForm19.isPending} leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}>
              {submitForm19.isPending ? 'جاري الإرسال...' : 'إرسال تفضيلات المواعيد (نموذج 19)'}
            </MasarButton>
          </form>
        </MasarCard>

        <div className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md text-on-surface">التفضيلات المسجلة مسبقاً</h2>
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
                      <div key={i} className="border border-border bg-surface-subtle px-2.5 py-2 masar-chamfer-xs">
                        <p className="flex items-center gap-1 text-label-sm font-medium text-on-surface tabular-nums">
                          <CalendarClock className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.6} />
                          <span>{formatArabicDate(pref.date)}</span>
                        </p>
                        <p className="mt-0.5 font-mono text-label-sm text-on-surface-muted tabular-nums">{pref.startTime} – {pref.endTime}</p>
                      </div>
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
