import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, BookOpen, Building2, Mail, MessageCircle, Phone, Save } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarInput, MasarNumericInput, MasarPageHeader, MasarQuotaBar } from '@/components/masar';
import { getFacultyRemainingCapacity, getFacultyTotalLoad, NATIONAL_CAP_EXCEEDED_MESSAGE, NATIONAL_SUPERVISION_CAP, validateSupervisorAssignment } from '@/domain/rules';
import { THESIS_STAGE_LABELS } from '@/domain/schemas';
import { useFacultyProfile, useStudentsList, useThesesList, useUpdateExternalQuota } from '@/hooks/queries/useMasarQueries';
import { buildWhatsAppUrl, getArabicMonogram } from '@/lib/utils';

export function FacultyProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { data: faculty, isLoading } = useFacultyProfile(id);
  const { data: theses = [] } = useThesesList();
  const { data: students = [] } = useStudentsList();
  const updateExternalQuota = useUpdateExternalQuota();

  const [externalCount, setExternalCount] = useState(0);
  const [universitiesText, setUniversitiesText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!faculty) return;
    setExternalCount(faculty.externalActiveCount);
    setUniversitiesText(faculty.externalUniversities.join('، '));
    setFormError(null);
    setSavedNotice(false);
  }, [faculty]);

  const studentNameById = useMemo(() => new Map(students.map((s) => [s.id, s.fullName])), [students]);
  const supervisees = useMemo(() => (faculty ? theses.filter((t) => t.supervisorId === faculty.id || t.coSupervisorId === faculty.id) : []), [theses, faculty]);

  if (isLoading) return <MasarCard><p className="text-body-md text-on-surface-muted">جاري تحميل ملف عضو هيئة التدريس...</p></MasarCard>;

  if (!faculty) {
    return (
      <MasarCard className="space-y-4">
        <p className="text-body-md font-medium text-on-surface">لم يتم العثور على ملف عضو هيئة التدريس المطلوب.</p>
        <Link to="/faculty/directory" className="inline-flex items-center gap-1.5 text-body-sm font-medium text-primary hover:underline">
          <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
          <span>العودة إلى دليل هيئة التدريس</span>
        </Link>
      </MasarCard>
    );
  }

  const totalLoad = getFacultyTotalLoad(faculty);
  const remaining = getFacultyRemainingCapacity(faculty);
  const maxExternalAllowed = Math.max(0, NATIONAL_SUPERVISION_CAP - faculty.localActiveCount);
  const quotaTone = totalLoad >= NATIONAL_SUPERVISION_CAP ? 'full-cap' : totalLoad === NATIONAL_SUPERVISION_CAP - 1 ? 'near-cap' : 'available';

  const handleSaveQuota = (e: FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    const check = validateSupervisorAssignment({ localActiveCount: faculty.localActiveCount, externalActiveCount: externalCount }, 0);
    if (!check.ok) {
      setFormError(NATIONAL_CAP_EXCEEDED_MESSAGE);
      return;
    }
    const externalUniversities = universitiesText.split(/[،,]+/).map((item) => item.trim()).filter(Boolean);
    setFormError(null);
    updateExternalQuota.mutate(
      { facultyId: faculty.id, externalActiveCount: externalCount, externalUniversities },
      { onSuccess: () => setSavedNotice(true), onError: (err) => setFormError(err instanceof Error ? err.message : NATIONAL_CAP_EXCEEDED_MESSAGE) },
    );
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="ملف عضو هيئة التدريس والنصاب الوطني"
        title={faculty.fullName}
        subtitle={`${faculty.rank} — ${faculty.department}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/faculty/directory" className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-2 text-body-sm font-medium text-on-surface masar-chamfer-sm hover:bg-surface-hover">
              <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              <span>الدليل</span>
            </Link>
            <a href={buildWhatsAppUrl(faculty.phone, `السلام عليكم ${faculty.fullName}، تواصل من منصة مسار بخصوص الإشراف الأكاديمي.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-status-available px-3.5 py-2 text-body-sm font-medium text-on-primary masar-chamfer-sm transition-opacity hover:opacity-90">
              <MessageCircle className="h-4 w-4" strokeWidth={1.6} />
              <span>تواصل عبر واتساب</span>
            </a>
          </div>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <MasarCard className="lg:col-span-2">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center bg-primary/10 font-serif text-headline-sm font-bold text-primary masar-chamfer-sm">{getArabicMonogram(faculty.fullName)}</span>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <MasarBadge tone={quotaTone}>{remaining > 0 ? `متبقٍ ${remaining} مقاعد للإشراف` : 'مكتمل السقف الوطني 7/7'}</MasarBadge>
                  {faculty.specializations.map((spec) => <MasarBadge key={spec} tone="info">{spec}</MasarBadge>)}
                </div>
                <div className="flex flex-wrap gap-4 text-body-sm text-on-surface-muted">
                  <span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4" strokeWidth={1.6} />{faculty.email}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums"><Phone className="h-4 w-4" strokeWidth={1.6} />{faculty.phone}</span>
                </div>
              </div>
            </div>
            <MasarQuotaBar localCount={faculty.localActiveCount} externalCount={faculty.externalActiveCount} showLegend />
          </div>
        </MasarCard>
        <MasarCard>
          <form onSubmit={handleSaveQuota} className="space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" strokeWidth={1.6} />
              <h2 className="font-serif text-title-md font-bold text-on-surface">إقرار الإشراف الخارجي</h2>
            </div>
            <MasarNumericInput label="عدد طلاب الإشراف بالجامعات الأخرى" value={externalCount} onChange={setExternalCount} min={0} max={maxExternalAllowed} suffix="طلاب" hint={`الحد الأقصى المسموح خارجياً: ${maxExternalAllowed} (السقف الوطني 7/7)`} error={formError ?? undefined} />
            <MasarInput label="الجامعات الليبية الأخرى" value={universitiesText} onChange={(e) => setUniversitiesText(e.target.value)} placeholder="مثال: جامعة طرابلس، جامعة صبراتة" hint="افصل بين أسماء الجامعات بفاصلة." />
            {savedNotice && <p className="text-label-sm font-medium text-status-available">تم تحديث إقرار النصاب الخارجي بنجاح.</p>}
            <MasarButton type="submit" fullWidth disabled={updateExternalQuota.isPending} leadingIcon={<Save className="h-4 w-4" strokeWidth={1.6} />}>حفظ إقرار النصاب</MasarButton>
          </form>
        </MasarCard>
      </div>
      <MasarCard>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" strokeWidth={1.6} />
            <h2 className="font-serif text-title-md font-bold text-on-surface">الرسائل قيد الإشراف ({supervisees.length})</h2>
          </div>
          {supervisees.length === 0 ? (
            <p className="text-body-sm text-on-surface-muted">لا توجد رسائل مسجلة حالياً تحت إشراف هذا العضو.</p>
          ) : (
            <ul className="divide-y divide-border">
              {supervisees.map((thesis) => (
                <li key={thesis.id} className="py-3 first:pt-0 last:pb-0">
                  <Link to={`/supervision/theses/${thesis.id}`} className="flex flex-wrap items-center justify-between gap-3 transition-colors hover:text-primary">
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium text-on-surface">{thesis.title}</p>
                      <p className="text-label-sm text-on-surface-muted"><span className="font-mono tabular-nums">{thesis.code}</span> — {studentNameById.get(thesis.studentId) ?? 'طالب دراسات عليا'}</p>
                    </div>
                    <MasarBadge tone={thesis.form6Freeze.isFrozen ? 'frozen' : 'info'}>{THESIS_STAGE_LABELS[thesis.stage]}</MasarBadge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </MasarCard>
    </div>
  );
}

export default FacultyProfilePage;
