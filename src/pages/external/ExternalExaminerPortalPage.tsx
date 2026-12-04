import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { AlertCircle, CalendarCheck, CheckCircle2, MapPin, Send } from 'lucide-react';
import {
  MasarBadge,
  MasarButton,
  MasarCard,
  MasarDatePicker,
  MasarTextarea,
  MasarTimeRange,
  PublicPortalLayout,
} from '@/components/masar';
import { useExaminerInvite, useSubmitExaminerDecision } from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

interface DatePreference { date: string | null; startTime: string; endTime: string; }

const INITIAL_SLOTS: DatePreference[] = [
  { date: '2026-12-20', startTime: '09:30', endTime: '11:30' },
  { date: '2026-12-22', startTime: '10:00', endTime: '12:00' },
  { date: '2026-12-24', startTime: '11:00', endTime: '13:00' },
];

export function ExternalExaminerPortalPage() {
  const { token } = useParams();
  const { data: invite, isLoading } = useExaminerInvite(token);
  const submitMutation = useSubmitExaminerDecision();
  const [slots, setSlots] = useState<DatePreference[]>(INITIAL_SLOTS);
  const [notes, setNotes] = useState('');

  const updateSlot = (index: number, patch: Partial<DatePreference>) =>
    setSlots((prev) => prev.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));

  const handleSubmit = () => {
    if (!token) return;
    const summaryDates = slots.filter((s) => s.date).map((s, idx) => `خيار ${idx + 1}: ${s.date} (${s.startTime}-${s.endTime})`).join(' | ');
    submitMutation.mutate({
      token,
      status: 'confirmed',
      preferredDate: slots[0]?.date ?? null,
      notes: `${notes.trim()}${summaryDates ? ` — [${summaryDates}]` : ''}`,
    });
  };

  if (isLoading) {
    return (
      <PublicPortalLayout portalBadge="بوابة الممتحن الخارجي — نموذج 19/22">
        <MasarCard><p className="text-body-md text-on-surface-muted">جارٍ تحميل دعوة لجنة المناقشة...</p></MasarCard>
      </PublicPortalLayout>
    );
  }

  if (!invite) {
    return (
      <PublicPortalLayout portalBadge="بوابة الممتحن الخارجي — نموذج 19/22">
        <MasarCard>
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2 text-status-full-cap">
              <AlertCircle className="h-5 w-5" strokeWidth={1.6} />
              <h1 className="font-headline text-title-md font-bold">دعوة المناقشة غير صالحة أو منتهية</h1>
            </div>
            <Link to="/" className="text-label-md font-medium text-primary underline">العودة إلى الواجهة الرئيسية</Link>
          </div>
        </MasarCard>
      </PublicPortalLayout>
    );
  }

  const isConfirmed = invite.committee.externalExaminerStatus !== 'pending' || submitMutation.isSuccess;

  return (
    <PublicPortalLayout
      portalBadge="بوابة الممتحن الخارجي — نموذج 19/22"
      portalSubtitle={`${invite.committee.externalExaminerName} · ${invite.committee.externalExaminerUniversity}`}
    >
      <div className="space-y-6">
        <MasarCard chamfer="lg">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{invite.thesisCode}</span>
              <MasarBadge tone={isConfirmed ? 'available' : 'info'}>{isConfirmed ? 'تم تأكيد المشاركة' : 'دعوة بانتظار التأكيد'}</MasarBadge>
            </div>
            <h1 className="font-headline text-headline-md font-bold text-on-surface">{invite.thesisTitle}</h1>
            <dl className="grid grid-cols-1 gap-3 border-t border-divider pt-4 sm:grid-cols-2">
              <div><dt className="text-label-sm text-on-surface-muted">الطالب</dt><dd className="text-body-sm font-semibold text-on-surface">{invite.studentName}</dd></div>
              <div><dt className="text-label-sm text-on-surface-muted">المشرف العلمي</dt><dd className="text-body-sm font-semibold text-on-surface">{invite.supervisorName}</dd></div>
              <div><dt className="text-label-sm text-on-surface-muted">رئيس اللجنة</dt><dd className="text-body-sm text-on-surface">{invite.chairName}</dd></div>
              <div><dt className="text-label-sm text-on-surface-muted">الممتحن الداخلي</dt><dd className="text-body-sm text-on-surface">{invite.internalExaminerName}</dd></div>
            </dl>
          </div>
        </MasarCard>

        {invite.scheduledSlot && (
          <MasarCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CalendarCheck className="h-5 w-5 text-primary" strokeWidth={1.6} />
                <div>
                  <p className="text-title-sm font-semibold text-on-surface">الموعد المجدول: {formatArabicDate(invite.scheduledSlot.date)}</p>
                  <p className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{invite.scheduledSlot.startTime} — {invite.scheduledSlot.endTime}</p>
                </div>
              </div>
              {invite.room && (
                <MasarBadge tone="neutral">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>{invite.room.name} — {invite.room.building}</span>
                </MasarBadge>
              )}
            </div>
          </MasarCard>
        )}

        <MasarCard>
          {isConfirmed ? (
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-available" strokeWidth={1.6} />
              <div className="space-y-1">
                <h2 className="font-headline text-title-md font-bold text-on-surface">تم تسجيل تأكيدك وملاحظاتك بنجاح</h2>
                <p className="text-body-sm text-on-surface-muted">شكراً لتعاونكم مع كلية تقنية المعلومات بجامعة الزاوية.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <h2 className="font-headline text-title-md font-bold text-on-surface">تأكيد 3 مواعيد مفضلة للمناقشة وتقرير الممتحن الخارجي</h2>
              <div className="space-y-3">
                {slots.map((slot, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-3 border border-divider bg-surface-subtle/50 p-3 md:grid-cols-2 masar-chamfer-sm">
                    <MasarDatePicker label={`التاريخ المفضل ${idx + 1}`} value={slot.date} onChange={(isoDate) => updateSlot(idx, { date: isoDate })} />
                    <MasarTimeRange label={`الفترة الزمنية ${idx + 1}`} startTime={slot.startTime} endTime={slot.endTime} onStartTimeChange={(startTime) => updateSlot(idx, { startTime })} onEndTimeChange={(endTime) => updateSlot(idx, { endTime })} />
                  </div>
                ))}
              </div>
              <MasarTextarea label="ملاحظات وتقييم الممتحن الخارجي" placeholder="أضف ملاحظاتك الأولية حول الرسالة أو متطلبات المناقشة المرئية..." value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} />
              <div className="flex justify-end">
                <MasarButton variant="primary" disabled={submitMutation.isPending} onClick={handleSubmit} leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}>
                  {submitMutation.isPending ? 'جارٍ الإرسال...' : 'تأكيد المشاركة وإرسال الرد'}
                </MasarButton>
              </div>
            </div>
          )}
        </MasarCard>
      </div>
    </PublicPortalLayout>
  );
}

export default ExternalExaminerPortalPage;
