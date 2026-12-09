import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Calendar, CheckCircle2, ExternalLink, PlusCircle, ShieldCheck } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarForm, MasarInput, MasarNotice, MasarPageHeader,
  MasarSelect, MasarSupervisorCombobox, type SelectOption, type SupervisorOption,
} from '@/components/masar';
import { saveCommitteeForm17InputSchema } from '@/domain/validation';
import { useCommittees, useFacultyList, useSaveCommittee, useThesesList } from '@/hooks/queries/useMasarQueries';
import { applyApiErrorsToForm } from '@/lib/apiErrors';
import { formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

const EXAMINER_STATUS_LABELS: Record<string, string> = { pending: 'بانتظار الرد', confirmed: 'مؤكد', submitted: 'مُقدَّم' };

interface CommitteeFormValues {
  thesisId: string; chairId: string; supervisorId: string; internalExaminerId: string;
  externalExaminerName: string; externalExaminerUniversity: string; externalExaminerNationalId: string; form17Status: 'draft' | 'approved';
}

export function CommitteesForm17Page() {
  const isCoordinator = useUiStore((s) => s.demoRole === 'coordinator');
  const { data: committees = [] } = useCommittees();
  const { data: theses = [] } = useThesesList();
  const { data: faculty = [] } = useFacultyList();
  const saveCommittee = useSaveCommittee();
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [lastToken, setLastToken] = useState<string | null>(null);

  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);
  const thesisMap = useMemo(() => new Map(theses.map((t) => [t.id, t])), [theses]);
  const thesisOptions = useMemo<SelectOption[]>(() => theses.filter((t) => Boolean(t.supervisorId)).map((t) => ({ value: t.id, label: `${t.code} — ${t.title}` })), [theses]);
  const allFacultyOptions = useMemo<SupervisorOption[]>(() => faculty.map((f) => ({
    id: f.id, name: f.fullName, academicRank: f.rank, specialization: f.specializations[0] ?? f.department,
    localActiveCount: f.localActiveCount, externalActiveCount: f.externalActiveCount, externalUniversities: f.externalUniversities,
  })), [faculty]);

  const { control, register, handleSubmit, watch, setValue, setError, reset, formState: { errors } } = useForm<CommitteeFormValues>({
    resolver: zodResolver(saveCommitteeForm17InputSchema),
    defaultValues: { thesisId: '', chairId: '', supervisorId: '', internalExaminerId: '', externalExaminerName: '', externalExaminerUniversity: '', externalExaminerNationalId: '', form17Status: 'approved' },
  });

  const selectedThesisId = watch('thesisId');
  const selectedChairId = watch('chairId');
  const selectedInternalId = watch('internalExaminerId');
  const thesisSupId = thesisMap.get(selectedThesisId)?.supervisorId ?? null;
  const chairOptions = useMemo(() => allFacultyOptions.filter((f) => f.id !== thesisSupId && f.id !== selectedInternalId), [allFacultyOptions, thesisSupId, selectedInternalId]);
  const internalOptions = useMemo(() => allFacultyOptions.filter((f) => f.id !== thesisSupId && f.id !== selectedChairId), [allFacultyOptions, thesisSupId, selectedChairId]);

  const onValidSubmit = async (vals: CommitteeFormValues) => {
    setGlobalError(null);
    const selectedThesis = thesisMap.get(vals.thesisId);
    if (!selectedThesis?.supervisorId) { setGlobalError('الرسالة المحددة لا تملك مشرفاً معتمداً بعد.'); return; }
    try {
      const created = await saveCommittee.mutateAsync({ ...vals, supervisorId: selectedThesis.supervisorId });
      setLastToken(created.externalExaminerToken);
      reset({ thesisId: '', chairId: '', supervisorId: '', internalExaminerId: '', externalExaminerName: '', externalExaminerUniversity: '', externalExaminerNationalId: '', form17Status: 'approved' });
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="الجدولة والمناقشات · نموذج 17"
        title="منصة تشكيل لجان المناقشة (نموذج 17)"
        subtitle="إعداد واعتماد لجان المناقشة وتوليد روابط البوابة الفورية للممتحن الخارجي دون تسجيل دخول."
        actions={isCoordinator ? <Link to="/scheduling/studio"><MasarButton variant="secondary" leadingIcon={<Calendar className="h-4 w-4" strokeWidth={1.6} />}>العودة لاستوديو الجدولة</MasarButton></Link> : undefined}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {isCoordinator && (
          <MasarCard className="lg:col-span-5">
            <MasarForm onSubmit={handleSubmit(onValidSubmit)} showRequiredLegend errorCount={Object.keys(errors).length} className="space-y-4">
              <div className="flex items-center justify-between border-b border-divider pb-3">
                <h2 className="font-title text-title-md font-semibold text-on-surface">تشكيل لجنة جديدة</h2>
                <MasarBadge tone="info">نموذج 17</MasarBadge>
              </div>
              <Controller control={control} name="thesisId" render={({ field }) => (
                <MasarSelect label="الرسالة العلمية" required value={field.value} onChange={(v) => { field.onChange(v); const th = thesisMap.get(v); setValue('supervisorId', th?.supervisorId ?? ''); }} options={thesisOptions} placeholder="اختر الرسالة..." error={errors.thesisId?.message} />
              )} />
              <Controller control={control} name="chairId" render={({ field }) => (
                <MasarSupervisorCombobox label="رئيس اللجنة" required supervisors={chairOptions} value={field.value || null} onChange={field.onChange} error={errors.chairId?.message} />
              )} />
              <Controller control={control} name="internalExaminerId" render={({ field }) => (
                <MasarSupervisorCombobox label="الممتحن الداخلي" required supervisors={internalOptions} value={field.value || null} onChange={field.onChange} error={errors.internalExaminerId?.message} />
              )} />
              <MasarInput label="اسم الممتحن الخارجي" required placeholder="مثال: أ.د. علي مفتاح القذافي" error={errors.externalExaminerName?.message} {...register('externalExaminerName')} />
              <MasarInput label="جامعة الممتحن الخارجي" required placeholder="مثال: جامعة طرابلس" error={errors.externalExaminerUniversity?.message} {...register('externalExaminerUniversity')} />
              <MasarInput label="الرقم الوطني للممتحن الخارجي (12 رقماً)" required inputMode="numeric" maxLength={12} placeholder="119800012345" error={errors.externalExaminerNationalId?.message} {...register('externalExaminerNationalId')} />
              {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}
              {lastToken && (
                <MasarNotice tone="info" icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />} action={<Link to={`/external/examiner/${lastToken}`} className="font-semibold underline">اختبار البوابة</Link>}>
                  تم اعتماد اللجنة وتوليد الرابط
                </MasarNotice>
              )}
              <MasarButton type="submit" fullWidth disabled={saveCommittee.isPending} leadingIcon={<PlusCircle className="h-4 w-4" strokeWidth={1.6} />}>
                {saveCommittee.isPending ? 'جاري حفظ اللجنة...' : 'اعتماد اللجنة وتوليد رابط الممتحن'}
              </MasarButton>
            </MasarForm>
          </MasarCard>
        )}

        <div className={isCoordinator ? 'space-y-4 lg:col-span-7' : 'space-y-4 lg:col-span-12'}>
          {committees.map((committee) => {
            const thesis = thesisMap.get(committee.thesisId);
            const chair = facultyMap.get(committee.chairId);
            const internal = facultyMap.get(committee.internalExaminerId);
            return (
              <MasarCard key={committee.id} chamfer="md">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-mono-sm text-on-surface-muted">{thesis?.code ?? committee.thesisId}</span>
                      <MasarBadge tone={committee.form17Status === 'approved' ? 'available' : 'near-cap'}>{committee.form17Status === 'approved' ? 'معتمدة' : 'مسودة'}</MasarBadge>
                      <MasarBadge tone={committee.externalExaminerStatus === 'submitted' ? 'available' : 'info'}>الممتحن الخارجي: {EXAMINER_STATUS_LABELS[committee.externalExaminerStatus] ?? committee.externalExaminerStatus}</MasarBadge>
                    </div>
                    <h3 className="text-title-sm text-on-surface">{thesis?.title ?? 'رسالة ماجستير'}</h3>
                    <p className="text-body-sm text-on-surface-muted">الرئيس: {chair?.fullName ?? committee.chairId} · الداخلي: {internal?.fullName ?? committee.internalExaminerId}</p>
                    <p className="text-body-sm text-on-surface">الخارجي: <span className="font-medium">{committee.externalExaminerName}</span> ({committee.externalExaminerUniversity})</p>
                    {committee.approvedAt && <p className="text-label-sm text-on-surface-muted">تاريخ الاعتماد: {formatArabicDate(committee.approvedAt)}</p>}
                  </div>
                  {isCoordinator && committee.externalExaminerToken && (
                    <Link to={`/external/examiner/${committee.externalExaminerToken}`} className="shrink-0">
                      <MasarButton variant="secondary" size="sm" leadingIcon={<ShieldCheck className="h-4 w-4" strokeWidth={1.6} />} trailingIcon={<ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} />}>بوابة الممتحن الخارجي</MasarButton>
                    </Link>
                  )}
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
