import { Link } from 'react-router';
import { ArrowLeft, CalendarClock, CheckSquare, FilePlus2, MessageCircle, UserCheck } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarPageHeader, MasarThesisStepper, type StepperStage } from '@/components/masar';
import { buildFourStageThesisSteps, computeThesisDelayDays } from '@/domain/rules';
import { THESIS_STAGE_LABELS } from '@/domain/schemas';
import { useFacultyList, useRooms, useScheduleSlots, useStudentsList, useThesesList } from '@/hooks/queries/useMasarQueries';
import { buildWhatsAppUrl, formatArabicDate, getArabicMonogram } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

const STAGE_ORDER: ReadonlyArray<{ key: ThesisStage; formCode: string }> = [
  { key: 'proposal_form3', formCode: 'نموذج 3' },
  { key: 'supervisor_assignment_form13', formCode: 'نموذج 13' },
  { key: 'progress_form10', formCode: 'نموذج 10' },
  { key: 'blind_review_form23', formCode: 'نموذج 23' },
  { key: 'defense_scheduled_form17', formCode: 'نموذج 17' },
  { key: 'completed_form25', formCode: 'نموذج 25' },
];

export function StudentDashboardPage() {
  const activeStudentId = useUiStore((s) => s.activeStudentId);
  const { data: students = [] } = useStudentsList();
  const { data: theses = [] } = useThesesList();
  const { data: facultyList = [] } = useFacultyList();
  const { data: scheduleSlots = [] } = useScheduleSlots();
  const { data: rooms = [] } = useRooms();

  const student = students.find((s) => s.id === activeStudentId) ?? students[0];
  const thesis = (student ? theses.find((t) => t.studentId === student.id) : undefined) ?? theses[0];
  const supervisor = thesis?.supervisorId ? facultyList.find((f) => f.id === thesis.supervisorId) : undefined;
  const defenseSlot = thesis ? scheduleSlots.find((slot) => slot.thesisId === thesis.id) : undefined;
  const defenseRoom = defenseSlot ? rooms.find((room) => room.id === defenseSlot.roomId) : undefined;

  const currentIdx = thesis ? STAGE_ORDER.findIndex((s) => s.key === thesis.stage) : 0;
  const stepperStages: StepperStage[] = STAGE_ORDER.map((item, idx) => ({
    key: item.key,
    label: THESIS_STAGE_LABELS[item.key],
    formCode: item.formCode,
    status: idx < currentIdx ? 'completed' : idx === currentIdx ? (thesis?.form6Freeze.isFrozen ? 'frozen' : 'current') : 'upcoming',
  }));

  const delayMetrics = thesis ? computeThesisDelayDays(thesis) : null;
  const doneChecklist = thesis ? thesis.revisionChecklist.filter((c) => c.done).length : 0;
  const totalChecklist = thesis ? thesis.revisionChecklist.length : 0;

  const openSupervisorWhatsApp = () => {
    if (!supervisor) return;
    const message = `السلام عليكم ${supervisor.fullName}، معك الطالب ${student?.fullName ?? ''} بخصوص متابعة الرسالة (${thesis?.code ?? ''}).`;
    window.open(buildWhatsAppUrl(supervisor.phone, message), '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="space-y-6">
      <MasarPageHeader
        eyebrow={student ? `رقم القيد: ${student.registrationNumber} · ${student.track}` : 'بوابة طالب الدراسات العليا'}
        title={student ? `مرحباً، ${student.fullName}` : 'لوحة طالب الدراسات العليا'}
        subtitle={thesis ? `${thesis.code} — ${thesis.title}` : 'متابعة مراحل رسالة الماجستير'}
        actions={
          <Link to="/supervision/proposals">
            <MasarButton variant="secondary" leadingIcon={<FilePlus2 className="h-4 w-4" strokeWidth={1.6} />}>
              خطة البحث والمشرف (نموذج 13)
            </MasarButton>
          </Link>
        }
      />

      <MasarThesisStepper stages={stepperStages} isFrozen={thesis?.form6Freeze.isFrozen ?? false} freezeNote={thesis?.form6Freeze.reason ?? undefined} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard chamfer="md" className="lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" strokeWidth={1.6} />
                <h2 className="text-title-md text-on-surface">المشرف الأكاديمي</h2>
              </div>
              <MasarBadge tone={supervisor ? 'available' : 'near-cap'}>{supervisor ? 'مُكلَّف بنموذج 13' : 'قيد التكليف'}</MasarBadge>
            </div>
            {supervisor ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary/10 font-headline text-lg font-bold text-primary masar-chamfer-sm">
                    {getArabicMonogram(supervisor.fullName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-title-sm text-on-surface">{supervisor.fullName}</p>
                    <p className="truncate text-body-sm text-on-surface-muted">{supervisor.rank} · {supervisor.department}</p>
                    <p className="font-mono text-label-sm text-on-surface-muted">{supervisor.email}</p>
                  </div>
                </div>
                <MasarButton variant="whatsapp" fullWidth leadingIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.6} />} onClick={openSupervisorWhatsApp}>
                  تواصل مباشر عبر واتساب
                </MasarButton>
              </div>
            ) : (
              <p className="text-body-sm text-on-surface-muted">لم يُسند مشرف أكاديمي بعد؛ سيتم إشعارك فور اعتماد نموذج 13.</p>
            )}
          </div>
        </MasarCard>

        <MasarCard chamfer="md" className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between border-b border-divider pb-3">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <h2 className="text-title-md text-on-surface">المعالم القادمة وقائمة المراجعة</h2>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{doneChecklist}/{totalChecklist} مكتمل</span>
          </div>
          <ul className="divide-y divide-divider">
            <li className="py-3 first:pt-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-body-sm font-medium text-on-surface">المدة النشطة للرسالة</span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">{delayMetrics ? `${delayMetrics.elapsedActiveDays} يوم نشط` : '—'}</span>
              </div>
              <p className="mt-0.5 text-label-sm text-on-surface-muted">
                {delayMetrics?.isPausedByForm6 ? 'عداد التأخير متوقف بموجب إيقاف القيد (نموذج 6).' : delayMetrics && delayMetrics.delayDays > 0 ? `تجاوز المدة المقررة بـ ${delayMetrics.delayDays} يوماً.` : 'ضمن الإطار الزمني المعتمد للدراسة.'}
              </p>
            </li>
            <li className="py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-body-sm font-medium text-on-surface"><CalendarClock className="h-4 w-4 text-primary" strokeWidth={1.6} />موعد المناقشة المجدول</span>
                <span className="font-mono text-label-sm text-on-surface-muted tabular-nums">{defenseSlot ? `${formatArabicDate(defenseSlot.date)} · ${defenseSlot.startTime}` : 'غير محدد بعد'}</span>
              </div>
              {defenseRoom && <p className="mt-0.5 text-label-sm text-on-surface-muted">القاعة: {defenseRoom.name} — {defenseRoom.building}</p>}
            </li>
            <li className="flex flex-wrap gap-4 pt-3">
              <Link to="/supervision/theses" className="inline-flex items-center gap-1.5 text-label-md font-medium text-primary hover:underline">
                <span>متابعة قائمة التعديلات والمراجعة</span><ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              </Link>
              <Link to="/scheduling/studio" className="inline-flex items-center gap-1.5 text-label-md font-medium text-primary hover:underline">
                <span>جدول المناقشات</span><ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              </Link>
            </li>
          </ul>
        </MasarCard>
      </div>
    </section>
  );
}

export default StudentDashboardPage;
