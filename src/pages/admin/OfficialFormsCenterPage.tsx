import { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import {
  MasarBadge,
  MasarButton,
  MasarCard,
  MasarPageHeader,
  MasarSelect,
  type SelectOption,
} from '@/components/masar';
import { THESIS_STAGE_LABELS } from '@/domain/schemas';
import { useFacultyList, useStudentsList, useThesesList } from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

type PrintableFormId = 'form3' | 'form12' | 'form13' | 'form17' | 'form21' | 'form25';

const FORM_TEMPLATES: Record<PrintableFormId, { code: string; titleAr: string; titleEn: string; summary: string }> = {
  form3: { code: 'نموذج 3', titleAr: 'تجديد قيد مرحلة إعداد الرسالة', titleEn: 'Form 3 — Thesis Registration Renewal Checklist', summary: 'قائمة التحقق الفصلية لتجديد قيد الطالب في مرحلة إعداد الرسالة ومراجعة استيفاء متطلبات القسم.' },
  form12: { code: 'نموذج 12', titleAr: 'إقرار السقف الوطني للإشراف (7/7)', titleEn: 'Form 12 — National Supervision Cap Declaration', summary: 'تأكيد التزام عضو هيئة التدريس بالسقف الوطني الأقصى (7 رسائل محلياً وخارجياً).' },
  form13: { code: 'نموذج 13', titleAr: 'اعتماد خطة البحث وتسمية المشرف الأول والثاني', titleEn: 'Form 13 — Research Proposal & Supervisor Assignment', summary: 'اعتماد خطة البحث وتسمية المشرف الأول والثاني وفق السقف الوطني 7/7 وبدء المتابعة الدورية (نموذج 10).' },
  form17: { code: 'نموذج 17', titleAr: 'قرار تشكيل لجنة المناقشة والحكم', titleEn: 'Form 17 — Defense Committee Formation', summary: 'اعتماد رئيس اللجنة والممتحن الداخلي والممتحن الخارجي لإجراء المناقشة العلنية.' },
  form21: { code: 'نموذج 21', titleAr: 'محضر إجازة الرسالة وتوصية منح الدرجة', titleEn: 'Form 21 — Defense Approval & Degree Grant', summary: 'توصية لجنة الحكم بإجازة الرسالة ومنح درجة الماجستير بعد استيفاء التعديلات.' },
  form25: { code: 'نموذج 25', titleAr: 'إخلاء الطرف واعتماد النسخة النهائية', titleEn: 'Form 25 — Final Clearance & Archive', summary: 'تسليم النسخ المعتمدة ورقياً وإلكترونياً واستيفاء كافة التعديلات الشكلية والعلمية.' },
};

const FORM_OPTIONS: SelectOption[] = (Object.keys(FORM_TEMPLATES) as PrintableFormId[]).map((id) => ({
  value: id,
  label: `${FORM_TEMPLATES[id].code} — ${FORM_TEMPLATES[id].titleAr}`,
}));

const SIGNATURES = ['توقيع الطالب', 'توقيع المشرف العلمي', 'منسق الدراسات العليا', 'عميد كلية تقنية المعلومات'];

export function OfficialFormsCenterPage() {
  const { data: theses = [] } = useThesesList();
  const { data: students = [] } = useStudentsList();
  const { data: faculty = [] } = useFacultyList();
  const [selectedThesisId, setSelectedThesisId] = useState('');
  const [selectedForm, setSelectedForm] = useState<PrintableFormId>('form13');

  const activeThesis = theses.find((t) => t.id === selectedThesisId) ?? theses[0] ?? null;
  const student = activeThesis ? students.find((s) => s.id === activeThesis.studentId) ?? null : null;
  const supervisor = activeThesis?.supervisorId ? faculty.find((f) => f.id === activeThesis.supervisorId) ?? null : null;
  const template = FORM_TEMPLATES[selectedForm];
  const thesisOptions: SelectOption[] = theses.map((t) => ({ value: t.id, label: `${t.code} — ${t.title}` }));

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <MasarPageHeader
          eyebrow="مركز النماذج الرسمية المعتمدة"
          title="معاينة وتصدير النماذج الرسمية (PDF)"
          subtitle="إصدار ومعاينة النماذج الأكاديمية الستة المعتمدة بكلية تقنية المعلومات — جامعة الزاوية (3، 12، 13، 17، 21، 25)."
          actions={
            <MasarButton
              variant="primary"
              onClick={() => window.print()}
              disabled={!activeThesis}
              leadingIcon={<Printer className="h-4 w-4" strokeWidth={1.6} />}
            >
              طباعة / تصدير PDF
            </MasarButton>
          }
        />
      </div>

      <MasarCard className="print:hidden">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <MasarSelect label="اختيار الرسالة العلمية" value={activeThesis?.id ?? ''} onChange={setSelectedThesisId} options={thesisOptions} placeholder="اختر رسالة للمعاينة..." />
          <MasarSelect label="نوع النموذج الرسمي" value={selectedForm} onChange={(val) => setSelectedForm(val as PrintableFormId)} options={FORM_OPTIONS} />
        </div>
      </MasarCard>

      {activeThesis ? (
        <MasarCard chamfer="lg" innerClassName="p-6 sm:p-8 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
            <div className="space-y-1 text-start">
              <p className="font-headline text-title-lg font-bold text-primary">جامعة الزاوية</p>
              <p className="text-body-sm font-medium text-on-surface">كلية تقنية المعلومات · مكتب الدراسات العليا</p>
            </div>
            <img src="/logos/zu-logo.png" alt="شعار جامعة الزاوية" className="h-16 w-16 object-contain" />
            <div className="space-y-1 text-end">
              <p className="font-headline text-title-sm font-semibold text-primary">University of Zawia</p>
              <p className="text-label-md text-on-surface-muted">Faculty of Information Technology</p>
            </div>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface-subtle px-4 py-3 masar-chamfer-sm">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-primary" strokeWidth={1.6} />
              <div>
                <h2 className="font-headline text-title-md font-bold text-on-surface">{template.titleAr}</h2>
                <p className="text-label-sm text-on-surface-muted">{template.titleEn}</p>
              </div>
            </div>
            <MasarBadge tone="info">{template.code}</MasarBadge>
          </div>

          <dl className="grid grid-cols-1 gap-4 border border-border p-4 sm:grid-cols-2 masar-chamfer-sm">
            <div>
              <dt className="text-label-sm text-on-surface-muted">رمز الرسالة</dt>
              <dd className="font-mono text-body-md font-semibold text-on-surface tabular-nums">{activeThesis.code}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-muted">تاريخ الإصدار</dt>
              <dd className="text-body-md text-on-surface tabular-nums">{formatArabicDate(new Date().toISOString())}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-label-sm text-on-surface-muted">عنوان الرسالة</dt>
              <dd className="text-title-sm font-semibold text-on-surface">{activeThesis.title}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-muted">اسم الطالب ورقم القيد</dt>
              <dd className="text-body-md text-on-surface">{student ? `${student.fullName} (${student.registrationNumber})` : '—'}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-muted">المشرف العلمي</dt>
              <dd className="text-body-md text-on-surface">{supervisor ? `${supervisor.rank} ${supervisor.fullName}` : 'لم يُعيّن بعد'}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-muted">المرحلة الحالية</dt>
              <dd className="text-body-md text-on-surface">{THESIS_STAGE_LABELS[activeThesis.stage]}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-muted">التخصص / المسار</dt>
              <dd className="text-body-md text-on-surface">{student?.track ?? 'هندسة البرمجيات'}</dd>
            </div>
          </dl>

          <p className="text-body-md leading-relaxed text-on-surface">{template.summary}</p>

          <div className="grid grid-cols-2 gap-6 border-t border-divider pt-8 sm:grid-cols-4">
            {SIGNATURES.map((label) => (
              <div key={label} className="space-y-8 text-center">
                <p className="text-label-md font-semibold text-on-surface">{label}</p>
                <div className="border-b border-dashed border-input-border" />
              </div>
            ))}
          </div>
        </MasarCard>
      ) : (
        <MasarCard>
          <p className="text-body-md text-on-surface-muted">لا توجد رسائل متاحة للمعاينة حالياً.</p>
        </MasarCard>
      )}
    </div>
  );
}

export default OfficialFormsCenterPage;
