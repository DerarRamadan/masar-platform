import { useState } from 'react';
import { Printer } from 'lucide-react';
import {
  MasarButton,
  MasarCard,
  MasarOfficialFormSheet,
  MasarPageHeader,
  MasarSelect,
  OFFICIAL_FORM_TEMPLATES,
  type PrintableFormId,
  type SelectOption,
} from '@/components/masar';
import {
  useBlindReviewsList,
  useCommittees,
  useFacultyList,
  useForm19List,
  useStudentDetail,
  useStudentsList,
  useThesesList,
} from '@/hooks/queries/useMasarQueries';
import { useUiStore } from '@/stores/useUiStore';

const FORM_OPTIONS: SelectOption[] = (Object.keys(OFFICIAL_FORM_TEMPLATES) as PrintableFormId[]).map((id) => ({
  value: id,
  label: `${OFFICIAL_FORM_TEMPLATES[id].code} — ${OFFICIAL_FORM_TEMPLATES[id].titleAr}`,
}));

export function OfficialFormsCenterPage() {
  const demoRole = useUiStore((s) => s.demoRole);
  const activeStudentId = useUiStore((s) => s.activeStudentId);
  const { data: theses = [] } = useThesesList();
  const { data: students = [] } = useStudentsList();
  const { data: selfStudent } = useStudentDetail(demoRole === 'student' ? activeStudentId : undefined);
  const { data: faculty = [] } = useFacultyList();
  const { data: blindReviews = [] } = useBlindReviewsList();
  const { data: committees = [] } = useCommittees();
  const { data: form19List = [] } = useForm19List();
  const [selectedThesisId, setSelectedThesisId] = useState('');
  const [selectedForm, setSelectedForm] = useState<PrintableFormId>('form13');

  const activeThesis = theses.find((t) => t.id === selectedThesisId) ?? theses[0] ?? null;
  const student = activeThesis
    ? (demoRole === 'student' ? (selfStudent ?? null) : (students.find((s) => s.id === activeThesis.studentId) ?? null))
    : null;
  const supervisor = activeThesis?.supervisorId ? faculty.find((f) => f.id === activeThesis.supervisorId) ?? null : null;
  const blindReview = activeThesis ? blindReviews.find((b) => b.thesisId === activeThesis.id) ?? null : null;
  const committee = activeThesis ? committees.find((c) => c.thesisId === activeThesis.id) ?? null : null;
  const form19Entries = activeThesis ? form19List.filter((f) => f.thesisId === activeThesis.id) : [];
  const thesisOptions: SelectOption[] = theses.map((t) => ({ value: t.id, label: `${t.code} — ${t.title}` }));

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <MasarPageHeader
          eyebrow="مركز النماذج الرسمية المعتمدة"
          title="معاينة وتصدير النماذج الرسمية (PDF)"
          subtitle="تجديد قيد مرحلة إعداد الرسالة (نموذج 3)، اعتماد خطة البحث وتسمية المشرف الأول والثاني (نموذج 13)، ونماذج 10 و12 و17 و19 و21 و23 و25."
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
          <MasarSelect
            label="اختيار الرسالة العلمية"
            value={activeThesis?.id ?? ''}
            onChange={setSelectedThesisId}
            options={thesisOptions}
            placeholder="اختر رسالة للمعاينة..."
          />
          <MasarSelect
            label="نوع النموذج الرسمي"
            value={selectedForm}
            onChange={(val) => setSelectedForm(val as PrintableFormId)}
            options={FORM_OPTIONS}
          />
        </div>
      </MasarCard>

      {activeThesis ? (
        <MasarOfficialFormSheet
          formId={selectedForm}
          thesis={activeThesis}
          student={student}
          supervisor={supervisor}
          blindReview={blindReview}
          committee={committee}
          form19Entries={form19Entries}
        />
      ) : (
        <MasarCard>
          <p className="text-body-md text-on-surface-muted">لا توجد رسائل متاحة للمعاينة حالياً.</p>
        </MasarCard>
      )}
    </div>
  );
}

export default OfficialFormsCenterPage;
