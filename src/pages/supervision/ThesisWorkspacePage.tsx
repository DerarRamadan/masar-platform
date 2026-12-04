import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, MessageCircle, PauseCircle, PlayCircle } from 'lucide-react';
import {
  MasarBadge, MasarBlindCountdown, MasarButton, MasarCard, MasarChecklist,
  MasarForm10Evaluator, MasarPageHeader, MasarStatCard, MasarThesisStepper,
  type Form10Decision as UiForm10Decision, type StepperStage,
} from '@/components/masar';
import { buildFourStageThesisSteps, computeBlindReviewCountdown, computeThesisDelayDays } from '@/domain/rules';
import { THESIS_STAGE_LABELS, type Form10Decision as DomainForm10Decision, type ThesisStage } from '@/domain/schemas';
import {
  useBlindReviewsList, useFacultyList, useStudentsList, useSubmitForm10,
  useThesisDetail, useToggleChecklistItem, useToggleForm6Freeze,
} from '@/hooks/queries/useMasarQueries';
import { buildWhatsAppUrl, formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

const STAGE_ORDER: { key: ThesisStage; formCode: string }[] = [
  { key: 'proposal_form3', formCode: 'نموذج 3' }, { key: 'supervisor_assignment_form13', formCode: 'نموذج 13' },
  { key: 'progress_form10', formCode: 'نموذج 10' }, { key: 'blind_review_form23', formCode: 'نموذج 23' },
  { key: 'defense_scheduled_form17', formCode: 'نموذج 17' }, { key: 'completed_form25', formCode: 'نموذج 25' },
];
const UI_TO_DOMAIN_F10: Record<UiForm10Decision, DomainForm10Decision> = {
  excellent: 'excellent_progress', very_good: 'good_progress', good: 'minor_revisions',
  acceptable: 'needs_attention', delayed_warning: 'warning_issued', stalled_freeze: 'recommend_freeze',
};
const DOMAIN_TO_UI_F10: Record<DomainForm10Decision, UiForm10Decision> = {
  excellent_progress: 'excellent', good_progress: 'very_good', minor_revisions: 'good',
  needs_attention: 'acceptable', warning_issued: 'delayed_warning', recommend_freeze: 'stalled_freeze',
};

export function ThesisWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const activeFacultyId = useUiStore((s) => s.activeFacultyId);
  const { data: thesis, isLoading } = useThesisDetail(id);
  const { data: students = [] } = useStudentsList();
  const { data: faculty = [] } = useFacultyList();
  const { data: blindReviews = [] } = useBlindReviewsList();
  const toggleFreeze = useToggleForm6Freeze();
  const submitForm10 = useSubmitForm10();
  const toggleChecklist = useToggleChecklistItem();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const student = useMemo(() => students.find((s) => s.id === thesis?.studentId) ?? null, [students, thesis]);
  const supervisor = useMemo(() => faculty.find((f) => f.id === thesis?.supervisorId) ?? null, [faculty, thesis]);
  const blindReview = useMemo(
    () => blindReviews.find((r) => r.id === thesis?.blindReviewId || r.thesisId === thesis?.id) ?? null,
    [blindReviews, thesis],
  );

  if (isLoading) return <MasarCard chamfer="md"><p className="text-body-md text-on-surface-muted">جاري تحميل بيانات الرسالة...</p></MasarCard>;
  if (!thesis) {
    return (
      <MasarCard chamfer="md" className="space-y-3">
        <p className="text-title-md text-on-surface">لم يتم العثور على الرسالة المطلوبة.</p>
        <Link to="/supervision/theses"><MasarButton variant="secondary" size="sm">العودة إلى منضدة الرسائل</MasarButton></Link>
      </MasarCard>
    );
  }

  const delay = computeThesisDelayDays(thesis);
  const currentIdx = STAGE_ORDER.findIndex((s) => s.key === thesis.stage);
  const stepperStages: StepperStage[] = STAGE_ORDER.map((s, idx) => ({
    key: s.key, label: THESIS_STAGE_LABELS[s.key], formCode: s.formCode,
    status: idx < currentIdx ? 'completed' : idx === currentIdx ? (thesis.form6Freeze.isFrozen ? 'frozen' : 'current') : 'upcoming',
  }));
  const latestF10 = thesis.form10History[thesis.form10History.length - 1];
  const currentUiF10: UiForm10Decision | null = latestF10 ? DOMAIN_TO_UI_F10[latestF10.decision] : null;
  const blindMetrics = blindReview ? computeBlindReviewCountdown(blindReview) : null;
  const waHref = student ? buildWhatsAppUrl(student.phone, `السلام عليكم ${student.fullName}، بخصوص الرسالة (${thesis.code}).`) : null;

  const handleToggleFreeze = () => toggleFreeze.mutate(
    { thesisId: thesis.id, reason: thesis.form6Freeze.isFrozen ? undefined : 'إيقاف قيد مؤقت بموجب نموذج 6' },
    { onSuccess: (t) => setStatusMessage(t.form6Freeze.isFrozen ? 'تم تفعيل إيقاف القيد (نموذج 6) وإيقاف عداد التأخير.' : 'تم استئناف القيد وإعادة تشغيل العداد.') },
  );

  const handleForm10Change = (decision: UiForm10Decision) => submitForm10.mutate(
    { thesisId: thesis.id, facultyId: supervisor?.id ?? activeFacultyId, monthLabel: 'ديسمبر 2026', decision: UI_TO_DOMAIN_F10[decision], notes: 'تقييم شهري مسجل من مساحة عمل الرسالة' },
    { onSuccess: () => setStatusMessage('تم حفظ التقييم الشهري (نموذج 10) بنجاح.') },
  );

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow={`ملف الرسالة · ${thesis.code}`} title={thesis.title}
        subtitle={`الطالب: ${student?.fullName ?? 'غير محدد'} · المشرف: ${supervisor?.fullName ?? 'غير مسند'}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/supervision/theses"><MasarButton variant="ghost" size="sm" leadingIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.6} />}>المنضدة</MasarButton></Link>
            <MasarButton
              variant={thesis.form6Freeze.isFrozen ? 'primary' : 'secondary'} size="sm" disabled={toggleFreeze.isPending} onClick={handleToggleFreeze}
              leadingIcon={thesis.form6Freeze.isFrozen ? <PlayCircle className="h-4 w-4" strokeWidth={1.6} /> : <PauseCircle className="h-4 w-4" strokeWidth={1.6} />}
            >
              {thesis.form6Freeze.isFrozen ? 'استئناف القيد (إلغاء نموذج 6)' : 'إيقاف قيد (نموذج 6)'}
            </MasarButton>
            {waHref && (
              <a href={waHref} target="_blank" rel="noreferrer">
                <MasarButton variant="whatsapp" size="sm" leadingIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.6} />}>واتساب الطالب</MasarButton>
              </a>
            )}
          </div>
        }
      />
      {statusMessage && <MasarBadge tone="info">{statusMessage}</MasarBadge>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MasarStatCard label="الأيام الفعالة" value={`${delay.elapsedActiveDays} يوم`} hint={`المدة المقررة ${thesis.expectedDays} يوم`} />
        <MasarStatCard
          label="عداد التأخير" value={delay.isPausedByForm6 ? 'متوقف (نموذج 6)' : `${delay.delayDays} يوم`}
          tone={delay.isPausedByForm6 ? 'near-cap' : delay.delayDays > 0 ? 'full-cap' : 'available'}
          hint={`أيام التجميد المتراكمة: ${thesis.form6Freeze.accumulatedFrozenDays}`}
        />
        <MasarStatCard label="تاريخ التسجيل" value={formatArabicDate(thesis.startedAt)} hint={THESIS_STAGE_LABELS[thesis.stage]} />
      </div>
      <MasarThesisStepper stages={stepperStages} isFrozen={thesis.form6Freeze.isFrozen} freezeNote={thesis.form6Freeze.reason ?? undefined} />
      {blindReview && blindMetrics && (
        <MasarBlindCountdown remainingDays={blindMetrics.daysRemaining} dueDateLabel={formatArabicDate(blindReview.dueAt)} anonymityCode={blindReview.anonymousCode} />
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MasarCard chamfer="md">
          <MasarForm10Evaluator value={currentUiF10} onChange={handleForm10Change} monthLabel={latestF10?.monthLabel ?? 'ديسمبر 2026'} disabled={submitForm10.isPending} />
        </MasarCard>
        <MasarChecklist
          title="قائمة التعديلات ومتطلبات الإجازة"
          items={thesis.revisionChecklist.map((item) => ({ id: item.id, label: item.label, checked: item.done }))}
          onToggle={(itemId) => toggleChecklist.mutate({ thesisId: thesis.id, itemId })} disabled={toggleChecklist.isPending}
        />
      </div>
    </div>
  );
}

export default ThesisWorkspacePage;
