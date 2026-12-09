import { useState } from 'react';
import { Link } from 'react-router';
import { CalendarDays, CheckCircle2, GraduationCap, ShieldAlert } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarForm10Evaluator, MasarInlineTags,
  MasarPageHeader, MasarQuotaBar, MasarStageLockBanner, type Form10Decision as UiForm10Decision,
} from '@/components/masar';
import { getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import { THESIS_STAGE_LABELS, type Form10Decision as DomainForm10Decision } from '@/domain/schemas';
import { useMyFacultyQuota, useStudentsList, useSubmitForm10, useThesesList } from '@/hooks/queries/useMasarQueries';

const UI_TO_DOMAIN: Record<UiForm10Decision, DomainForm10Decision> = {
  excellent: 'excellent_progress', very_good: 'good_progress', good: 'minor_revisions',
  acceptable: 'needs_attention', delayed_warning: 'warning_issued', stalled_freeze: 'recommend_freeze',
};

const DOMAIN_TO_UI: Record<DomainForm10Decision, UiForm10Decision> = {
  excellent_progress: 'excellent',
  good_progress: 'very_good',
  minor_revisions: 'good',
  needs_attention: 'acceptable',
  warning_issued: 'delayed_warning',
  recommend_freeze: 'stalled_freeze',
};

export function FacultyDashboardPage() {
  const { data: faculty } = useMyFacultyQuota();
  const { data: theses = [] } = useThesesList({ involvement: 'supervised' });
  const { data: students = [] } = useStudentsList();
  const submitForm10 = useSubmitForm10();
  const [savedMap, setSavedMap] = useState<Record<string, UiForm10Decision>>({});

  const supervisees = faculty ? theses.filter((t) => t.supervisorId === faculty.id && t.stage !== 'completed_form25') : [];
  const totalLoad = faculty ? getFacultyTotalLoad(faculty) : 0;

  const handleEvaluate = (thesisId: string, uiDecision: UiForm10Decision) => {
    if (!faculty) return;
    setSavedMap((prev) => ({ ...prev, [thesisId]: uiDecision }));
    submitForm10.mutate({
      thesisId,
      facultyId: faculty.id,
      monthLabel: 'الفصل الأول 2026',
      decision: UI_TO_DOMAIN[uiDecision],
      notes: 'تقييم فصلي فوري عبر لوحة عضو هيئة التدريس',
    });
  };

  return (
    <section className="space-y-6">
      <MasarPageHeader
        eyebrow="بوابة عضو هيئة التدريس · جامعة الزاوية"
        title={faculty ? faculty.fullName : 'عضو هيئة التدريس'}
        subtitle={faculty ? `${faculty.rank} · ${faculty.department} — النصاب الإشرافي والتقييم الفصلي (نموذج 10)` : 'متابعة النصاب الإشرافي والتقييم الفصلي (نموذج 10)'}
        actions={
          <Link to="/scheduling/availability">
            <MasarButton leadingIcon={<CalendarDays className="h-4 w-4" strokeWidth={1.6} />}>
              اختيار مواعيد المناقشة (نموذج 19)
            </MasarButton>
          </Link>
        }
      />

      {faculty && (
        <MasarCard chamfer="md">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-title-md text-on-surface">النصاب الإشرافي الوطني (السقف 7/7)</h2>
                <p className="text-body-sm text-on-surface-muted">يشمل إشراف جامعة الزاوية والإشراف الخارجي المخطط في الجامعات الليبية</p>
              </div>
              <MasarBadge tone={totalLoad >= NATIONAL_SUPERVISION_CAP ? 'full-cap' : totalLoad >= 6 ? 'near-cap' : 'available'}>
                {totalLoad >= NATIONAL_SUPERVISION_CAP ? 'مكتمل السقف 7/7' : 'متاح للإشراف'}
              </MasarBadge>
            </div>
            <MasarQuotaBar localCount={faculty.localActiveCount} externalCount={faculty.externalActiveCount} showLegend />
            {faculty.externalUniversities.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-label-sm text-on-surface-muted">جامعات الإشراف الخارجي:</span>
                <MasarInlineTags items={faculty.externalUniversities} />
              </div>
            )}
          </div>
        </MasarCard>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-headline-md text-on-canvas">الطلبة تحت الإشراف ({supervisees.length})</h2>
          <Link to="/scheduling/availability" className="text-label-md font-medium text-primary hover:underline">تحديث توفر نموذج 19</Link>
        </div>

        {supervisees.length === 0 ? (
          <MasarCard chamfer="md">
            <p className="flex items-center gap-2 text-body-sm text-on-surface-muted">
              <ShieldAlert className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <span>لا توجد رسائل نشطة مسندة حالياً.</span>
            </p>
          </MasarCard>
        ) : (
          supervisees.map((thesis) => {
            const student = students.find((s) => s.id === thesis.studentId);
            const latest = thesis.form10History[0];
            const currentValue = savedMap[thesis.id] ?? (latest ? DOMAIN_TO_UI[latest.decision] : null);
            return (
              <MasarCard key={thesis.id} chamfer="md">
                <div className="space-y-4">
                  <div className="flex flex-col gap-2 border-b border-divider pb-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-mono-sm text-primary">{thesis.code}</span>
                        <MasarBadge tone={thesis.form6Freeze.isFrozen ? 'frozen' : 'info'}>
                          {thesis.form6Freeze.isFrozen ? 'مجمدة بنموذج 6' : THESIS_STAGE_LABELS[thesis.stage]}
                        </MasarBadge>
                      </div>
                      <h3 className="text-title-md text-on-surface">{thesis.title}</h3>
                      <p className="flex items-center gap-1.5 text-body-sm text-on-surface-muted">
                        <GraduationCap className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                        <span>{student?.fullName ?? 'طالب مسجل'}</span>
                      </p>
                    </div>
                    {savedMap[thesis.id] && (
                      <MasarBadge tone="available">
                        <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />تم الحفظ</span>
                      </MasarBadge>
                    )}
                  </div>
                  {(thesis.stage === 'proposal_form3' || thesis.form6Freeze.isFrozen) && <MasarStageLockBanner reason={thesis.form6Freeze.isFrozen ? 'الرسالة مجمدة بنموذج 6 ولا يمكن تقييمها حالياً.' : 'نموذج 10 مقفل حتى اكتمال المرحلة الأولى وإسناد المشرف.'} />}
                  <MasarForm10Evaluator value={currentValue} monthLabel="الفصل الأول 2026" disabled={submitForm10.isPending || thesis.stage === 'proposal_form3' || thesis.form6Freeze.isFrozen} onChange={(d) => handleEvaluate(thesis.id, d)} />
                </div>
              </MasarCard>
            );
          })
        )}
      </div>
    </section>
  );
}

export default FacultyDashboardPage;
