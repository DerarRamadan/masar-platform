import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CheckCircle2, Save, Sliders } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarForm, MasarInput, MasarNotice, MasarNumericInput, MasarPageHeader } from '@/components/masar';
import { updateSystemSettingsInputSchema } from '@/domain/validation';
import { useSystemSettings, useUpdateSystemSettings } from '@/hooks/queries/useMasarQueries';
import { applyApiErrorsToForm } from '@/lib/apiErrors';

interface SettingsFormValues {
  activeSemester: string;
  nationalSupervisionCap: number;
  blindReviewWindowDays: number;
  matchingWeights: { w1: number; w2: number; w3: number };
  pdfHeaderUniversity: string;
  pdfHeaderFaculty: string;
  pdfHeaderDepartment: string;
}

const DEFAULT_VALUES: SettingsFormValues = {
  activeSemester: 'خريف 2026 / 2027',
  nationalSupervisionCap: 7,
  blindReviewWindowDays: 30,
  matchingWeights: { w1: 45, w2: 35, w3: 20 },
  pdfHeaderUniversity: '',
  pdfHeaderFaculty: '',
  pdfHeaderDepartment: '',
};

export function SystemSettingsPage() {
  const { data: settings, isPending } = useSystemSettings();
  const updateSettings = useUpdateSystemSettings();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const { control, register, handleSubmit, reset, watch, setError, formState: { errors } } = useForm<SettingsFormValues>({
    resolver: zodResolver(updateSystemSettingsInputSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!settings) return;
    reset({
      activeSemester: settings.activeSemester,
      nationalSupervisionCap: settings.nationalSupervisionCap,
      blindReviewWindowDays: settings.blindReviewWindowDays,
      matchingWeights: {
        w1: Math.round(settings.matchingWeights.w1 * 100),
        w2: Math.round(settings.matchingWeights.w2 * 100),
        w3: Math.round(settings.matchingWeights.w3 * 100),
      },
      pdfHeaderUniversity: settings.pdfHeaderUniversity,
      pdfHeaderFaculty: settings.pdfHeaderFaculty,
      pdfHeaderDepartment: settings.pdfHeaderDepartment,
    });
  }, [settings, reset]);

  if (isPending || !settings) {
    return <MasarCard chamfer="md"><p className="py-10 text-center text-body-sm text-on-surface-muted">جاري تحميل الثوابت الأكاديمية...</p></MasarCard>;
  }

  const watched = watch();
  const weightsSum = watched.matchingWeights.w1 + watched.matchingWeights.w2 + watched.matchingWeights.w3;

  const onValidSubmit = async (vals: SettingsFormValues) => {
    setFeedback(null);
    setGlobalError(null);
    try {
      await updateSettings.mutateAsync({
        ...vals,
        matchingWeights: { w1: vals.matchingWeights.w1 / 100, w2: vals.matchingWeights.w2 / 100, w3: vals.matchingWeights.w3 / 100 },
      });
      setFeedback('تم حفظ الثوابت الأكاديمية وترويسة النماذج الرسمية في قاعدة البيانات بنجاح.');
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader eyebrow="مساحة العمل 5 · الإدارة" title="الثوابت الأكاديمية وإعدادات النظام" subtitle="ضبط الفصل النشط، السقف الوطني للإشراف، مهلة نموذج 23، أوزان المطابقة الذكية، وترويسة PDF الرسمية" />

      <MasarForm onSubmit={handleSubmit(onValidSubmit)} showRequiredLegend errorCount={Object.keys(errors).length} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard chamfer="lg" innerClassName="space-y-4" className="lg:col-span-6">
          <div className="flex items-center justify-between border-b border-divider pb-3">
            <h2 className="font-headline text-headline-md text-on-surface">الضوابط الأكاديمية واللوائح</h2>
            <MasarBadge tone="info">لائحة الدراسات العليا</MasarBadge>
          </div>
          <MasarInput label="الفصل الدراسي النشط" required error={errors.activeSemester?.message} {...register('activeSemester')} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller control={control} name="nationalSupervisionCap" render={({ field }) => <MasarNumericInput label="السقف الوطني للإشراف" required value={field.value} onChange={field.onChange} min={1} max={15} suffix="طالب" error={errors.nationalSupervisionCap?.message} />} />
            <Controller control={control} name="blindReviewWindowDays" render={({ field }) => <MasarNumericInput label="مهلة التقييم السري (نموذج 23)" required value={field.value} onChange={field.onChange} min={7} max={90} suffix="يوم" error={errors.blindReviewWindowDays?.message} />} />
          </div>
          <div className="space-y-3 border-t border-divider pt-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-label-md font-semibold text-on-surface"><Sliders className="h-4 w-4 text-primary" strokeWidth={1.6} />أوزان خوارزمية المطابقة الذكية</span>
              <MasarBadge tone={weightsSum === 100 ? 'available' : 'full-cap'}>المجموع: {weightsSum}%</MasarBadge>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Controller control={control} name="matchingWeights.w1" render={({ field }) => <MasarNumericInput label="تشابه النصوص w1" value={field.value} onChange={field.onChange} min={0} max={100} suffix="%" error={errors.matchingWeights?.w1?.message} />} />
              <Controller control={control} name="matchingWeights.w2" render={({ field }) => <MasarNumericInput label="تفضيل الطالب w2" value={field.value} onChange={field.onChange} min={0} max={100} suffix="%" error={errors.matchingWeights?.w2?.message} />} />
              <Controller control={control} name="matchingWeights.w3" render={({ field }) => <MasarNumericInput label="توازن النصاب w3" value={field.value} onChange={field.onChange} min={0} max={100} suffix="%" error={errors.matchingWeights?.w3?.message} />} />
            </div>
            {errors.matchingWeights?.message && <MasarNotice tone="full-cap">{errors.matchingWeights.message}</MasarNotice>}
          </div>
        </MasarCard>

        <MasarCard chamfer="lg" innerClassName="space-y-4" className="lg:col-span-6">
          <div className="flex items-center justify-between border-b border-divider pb-3">
            <h2 className="font-headline text-headline-md text-on-surface">ترويسة النماذج الرسمية (PDF)</h2>
            <MasarBadge tone="neutral">جامعة الزاوية</MasarBadge>
          </div>
          <MasarInput label="ترويسة الجامعة" required error={errors.pdfHeaderUniversity?.message} {...register('pdfHeaderUniversity')} />
          <MasarInput label="الكلية" required error={errors.pdfHeaderFaculty?.message} {...register('pdfHeaderFaculty')} />
          <MasarInput label="القسم العلمي" required error={errors.pdfHeaderDepartment?.message} {...register('pdfHeaderDepartment')} />
          <MasarCard chamfer="md" innerClassName="bg-surface-subtle text-center space-y-1">
            <p className="font-headline text-headline-md text-primary">{watched.pdfHeaderUniversity}</p>
            <p className="text-body-sm font-medium text-on-surface">{watched.pdfHeaderFaculty} — {watched.pdfHeaderDepartment}</p>
            <p className="font-mono text-label-sm text-on-surface-muted tabular-nums">{watched.activeSemester}</p>
          </MasarCard>
          {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}
          {feedback && <MasarNotice tone="available" icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />}>{feedback}</MasarNotice>}
          <MasarButton type="submit" disabled={updateSettings.isPending} leadingIcon={<Save className="h-4 w-4" strokeWidth={1.6} />}>
            {updateSettings.isPending ? 'جاري الحفظ...' : 'اعتماد وحفظ الإعدادات'}
          </MasarButton>
        </MasarCard>
      </MasarForm>
    </div>
  );
}

export default SystemSettingsPage;
