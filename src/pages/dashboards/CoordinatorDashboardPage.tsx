import { Link, useNavigate } from 'react-router';
import { AlertTriangle, ArrowLeft, BookOpen, CalendarClock, EyeOff, PauseCircle, ScrollText, Users } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarPageHeader, MasarStatCard } from '@/components/masar';
import { computeBlindReviewCountdown, getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import { useAuditLogs, useBlindReviewsList, useFacultyList, useThesesList } from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

export function CoordinatorDashboardPage() {
  const navigate = useNavigate();
  const { data: theses = [] } = useThesesList();
  const { data: faculty = [] } = useFacultyList();
  const { data: blindReviews = [] } = useBlindReviewsList();
  const { data: auditLogs = [] } = useAuditLogs();

  const activeTheses = theses.filter((t) => t.stage !== 'completed_form25');
  const fullCapFaculty = faculty.filter((f) => getFacultyTotalLoad(f) >= NATIONAL_SUPERVISION_CAP);
  const pendingReviews = blindReviews.filter((r) => r.status !== 'submitted');
  const overdueReviews = pendingReviews.filter((r) => computeBlindReviewCountdown(r).isOverdue);
  const frozenTheses = theses.filter((t) => t.form6Freeze.isFrozen);
  const unassignedTheses = activeTheses.filter((t) => !t.supervisorId);
  const recentLogs = auditLogs.slice(0, 5);

  const alerts = [
    {
      id: 'cap',
      title: `${fullCapFaculty.length} مشرفين بلغوا السقف الوطني 7/7`,
      detail: 'مغلقون تلقائياً عن أي إسناد جديد وفق لائحة الدراسات العليا',
      to: '/faculty/directory',
      tone: 'full-cap' as const,
      badge: 'السقف الوطني',
    },
    {
      id: 'theses',
      title: `${unassignedTheses.length} رسائل بانتظار تكليف مشرف و ${frozenTheses.length} مجمدة بنموذج 6`,
      detail: 'مراجعة حالة الإشراف الفردي والجماعي وتجميد العدادات',
      to: '/supervision/theses',
      tone: 'near-cap' as const,
      badge: 'إدارة الرسائل',
    },
    {
      id: 'schedule',
      title: `${pendingReviews.length} تقييمات نموذج 23 جارية (${overdueReviews.length} متأخرة)`,
      detail: 'متابعة جاهزية اللجان وجدولة قاعات المناقشة بمحرك OR-Tools',
      to: '/scheduling/studio',
      tone: overdueReviews.length > 0 ? ('full-cap' as const) : ('info' as const),
      badge: 'استوديو الجدولة',
    },
  ];

  return (
    <section className="space-y-6">
      <MasarPageHeader
        eyebrow="جامعة الزاوية · مكتب الدراسات العليا"
        title="لوحة تحكم منسق القسم"
        subtitle="نظرة تنفيذية فورية على الرسائل النشطة، التزام السقف الوطني للإشراف، وسير التحكيم والمناقشات."
        actions={
          <>
            <MasarButton variant="secondary" onClick={() => navigate('/faculty/directory')}>
              دليل هيئة التدريس
            </MasarButton>
            <MasarButton onClick={() => navigate('/scheduling/studio')}>استوديو الجدولة</MasarButton>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MasarStatCard label="إجمالي الرسائل النشطة" value={activeTheses.length} hint={`من أصل ${theses.length} رسالة مسجلة`} tone="primary" icon={<BookOpen className="h-4 w-4" strokeWidth={1.6} />} />
        <MasarStatCard label="مشرفون عند السقف 7/7" value={fullCapFaculty.length} hint={`من أصل ${faculty.length} عضو هيئة تدريس`} tone="full-cap" icon={<Users className="h-4 w-4" strokeWidth={1.6} />} />
        <MasarStatCard label="تقييمات نموذج 23 الجارية" value={pendingReviews.length} hint={overdueReviews.length > 0 ? `${overdueReviews.length} تجاوزت مهلة 30 يوماً` : 'ضمن المهلة النظامية'} tone="near-cap" icon={<EyeOff className="h-4 w-4" strokeWidth={1.6} />} />
        <MasarStatCard label="رسائل مجمدة بنموذج 6" value={frozenTheses.length} hint="عداد التأخير متوقف تلقائياً" tone="default" icon={<PauseCircle className="h-4 w-4" strokeWidth={1.6} />} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard chamfer="md" className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-divider pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-status-near-cap" strokeWidth={1.6} />
              <h2 className="text-title-md text-on-surface">تنبيهات تشغيلية سريعة</h2>
            </div>
            <MasarBadge tone="info">روابط مباشرة</MasarBadge>
          </div>
          <ul className="divide-y divide-divider">
            {alerts.map((item) => (
              <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                <Link to={item.to} className="group flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <MasarBadge tone={item.tone}>{item.badge}</MasarBadge>
                      <p className="text-body-md font-semibold text-on-surface group-hover:text-primary">{item.title}</p>
                    </div>
                    <p className="text-body-sm text-on-surface-muted">{item.detail}</p>
                  </div>
                  <ArrowLeft className="h-4 w-4 shrink-0 text-on-surface-muted group-hover:text-primary" strokeWidth={1.6} />
                </Link>
              </li>
            ))}
          </ul>
        </MasarCard>

        <MasarCard chamfer="md" className="lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-divider pb-3">
            <div className="flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <h2 className="text-title-md text-on-surface">آخر إجراءات سجل التدقيق</h2>
            </div>
            <Link to="/admin/audit" className="text-label-md font-medium text-primary hover:underline">
              عرض الكل
            </Link>
          </div>
          <ul className="divide-y divide-divider">
            {recentLogs.map((log) => (
              <li key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-body-sm font-medium text-on-surface">{log.action}</p>
                  <span className="shrink-0 font-mono text-label-sm text-on-surface-muted tabular-nums">
                    {formatArabicDate(log.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 text-label-sm text-on-surface-muted">
                  {log.actorName} — {log.details}
                </p>
              </li>
            ))}
            {recentLogs.length === 0 && (
              <li className="flex items-center gap-2 py-4 text-body-sm text-on-surface-muted">
                <CalendarClock className="h-4 w-4" strokeWidth={1.6} />
                <span>لا توجد أحداث مسجلة حالياً.</span>
              </li>
            )}
          </ul>
        </MasarCard>
      </div>
    </section>
  );
}

export default CoordinatorDashboardPage;
