import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, Award, MessageCircle, PauseCircle, PlayCircle, ShieldCheck, XCircle } from 'lucide-react';
import {
  MasarBlindCountdown, MasarBlindReviewResultCard, MasarButton, MasarCard, MasarChecklist,
  MasarForm10Evaluator, MasarIssueBlindReviewModal, MasarMetricStrip, MasarNotice, MasarPageHeader,
  MasarStageLockBanner, MasarThesisLifecycleModal, MasarThesisStepper, MasarVersionsCommentsPanel,
  type Form10Decision as UiForm10Decision, type MasarMetricItem,
} from '@/components/masar';
import { buildFourStageThesisSteps, computeBlindReviewCountdown, computeThesisDelayDays } from '@/domain/rules';
import { THESIS_STAGE_LABELS, type Form10Decision as DomainForm10Decision } from '@/domain/schemas';
import {
  useBlindReviewsList, useFacultyList, useStudentDetail, useStudentsList, useSubmitForm10,
  useThesisDetail, useThesisVersions, useToggleChecklistItem, useToggleForm6Freeze,
} from '@/hooks/queries/useMasarQueries';
import { buildWhatsAppUrl, formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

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
  const demoRole = useUiStore((s) => s.demoRole);
  const activeUserId = useUiStore((s) => s.activeUserId);
  const activeFacultyId = useUiStore((s) => s.activeFacultyId);
  const { data: thesis, isLoading } = useThesisDetail(id);
  const { data: versions = [] } = useThesisVersions(id);
  const { data: students = [] } = useStudentsList();
  const { data: selfStudent } = useStudentDetail(demoRole === 'student' ? thesis?.studentId : undefined);
  const { data: faculty = [] } = useFacultyList();
  const { data: blindReviews = [] } = useBlindReviewsList();
  const toggleFreeze = useToggleForm6Freeze();
  const submitForm10 = useSubmitForm10();
  const toggleChecklist = useToggleChecklistItem();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [brModalOpen, setBrModalOpen] = useState(false);
  const [lifecycleMode, setLifecycleMode] = useState<'complete' | 'withdraw' | null>(null);

  const student = useMemo(() => (demoRole === 'student' ? (selfStudent ?? null) : (students.find((s) => s.id === thesis?.studentId) ?? null)), [demoRole, selfStudent, students, thesis]);
  const isCoordinator = demoRole === 'coordinator';
  const isTerminal = thesis?.status === 'completed' || thesis?.status === 'withdrawn';
  const canSupervise = !isTerminal && (isCoordinator || (demoRole === 'faculty' && thesis?.supervisorId === activeUserId));
  const supervisor = useMemo(() => faculty.find((f) => f.id === thesis?.supervisorId) ?? null, [faculty, thesis]);
  const blindReview = useMemo(() => blindReviews.find((r) => r.id === thesis?.blindReviewId || r.thesisId === thesis?.id) ?? null, [blindReviews, thesis]);

  if (isLoading) return <MasarCard chamfer="md"><p className="text-body-md text-on-surface-muted">جاري تحميل بيانات الرسالة...</p></MasarCard>;
  if (!thesis) return <MasarCard chamfer="md" innerClassName="space-y-3"><p className="text-title-md text-on-surface">لم يتم العثور على الرسالة المطلوبة.</p><Link to="/supervision/theses"><MasarButton variant="secondary" size="sm">العودة إلى منضدة الرسائل</MasarButton></Link></MasarCard>;

  const delay = computeThesisDelayDays(thesis);
  const stepperStages = buildFourStageThesisSteps(thesis);
  const latestF10 = thesis.form10History[0];
  const currentUiF10: UiForm10Decision | null = latestF10 ? DOMAIN_TO_UI_F10[latestF10.decision] : null;
  const blindMetrics = blindReview ? computeBlindReviewCountdown(blindReview) : thesis.blindReview ? computeBlindReviewCountdown({ dueAt: thesis.blindReview.dueAt, status: thesis.blindReview.status }) : null;
  const waHref = student ? buildWhatsAppUrl(student.phone, `السلام عليكم ${student.fullName}، بخصوص الرسالة (${thesis.code}).`) : null;
  const canIssueBr = isCoordinator && !isTerminal && thesis.stage === 'progress_form10' && Boolean(thesis.supervisorId) && !thesis.blindReview && !thesis.form6Freeze.isFrozen;
  const allChecklistDone = thesis.revisionChecklist.length > 0 && thesis.revisionChecklist.every((i) => i.done);
  const canCloseForm25 = isCoordinator && thesis.status === 'active' && thesis.stage === 'defense_scheduled_form17' && Boolean(thesis.defenseSlotId) && allChecklistDone;

  const metrics: MasarMetricItem[] = [
    { id: 'active', label: 'الأيام الفعالة', value: `${delay.elapsedActiveDays} يوم`, hint: `المقررة ${thesis.expectedDays} يوم` },
    { id: 'delay', label: 'عداد التأخير', value: delay.isPausedByForm6 ? 'متوقف (نموذج 6)' : `${delay.delayDays} يوم`, hint: `تجميد متراكم: ${thesis.form6Freeze.accumulatedFrozenDays}`, tone: delay.isPausedByForm6 ? 'near-cap' : delay.delayDays > 0 ? 'full-cap' : 'available' },
    { id: 'started', label: 'تاريخ التسجيل', value: formatArabicDate(thesis.startedAt), hint: THESIS_STAGE_LABELS[thesis.stage] },
  ];

  const handleToggleFreeze = () => toggleFreeze.mutate(
    { thesisId: thesis.id, reason: thesis.form6Freeze.isFrozen ? undefined : 'إيقاف قيد مؤقت بموجب نموذج 6' },
    { onSuccess: (t) => setStatusMessage(t.form6Freeze.isFrozen ? 'تم تفعيل إيقاف القيد (نموذج 6) وإيقاف عداد التأخير.' : 'تم استئناف القيد وإعادة تشغيل العداد.') },
  );
  const handleForm10Change = (decision: UiForm10Decision) => submitForm10.mutate(
    { thesisId: thesis.id, facultyId: supervisor?.id ?? activeFacultyId, monthLabel: 'الفصل الأول 2026', decision: UI_TO_DOMAIN_F10[decision], notes: 'تقييم فصلي مسجل من مساحة عمل الرسالة' },
    { onSuccess: () => setStatusMessage('تم حفظ التقييم الفصلي (نموذج 10) بنجاح.') },
  );

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow={`ملف الرسالة · ${thesis.code}`} title={thesis.title}
        subtitle={`الطالب: ${student?.fullName ?? 'غير محدد'} · المشرف: ${supervisor?.fullName ?? 'غير مسند'}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {demoRole !== 'student' && <Link to="/supervision/theses"><MasarButton variant="ghost" size="sm" leadingIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.6} />}>المنضدة</MasarButton></Link>}
            {canIssueBr && <MasarButton variant="primary" size="sm" disabled={versions.length === 0} title={versions.length === 0 ? 'يجب إرفاق نسخة PDF قبل إصدار نموذج 23' : undefined} onClick={() => setBrModalOpen(true)} leadingIcon={<ShieldCheck className="h-4 w-4" strokeWidth={1.6} />}>إحالة للتحكيم السري (نموذج 23)</MasarButton>}
            {canCloseForm25 && <MasarButton variant="primary" size="sm" onClick={() => setLifecycleMode('complete')} leadingIcon={<Award className="h-4 w-4" strokeWidth={1.6} />}>اعتماد الإجازة وإغلاق الرسالة (نموذج 25)</MasarButton>}
            {isCoordinator && !isTerminal && <MasarButton variant={thesis.form6Freeze.isFrozen ? 'primary' : 'secondary'} size="sm" disabled={toggleFreeze.isPending} onClick={handleToggleFreeze} leadingIcon={thesis.form6Freeze.isFrozen ? <PlayCircle className="h-4 w-4" strokeWidth={1.6} /> : <PauseCircle className="h-4 w-4" strokeWidth={1.6} />}>{thesis.form6Freeze.isFrozen ? 'استئناف القيد (إلغاء نموذج 6)' : 'إيقاف قيد (نموذج 6)'}</MasarButton>}
            {isCoordinator && !isTerminal && <MasarButton variant="destructive" size="sm" onClick={() => setLifecycleMode('withdraw')} leadingIcon={<XCircle className="h-4 w-4" strokeWidth={1.6} />}>سحب القيد</MasarButton>}
            {waHref && demoRole !== 'student' && <a href={waHref} target="_blank" rel="noreferrer"><MasarButton variant="whatsapp" size="sm" leadingIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.6} />}>واتساب الطالب</MasarButton></a>}
          </div>
        }
      />
      {isTerminal && <MasarNotice tone={thesis.status === 'completed' ? 'available' : 'full-cap'}>{thesis.status === 'completed' ? 'تم اعتماد إجازة الرسالة وإغلاقها نهائياً (نموذج 25) — القراءة فقط.' : 'تم سحب قيد هذه الرسالة نهائياً — القراءة فقط.'}</MasarNotice>}
      {statusMessage && <MasarNotice tone="info">{statusMessage}</MasarNotice>}
      <MasarMetricStrip items={metrics} />
      <MasarThesisStepper stages={stepperStages} isFrozen={thesis.form6Freeze.isFrozen} freezeNote={thesis.form6Freeze.reason ?? undefined} />
      {thesis.blindReview?.status === 'submitted' ? (
        <MasarBlindReviewResultCard review={thesis.blindReview} />
      ) : (thesis.blindReview || blindReview) && blindMetrics && (
        <MasarBlindCountdown remainingDays={blindMetrics.daysRemaining} dueDateLabel={formatArabicDate((thesis.blindReview ?? blindReview)!.dueAt)} anonymityCode={thesis.blindReview?.blindCode ?? blindReview?.anonymousCode} />
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MasarCard chamfer="md" innerClassName="space-y-3">
          {(thesis.stage === 'proposal_form3' || thesis.form6Freeze.isFrozen) && <MasarStageLockBanner title={thesis.form6Freeze.isFrozen ? 'تقييم نموذج 10 موقوف بنموذج 6' : 'نموذج 10 مقفل في المرحلة 1'} reason={thesis.form6Freeze.isFrozen ? 'الرسالة مجمدة حالياً بموجب نموذج 6.' : 'يتاح التقييم الفصلي (نموذج 10) بعد إسناد المشرف والانتقال للمرحلة الثانية.'} />}
          <MasarForm10Evaluator value={currentUiF10} onChange={handleForm10Change} monthLabel={latestF10?.monthLabel ?? 'الفصل الأول 2026'} disabled={submitForm10.isPending || !canSupervise || thesis.stage === 'proposal_form3' || thesis.form6Freeze.isFrozen} />
        </MasarCard>
        <MasarChecklist title="قائمة التعديلات ومتطلبات الإجازة" items={thesis.revisionChecklist.map((item) => ({ id: item.id, label: item.label, checked: item.done, autoUpdated: item.autoUpdated }))} onToggle={(itemId) => canSupervise && toggleChecklist.mutate({ thesisId: thesis.id, itemId })} disabled={toggleChecklist.isPending || !canSupervise} />
      </div>
      <MasarVersionsCommentsPanel thesisId={thesis.id} />
      <MasarIssueBlindReviewModal open={brModalOpen} onOpenChange={setBrModalOpen} thesisId={thesis.id} thesisTitle={thesis.title} />
      {lifecycleMode && <MasarThesisLifecycleModal open={Boolean(lifecycleMode)} onOpenChange={(o) => !o && setLifecycleMode(null)} thesisId={thesis.id} thesisCode={thesis.code} mode={lifecycleMode} />}
    </div>
  );
}

export default ThesisWorkspacePage;
