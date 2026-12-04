import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Calendar, CheckCircle2, ExternalLink, PlusCircle, ShieldCheck } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarInput, MasarPageHeader,
  MasarSelect, MasarSupervisorCombobox, type SelectOption, type SupervisorOption,
} from '@/components/masar';
import {
  useCommittees, useFacultyList, useSaveCommittee, useThesesList,
} from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

export function CommitteesForm17Page() {
  const { data: committees = [] } = useCommittees();
  const { data: theses = [] } = useThesesList();
  const { data: faculty = [] } = useFacultyList();
  const saveCommittee = useSaveCommittee();

  const [thesisId, setThesisId] = useState<string>('');
  const [chairId, setChairId] = useState<string | null>(null);
  const [internalExaminerId, setInternalExaminerId] = useState<string | null>(null);
  const [externalExaminerName, setExternalExaminerName] = useState<string>('');
  const [externalExaminerUniversity, setExternalExaminerUniversity] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [lastToken, setLastToken] = useState<string | null>(null);

  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);
  const thesisMap = useMemo(() => new Map(theses.map((t) => [t.id, t])), [theses]);
  const thesisOptions = useMemo<SelectOption[]>(() => theses.map((t) => ({ value: t.id, label: `${t.code} — ${t.title}` })), [theses]);
  const supervisorOptions = useMemo<SupervisorOption[]>(
    () =>
      faculty.map((f) => ({
        id: f.id, name: f.fullName, academicRank: f.rank,
        specialization: f.specializations[0] ?? f.department,
        localActiveCount: f.localActiveCount, externalActiveCount: f.externalActiveCount,
        externalUniversities: f.externalUniversities,
      })),
    [faculty]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!thesisId || !chairId || !internalExaminerId || !externalExaminerName.trim() || !externalExaminerUniversity.trim()) {
      setFormError('يرجى استكمال جميع حقول تشكيل اللجنة (نموذج 17) قبل الحفظ.');
      return;
    }
    const selectedThesis = thesisMap.get(thesisId);
    saveCommittee.mutate(
      {
        thesisId, chairId, supervisorId: selectedThesis?.supervisorId ?? chairId,
        internalExaminerId, externalExaminerName: externalExaminerName.trim(),
        externalExaminerUniversity: externalExaminerUniversity.trim(), form17Status: 'approved',
      },
      {
        onSuccess: (created) => {
          setLastToken(created.externalExaminerToken);
          setExternalExaminerName('');
          setExternalExaminerUniversity('');
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="الجدولة والمناقشات · نموذج 17"
        title="منصة تشكيل لجان المناقشة (نموذج 17)"
        subtitle="إعداد واعتماد لجان المناقشة وتوليد روابط البوابة الفورية للممتحن الخارجي دون تسجيل دخول."
        actions={
          <Link to="/scheduling/studio">
            <MasarButton variant="secondary" leadingIcon={<Calendar className="h-4 w-4" strokeWidth={1.6} />}>العودة لاستوديو الجدولة</MasarButton>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard className="lg:col-span-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <h2 className="font-headline text-title-md text-on-surface">تشكيل لجنة جديدة</h2>
              <MasarBadge tone="info">نموذج 17</MasarBadge>
            </div>
            <MasarSelect label="الرسالة العلمية" value={thesisId} onChange={setThesisId} options={thesisOptions} placeholder="اختر الرسالة..." />
            <MasarSupervisorCombobox label="رئيس اللجنة" supervisors={supervisorOptions} value={chairId} onChange={setChairId} />
            <MasarSupervisorCombobox label="الممتحن الداخلي" supervisors={supervisorOptions} value={internalExaminerId} onChange={setInternalExaminerId} />
            <MasarInput label="اسم الممتحن الخارجي" value={externalExaminerName} onChange={(e) => setExternalExaminerName(e.target.value)} placeholder="مثال: أ.د. علي مفتاح القذافي" />
            <MasarInput label="جامعة الممتحن الخارجي" value={externalExaminerUniversity} onChange={(e) => setExternalExaminerUniversity(e.target.value)} placeholder="مثال: جامعة طرابلس" />
            {formError && <p role="alert" className="text-label-sm font-medium text-status-full-cap">{formError}</p>}
            {lastToken && (
              <div className="flex items-center justify-between gap-2 bg-active-bg px-3 py-2 text-body-sm text-primary masar-chamfer-sm">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} />تم اعتماد اللجنة وتوليد الرابط</span>
                <Link to={`/external/examiner/${lastToken}`} className="font-semibold underline">اختبار البوابة</Link>
              </div>
            )}
            <MasarButton type="submit" fullWidth disabled={saveCommittee.isPending} leadingIcon={<PlusCircle className="h-4 w-4" strokeWidth={1.6} />}>
              {saveCommittee.isPending ? 'جاري حفظ اللجنة...' : 'اعتماد اللجنة وتوليد رابط الممتحن'}
            </MasarButton>
          </form>
        </MasarCard>

        <div className="space-y-4 lg:col-span-7">
          {committees.map((committee) => {
            const thesis = thesisMap.get(committee.thesisId);
            const chair = facultyMap.get(committee.chairId);
            const internal = facultyMap.get(committee.internalExaminerId);
            return (
              <MasarCard key={committee.id} chamfer="md">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-mono-sm text-on-surface-muted">{thesis?.code ?? committee.thesisId}</span>
                      <MasarBadge tone={committee.form17Status === 'approved' ? 'available' : 'near-cap'}>{committee.form17Status === 'approved' ? 'معتمدة' : 'مسودة'}</MasarBadge>
                      <MasarBadge tone={committee.externalExaminerStatus === 'submitted' ? 'available' : 'info'}>الممتحن الخارجي: {committee.externalExaminerStatus}</MasarBadge>
                    </div>
                    <h3 className="text-title-sm text-on-surface">{thesis?.title ?? 'رسالة ماجستير'}</h3>
                    <p className="text-body-sm text-on-surface-muted">الرئيس: {chair?.fullName ?? committee.chairId} · الداخلي: {internal?.fullName ?? committee.internalExaminerId}</p>
                    <p className="text-body-sm text-on-surface">الخارجي: <span className="font-medium">{committee.externalExaminerName}</span> ({committee.externalExaminerUniversity})</p>
                    {committee.approvedAt && <p className="text-label-sm text-on-surface-muted">تاريخ الاعتماد: {formatArabicDate(committee.approvedAt)}</p>}
                  </div>
                  <Link to={`/external/examiner/${committee.externalExaminerToken}`} className="shrink-0">
                    <MasarButton variant="secondary" size="sm" leadingIcon={<ShieldCheck className="h-4 w-4" strokeWidth={1.6} />} trailingIcon={<ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} />}>
                      بوابة الممتحن الخارجي
                    </MasarButton>
                  </Link>
                </div>
              </MasarCard>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default CommitteesForm17Page;
