import { useEffect, useState } from 'react';
import { CheckCircle2, Save, Sliders } from 'lucide-react';
import {
  MasarBadge,
  MasarButton,
  MasarCard,
  MasarInput,
  MasarNumericInput,
  MasarPageHeader,
} from '@/components/masar';
import { useSystemSettings, useUpdateSystemSettings } from '@/hooks/queries/useMasarQueries';

export function SystemSettingsPage() {
  const { data: settings, isPending } = useSystemSettings();
  const updateSettings = useUpdateSystemSettings();

  const [activeSemester, setActiveSemester] = useState('خريف 2026 / 2027');
  const [nationalCap, setNationalCap] = useState(7);
  const [blindWindowDays, setBlindWindowDays] = useState(30);
  const [w1Pct, setW1Pct] = useState(45);
  const [w2Pct, setW2Pct] = useState(35);
  const [w3Pct, setW3Pct] = useState(20);
  const [pdfUni, setPdfUni] = useState('');
  const [pdfFaculty, setPdfFaculty] = useState('');
  const [pdfDept, setPdfDept] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setActiveSemester(settings.activeSemester);
    setNationalCap(settings.nationalSupervisionCap);
    setBlindWindowDays(settings.blindReviewWindowDays);
    setW1Pct(Math.round(settings.matchingWeights.w1 * 100));
    setW2Pct(Math.round(settings.matchingWeights.w2 * 100));
    setW3Pct(Math.round(settings.matchingWeights.w3 * 100));
    setPdfUni(settings.pdfHeaderUniversity);
    setPdfFaculty(settings.pdfHeaderFaculty);
    setPdfDept(settings.pdfHeaderDepartment);
  }, [settings]);

  if (isPending || !settings) {
    return <MasarCard chamfer="md"><p className="py-10 text-center text-body-sm text-on-surface-muted">جاري تحميل الثوابت الأكاديمية...</p></MasarCard>;
  }

  const weightsSum = w1Pct + w2Pct + w3Pct;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    if (weightsSum !== 100) {
      setErrorMsg(`مجموع أوزان المطابقة الذكية (w1 + w2 + w3) يجب أن يساوي 100% (الحالي ${weightsSum}%).`);
      return;
    }
    updateSettings.mutate(
      {
        activeSemester: activeSemester.trim(),
        nationalSupervisionCap: nationalCap,
        blindReviewWindowDays: blindWindowDays,
        matchingWeights: { w1: w1Pct / 100, w2: w2Pct / 100, w3: w3Pct / 100 },
        pdfHeaderUniversity: pdfUni.trim(),
        pdfHeaderFaculty: pdfFaculty.trim(),
        pdfHeaderDepartment: pdfDept.trim(),
      },
      {
        onSuccess: () => setFeedback('تم حفظ الثوابت الأكاديمية وترويسة النماذج الرسمية بنجاح.'),
        onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.'),
      },
    );
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="مساحة العمل 5 · الإدارة"
        title="الثوابت الأكاديمية وإعدادات النظام"
        subtitle="ضبط الفصل النشط، السقف الوطني للإشراف، مهلة نموذج 23، أوزان المطابقة الذكية، وترويسة PDF الرسمية"
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard chamfer="lg" className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-divider pb-3">
            <h2 className="font-headline text-headline-md text-on-surface">الضوابط الأكاديمية واللوائح</h2>
            <MasarBadge tone="info">لائحة الدراسات العليا</MasarBadge>
          </div>
          <MasarInput label="الفصل الدراسي النشط" value={activeSemester} onChange={(e) => setActiveSemester(e.target.value)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <MasarNumericInput label="السقف الوطني للإشراف" value={nationalCap} onChange={setNationalCap} min={1} max={15} suffix="طالب" />
            <MasarNumericInput label="مهلة التقييم السري (نموذج 23)" value={blindWindowDays} onChange={setBlindWindowDays} min={7} max={90} suffix="يوم" />
          </div>
          <div className="border-t border-divider pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-label-md font-semibold text-on-surface"><Sliders className="h-4 w-4 text-primary" strokeWidth={1.6} />أوزان خوارزمية المطابقة الذكية</span>
              <MasarBadge tone={weightsSum === 100 ? 'available' : 'full-cap'}>المجموع: {weightsSum}%</MasarBadge>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MasarNumericInput label="تشابه النصوص w1" value={w1Pct} onChange={setW1Pct} min={0} max={100} suffix="%" />
              <MasarNumericInput label="تضمين دلالي w2" value={w2Pct} onChange={setW2Pct} min={0} max={100} suffix="%" />
              <MasarNumericInput label="توازن النصاب w3" value={w3Pct} onChange={setW3Pct} min={0} max={100} suffix="%" />
            </div>
          </div>
        </MasarCard>

        <MasarCard chamfer="lg" className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-divider pb-3">
            <h2 className="font-headline text-headline-md text-on-surface">ترويسة النماذج الرسمية (PDF)</h2>
            <MasarBadge tone="neutral">جامعة الزاوية</MasarBadge>
          </div>
          <MasarInput label="ترويسة الجامعة" value={pdfUni} onChange={(e) => setPdfUni(e.target.value)} />
          <MasarInput label="الكلية" value={pdfFaculty} onChange={(e) => setPdfFaculty(e.target.value)} />
          <MasarInput label="القسم العلمي" value={pdfDept} onChange={(e) => setPdfDept(e.target.value)} />
          <div className="border border-border bg-surface-subtle p-4 masar-chamfer-sm text-center space-y-1">
            <p className="font-headline text-headline-md text-primary">{pdfUni}</p>
            <p className="text-body-sm font-medium text-on-surface">{pdfFaculty} — {pdfDept}</p>
            <p className="font-mono text-label-sm text-on-surface-muted tabular-nums">{activeSemester}</p>
          </div>
          {errorMsg && <p className="text-body-sm font-medium text-status-full-cap">{errorMsg}</p>}
          {feedback && <p className="inline-flex items-center gap-1.5 text-body-sm font-medium text-status-available"><CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />{feedback}</p>}
          <MasarButton type="submit" disabled={updateSettings.isPending || weightsSum !== 100} leadingIcon={<Save className="h-4 w-4" strokeWidth={1.6} />}>
            {updateSettings.isPending ? 'جاري الحفظ...' : 'اعتماد وحفظ الإعدادات'}
          </MasarButton>
        </MasarCard>
      </form>
    </div>
  );
}

export default SystemSettingsPage;
