import { FileText } from 'lucide-react';
import {
  BLIND_REVIEW_RECOMMENDATION_LABELS,
  FORM10_DECISION_LABELS,
  THESIS_STAGE_LABELS,
  type DefenseCommittee,
  type FacultyMember,
  type Form19Availability,
  type Form23BlindReview,
  type Student,
  type Thesis,
} from '@/domain/schemas';
import { formatArabicDate } from '@/lib/utils';
import { MasarBadge, MasarCard } from './MasarPrimitives';

export type PrintableFormId =
  | 'form3'
  | 'form10'
  | 'form12'
  | 'form13'
  | 'form17'
  | 'form19'
  | 'form21'
  | 'form23'
  | 'form25';

export const OFFICIAL_FORM_TEMPLATES: Record<
  PrintableFormId,
  { code: string; titleAr: string; titleEn: string; summary: string }
> = {
  form3: {
    code: 'نموذج 3',
    titleAr: 'تجديد قيد مرحلة إعداد الرسالة',
    titleEn: 'Form 3 — Thesis Registration Renewal Checklist',
    summary: 'قائمة التحقق الفصلية لتجديد قيد الطالب في مرحلة إعداد الرسالة ومراجعة استيفاء متطلبات القسم.',
  },
  form10: {
    code: 'نموذج 10',
    titleAr: 'تقرير المتابعة الدورية الفصلي',
    titleEn: 'Form 10 — Periodic Academic Progress Report',
    summary: 'التقييم الدوري الفصلي لتقدم طالب الدراسات العليا وفق معايير المنهجية، التنفيذ، والالتزام بالجدول الزمني.',
  },
  form12: {
    code: 'نموذج 12',
    titleAr: 'إقرار السقف الوطني للإشراف (7/7)',
    titleEn: 'Form 12 — National Supervision Cap Declaration',
    summary: 'تأكيد التزام عضو هيئة التدريس بالسقف الوطني الأقصى (7 رسائل محلياً وخارجياً).',
  },
  form13: {
    code: 'نموذج 13',
    titleAr: 'اعتماد خطة البحث وتسمية المشرف الأول والثاني',
    titleEn: 'Form 13 — Research Proposal & Supervisor Assignment',
    summary: 'اعتماد خطة البحث وتسمية المشرف الأول والثاني وفق السقف الوطني 7/7 وبدء المتابعة الدورية (نموذج 10).',
  },
  form17: {
    code: 'نموذج 17',
    titleAr: 'قرار تشكيل لجنة المناقشة والحكم',
    titleEn: 'Form 17 — Defense Committee Formation',
    summary: 'اعتماد رئيس اللجنة والممتحن الداخلي والممتحن الخارجي لإجراء المناقشة العلنية.',
  },
  form19: {
    code: 'نموذج 19',
    titleAr: 'استمارة تفضيلات مواعيد المناقشة',
    titleEn: 'Form 19 — Defense Availability & Date Preferences',
    summary: 'تحديد المواعيد الثلاثة المفضلة لأعضاء لجنة المناقشة والممتحن الخارجي لتغذية خوارزمية الجدولة.',
  },
  form21: {
    code: 'نموذج 21',
    titleAr: 'محضر إجازة الرسالة وتوصية منح الدرجة',
    titleEn: 'Form 21 — Defense Approval & Degree Grant',
    summary: 'توصية لجنة الحكم بإجازة الرسالة ومنح درجة الماجستير بعد استيفاء التعديلات.',
  },
  form23: {
    code: 'نموذج 23',
    titleAr: 'تقرير التحكيم السري المجهول الهوية',
    titleEn: 'Form 23 — Confidential Double-Blind Review Report',
    summary: 'تقرير التحكيم العلمي السري للرسالة خلال مهلة 30 يوماً مع حجب تام لهوية الطالب والمشرف.',
  },
  form25: {
    code: 'نموذج 25',
    titleAr: 'إخلاء الطرف واعتماد النسخة النهائية',
    titleEn: 'Form 25 — Final Clearance & Archive',
    summary: 'تسليم النسخ المعتمدة ورقياً وإلكترونياً واستيفاء كافة التعديلات الشكلية والعلمية.',
  },
};

export interface MasarOfficialFormSheetProps {
  formId: PrintableFormId;
  thesis: Thesis;
  student: Student | null;
  supervisor: FacultyMember | null;
  blindReview: Form23BlindReview | null;
  committee: DefenseCommittee | null;
  form19Entries: Form19Availability[];
}

export function MasarOfficialFormSheet({
  formId,
  thesis,
  student,
  supervisor,
  blindReview,
  committee,
  form19Entries,
}: MasarOfficialFormSheetProps) {
  const template = OFFICIAL_FORM_TEMPLATES[formId];
  const isBlindForm23 = formId === 'form23';
  const signatures = isBlindForm23
    ? ['توقيع المقيم السري (مجهول الهوية)', 'منسق الدراسات العليا']
    : ['توقيع الطالب', 'توقيع المشرف العلمي', 'منسق الدراسات العليا', 'عميد كلية تقنية المعلومات'];

  return (
    <MasarCard chamfer="lg" innerClassName="p-6 sm:p-8 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1 text-start">
          <p className="font-headline text-headline-md text-primary">جامعة الزاوية</p>
          <p className="text-body-sm font-medium text-on-surface">كلية تقنية المعلومات · مكتب الدراسات العليا</p>
        </div>
        <img src="/logos/zu-logo.png" alt="شعار جامعة الزاوية" className="h-16 w-16 object-contain" />
        <div className="space-y-1 text-end">
          <p className="font-title text-title-sm font-semibold text-primary">University of Zawia</p>
          <p className="text-label-md text-on-surface-muted">Faculty of Information Technology</p>
        </div>
      </header>

      <MasarCard chamfer="md" padded={false} innerClassName="flex flex-wrap items-center justify-between gap-3 bg-surface-subtle px-4 py-3">
        <div className="flex items-center gap-2.5">
          <FileText className="h-5 w-5 text-primary" strokeWidth={1.6} />
          <div>
            <h2 className="font-title text-title-md font-semibold text-on-surface">{template.titleAr}</h2>
            <p className="text-label-sm text-on-surface-muted">{template.titleEn}</p>
          </div>
        </div>
        <MasarBadge tone="info">{template.code}</MasarBadge>
      </MasarCard>

      <dl className="grid grid-cols-1 gap-4 border border-border p-4 sm:grid-cols-2">
        <div>
          <dt className="text-label-sm text-on-surface-muted">{isBlindForm23 ? 'الرمز المجهول (نموذج 23)' : 'رمز الرسالة'}</dt>
          <dd className="font-mono text-body-md font-semibold text-on-surface tabular-nums">
            {isBlindForm23 ? blindReview?.anonymousCode ?? `ZU-BLIND-${thesis.code}` : thesis.code}
          </dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-muted">تاريخ الإصدار</dt>
          <dd className="text-body-md text-on-surface tabular-nums">{formatArabicDate(new Date().toISOString())}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-label-sm text-on-surface-muted">عنوان الرسالة</dt>
          <dd className="text-title-sm font-semibold text-on-surface">{thesis.title}</dd>
        </div>
        {!isBlindForm23 ? (
          <>
            <div>
              <dt className="text-label-sm text-on-surface-muted">اسم الطالب ورقم القيد</dt>
              <dd className="text-body-md text-on-surface">{student ? `${student.fullName} (${student.registrationNumber})` : '—'}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-on-surface-muted">المشرف العلمي</dt>
              <dd className="text-body-md text-on-surface">{supervisor ? `${supervisor.rank} ${supervisor.fullName}` : 'لم يُعيّن بعد'}</dd>
            </div>
          </>
        ) : (
          <div className="sm:col-span-2">
            <dt className="text-label-sm text-on-surface-muted">حالة الخصوصية والسرية</dt>
            <dd className="text-body-sm font-semibold text-status-available">
              محجوب الهوية بالكامل: تم إخفاء بيانات الطالب والمشرف وفق ضوابط التحكيم السري (نموذج 23).
            </dd>
          </div>
        )}
        <div>
          <dt className="text-label-sm text-on-surface-muted">المرحلة الحالية</dt>
          <dd className="text-body-md text-on-surface">{THESIS_STAGE_LABELS[thesis.stage]}</dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-muted">التخصص / المسار</dt>
          <dd className="text-body-md text-on-surface">{isBlindForm23 ? 'قسم هندسة البرمجيات' : student?.track ?? 'هندسة البرمجيات'}</dd>
        </div>
      </dl>

      {formId === 'form10' && (
        <div className="space-y-2 border border-border p-4">
          <h3 className="text-title-sm font-semibold text-on-surface">سجل التقييمات الفصلية الدورية (نموذج 10)</h3>
          {thesis.form10History.length === 0 ? (
            <p className="text-body-sm text-on-surface-muted">لا توجد تقارير متابعة مسجلة لهذه الرسالة بعد.</p>
          ) : (
            <div className="space-y-2">
              {thesis.form10History.slice(0, 4).map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-2 text-body-sm last:border-0">
                  <span>{item.monthLabel} — {item.notes}</span>
                  <MasarBadge tone="info">{FORM10_DECISION_LABELS[item.decision]}</MasarBadge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {formId === 'form19' && (
        <div className="space-y-2 border border-border p-4">
          <h3 className="text-title-sm font-semibold text-on-surface">المواعيد المفضلة المقترحة (نموذج 19)</h3>
          {form19Entries.length === 0 && !committee?.externalExaminerPreferredDate ? (
            <p className="text-body-sm text-on-surface-muted">لم تُسجّل تفضيلات مواعيد لهذه الرسالة بعد.</p>
          ) : (
            <div className="space-y-1.5 text-body-sm text-on-surface">
              {form19Entries.flatMap((entry) => entry.preferredDates).map((slot, idx) => (
                <p key={`${slot.date}-${idx}`} className="font-mono text-mono-sm tabular-nums">
                  الموعد {idx + 1}: {formatArabicDate(slot.date)} ({slot.startTime} – {slot.endTime})
                </p>
              ))}
              {committee?.externalExaminerPreferredDate && (
                <p>موعد الممتحن الخارجي ({committee.externalExaminerName}): {committee.externalExaminerPreferredDate}</p>
              )}
            </div>
          )}
        </div>
      )}

      {isBlindForm23 && (
        <div className="space-y-2 border border-border p-4">
          <h3 className="text-title-sm font-semibold text-on-surface">ملخص وتوصية المقيم السري</h3>
          <p className="text-body-sm text-on-surface-muted">{thesis.abstract}</p>
          {blindReview?.recommendation && (
            <p className="text-body-sm font-semibold text-primary">
              التوصية المسجلة: {BLIND_REVIEW_RECOMMENDATION_LABELS[blindReview.recommendation]}
            </p>
          )}
          {blindReview?.comments && <p className="text-body-sm text-on-surface">{blindReview.comments}</p>}
        </div>
      )}

      <p className="text-body-md leading-relaxed text-on-surface">{template.summary}</p>

      <div className={`grid gap-6 border-t border-divider pt-8 ${isBlindForm23 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {signatures.map((label) => (
          <div key={label} className="space-y-8 text-center">
            <p className="text-label-md font-semibold text-on-surface">{label}</p>
            <div className="border-b border-dashed border-input-border" />
          </div>
        ))}
      </div>
    </MasarCard>
  );
}
