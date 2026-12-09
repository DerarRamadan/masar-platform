import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { ArrowRight, BookOpen, Building2, Mail, MessageCircle, Phone, Save } from 'lucide-react';
import {
  ChamferedTagInput, MasarBadge, MasarButton, MasarCard, MasarForm, MasarInlineTags,
  MasarNotice, MasarNumericInput, MasarPageHeader, MasarQuotaBar,
} from '@/components/masar';
import { getFacultyRemainingCapacity, getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import { THESIS_STAGE_LABELS } from '@/domain/schemas';
import { updateExternalQuotaInputSchema } from '@/domain/validation';
import { useFacultyProfile, useStudentsList, useThesesList, useUpdateExternalQuota } from '@/hooks/queries/useMasarQueries';
import { applyApiErrorsToForm } from '@/lib/apiErrors';
import { buildWhatsAppUrl, getArabicMonogram } from '@/lib/utils';

import { useUiStore } from '@/stores/useUiStore';

interface ExternalQuotaForm { externalActiveCount: number; externalUniversities: string[]; }

export function FacultyProfilePage() {
  const { id } = useParams<{ id: string }>();
  const demoRole = useUiStore((s) => s.demoRole);
  const activeUserId = useUiStore((s) => s.activeUserId);
  const canEditQuota = demoRole === 'coordinator' || (demoRole === 'faculty' && activeUserId === id);
  const { data: faculty, isLoading } = useFacultyProfile(id);
  const { data: theses = [] } = useThesesList();
  const { data: students = [] } = useStudentsList();
  const updateExternalQuota = useUpdateExternalQuota();

  const [universities, setUniversities] = useState<string[]>([]);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const { control, handleSubmit, reset, setError, formState: { errors } } = useForm<ExternalQuotaForm>({
    resolver: zodResolver(updateExternalQuotaInputSchema),
    defaultValues: { externalActiveCount: 0, externalUniversities: [] },
  });

  useEffect(() => {
    if (!faculty) return;
    reset({ externalActiveCount: faculty.externalActiveCount, externalUniversities: faculty.externalUniversities });
    setUniversities(faculty.externalUniversities);
    setGlobalError(null);
    setSavedNotice(false);
  }, [faculty, reset]);

  const studentNameById = useMemo(() => new Map(students.map((s) => [s.id, s.fullName])), [students]);
  const supervisees = useMemo(() => (faculty ? theses.filter((t) => t.supervisorId === faculty.id || t.coSupervisorId === faculty.id) : []), [theses, faculty]);

  if (isLoading) return <MasarCard><p className="text-body-md text-on-surface-muted">جاري تحميل ملف عضو هيئة التدريس...</p></MasarCard>;
  if (!faculty) {
    return (
      <MasarCard innerClassName="space-y-4">
        <p className="text-body-md font-medium text-on-surface">لم يتم العثور على ملف عضو هيئة التدريس المطلوب.</p>
        <Link to="/faculty/directory" className="inline-flex items-center gap-1.5 text-body-sm font-medium text-primary hover:underline">
          <ArrowRight className="h-4 w-4" strokeWidth={1.6} /><span>العودة إلى دليل هيئة التدريس</span>
        </Link>
      </MasarCard>
    );
  }

  const totalLoad = getFacultyTotalLoad(faculty);
  const remaining = getFacultyRemainingCapacity(faculty);
  const maxExternalAllowed = Math.max(0, NATIONAL_SUPERVISION_CAP - faculty.localActiveCount);
  const quotaTone = totalLoad >= NATIONAL_SUPERVISION_CAP ? 'full-cap' : totalLoad === NATIONAL_SUPERVISION_CAP - 1 ? 'near-cap' : 'available';

  const onValidSubmit = async (vals: ExternalQuotaForm) => {
    setSavedNotice(false);
    setGlobalError(null);
    try {
      await updateExternalQuota.mutateAsync({ facultyId: faculty.id, externalActiveCount: vals.externalActiveCount, externalUniversities: universities });
      setSavedNotice(true);
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="ملف عضو هيئة التدريس والنصاب الوطني" title={faculty.fullName} subtitle={`${faculty.rank} — ${faculty.department}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/faculty/directory"><MasarButton variant="secondary" size="sm" leadingIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.6} />}>الدليل</MasarButton></Link>
            <a href={buildWhatsAppUrl(faculty.phone, `السلام عليكم ${faculty.fullName}، تواصل من منصة مسار بخصوص الإشراف الأكاديمي.`)} target="_blank" rel="noopener noreferrer">
              <MasarButton variant="whatsapp" size="sm" leadingIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.6} />}>تواصل عبر واتساب</MasarButton>
            </a>
          </div>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <MasarCard className="lg:col-span-2">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[3px] bg-primary/10 font-title text-headline-md font-bold text-primary">{getArabicMonogram(faculty.fullName)}</span>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <MasarBadge tone={quotaTone}>{remaining > 0 ? `متبقٍ ${remaining} مقاعد للإشراف` : 'مكتمل السقف الوطني 7/7'}</MasarBadge>
                  <MasarInlineTags items={faculty.specializations} />
                </div>
                <div className="flex flex-wrap gap-4 text-body-sm text-on-surface-muted">
                  <span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4" strokeWidth={1.6} />{faculty.email}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums"><Phone className="h-4 w-4" strokeWidth={1.6} /><span dir="ltr">{faculty.phone}</span></span>
                </div>
              </div>
            </div>
            <MasarQuotaBar localCount={faculty.localActiveCount} externalCount={faculty.externalActiveCount} showLegend />
          </div>
        </MasarCard>
        {canEditQuota && (
          <MasarCard>
            <MasarForm onSubmit={handleSubmit(onValidSubmit)} showRequiredLegend errorCount={Object.keys(errors).length} className="space-y-4">
              <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" strokeWidth={1.6} /><h2 className="font-title text-title-md font-semibold text-on-surface">إقرار الإشراف الخارجي</h2></div>
              <Controller control={control} name="externalActiveCount" render={({ field }) => <MasarNumericInput label="عدد طلاب الإشراف بالجامعات الأخرى" required value={field.value} onChange={field.onChange} min={0} max={maxExternalAllowed} suffix="طلاب" hint={`الحد الأقصى المسموح خارجياً: ${maxExternalAllowed} (السقف الوطني 7/7)`} error={errors.externalActiveCount?.message} />} />
              <ChamferedTagInput label="الجامعات الليبية الأخرى" value={universities} onChange={setUniversities} maxTags={6} placeholder="أضف اسم الجامعة ثم اضغط Enter" />
              {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}
              {savedNotice && <MasarNotice tone="available">تم تحديث إقرار النصاب الخارجي بنجاح.</MasarNotice>}
              <MasarButton type="submit" fullWidth disabled={updateExternalQuota.isPending} leadingIcon={<Save className="h-4 w-4" strokeWidth={1.6} />}>حفظ إقرار النصاب</MasarButton>
            </MasarForm>
          </MasarCard>
        )}
      </div>
      <MasarCard>
        <div className="space-y-4">
          <div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" strokeWidth={1.6} /><h2 className="font-title text-title-md font-semibold text-on-surface">الرسائل قيد الإشراف ({supervisees.length})</h2></div>
          {supervisees.length === 0 ? <p className="text-body-sm text-on-surface-muted">لا توجد رسائل مسجلة حالياً تحت إشراف هذا العضو.</p> : (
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
