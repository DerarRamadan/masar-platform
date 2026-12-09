import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { UserPlus, X } from 'lucide-react';
import type { AcademicRank, FacultyMember } from '@/domain/schemas';
import {
  createCoordinatorFacultySchema,
  formatZodErrorToArabic,
  updateCoordinatorFacultySchema,
} from '@/domain/validation';
import {
  useCreateCoordinatorFaculty,
  useUpdateCoordinatorFaculty,
} from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage, MasarApiError } from '@/lib/apiErrors';
import { ChamferedTagInput } from './ChamferedTagInput';
import { MasarQuotaBar } from './MasarDataDisplay';
import { MasarForm } from './MasarForm';
import { MasarInput, MasarSelect } from './MasarInputs';
import { MasarButton, MasarNotice } from './MasarPrimitives';
import type { SelectOption } from './types';

const RANK_OPTIONS: SelectOption[] = [
  { value: 'أستاذ', label: 'أستاذ' },
  { value: 'أستاذ مشارك', label: 'أستاذ مشارك' },
  { value: 'أستاذ مساعد', label: 'أستاذ مساعد' },
  { value: 'محاضر', label: 'محاضر' },
];

export interface MasarFacultyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingFaculty?: FacultyMember | null;
}

export function MasarFacultyModal({
  open,
  onOpenChange,
  editingFaculty = null,
}: MasarFacultyModalProps) {
  const createFaculty = useCreateCoordinatorFaculty();
  const updateFaculty = useUpdateCoordinatorFaculty();
  const isEdit = Boolean(editingFaculty);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('Masar@2026');
  const [academicRank, setAcademicRank] = useState<AcademicRank>('أستاذ مساعد');
  const [whatsapp, setWhatsapp] = useState('+218910000000');
  const [specializations, setSpecializations] = useState<string[]>([]);
  const [externalQuota, setExternalQuota] = useState('0');
  const [externalUniversities, setExternalUniversities] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setFieldErrors({});
    if (editingFaculty) {
      setFullName(editingFaculty.fullName);
      setEmail(editingFaculty.email);
      setAcademicRank(editingFaculty.rank);
      setWhatsapp(editingFaculty.phone);
      setSpecializations(editingFaculty.specializations);
      setExternalQuota(String(editingFaculty.externalActiveCount));
      setExternalUniversities(editingFaculty.externalUniversities);
    } else {
      setFullName('');
      setEmail('');
      setInitialPassword('Masar@2026');
      setAcademicRank('أستاذ مساعد');
      setWhatsapp('+218910000000');
      setSpecializations(['هندسة البرمجيات', 'نظم المعلومات', 'تحليل البيانات']);
      setExternalQuota('0');
      setExternalUniversities([]);
    }
  }, [open, editingFaculty]);

  const parsedExternal = Math.max(0, Math.min(7, Number.parseInt(externalQuota || '0', 10) || 0));
  const localLoad = editingFaculty?.localActiveCount ?? 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (isEdit && editingFaculty) {
      const parsed = updateCoordinatorFacultySchema.safeParse({
        fullName,
        academicRank,
        whatsapp,
        specializations,
        externalQuota: parsedExternal,
        externalUniversities,
      });
      if (!parsed.success) {
        const formatted = formatZodErrorToArabic(parsed.error);
        setFieldErrors(formatted.fieldErrors);
        setFormError(formatted.message);
        return;
      }
      updateFaculty.mutate(
        { id: editingFaculty.id, ...parsed.data },
        {
          onSuccess: () => onOpenChange(false),
          onError: (err) => {
            if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
            setFormError(extractArabicErrorMessage(err, 'تعذر تحديث بيانات عضو هيئة التدريس.'));
          },
        }
      );
      return;
    }

    const parsed = createCoordinatorFacultySchema.safeParse({
      fullName,
      email,
      initialPassword,
      academicRank,
      whatsapp,
      specializations,
      externalQuota: parsedExternal,
      externalUniversities,
    });
    if (!parsed.success) {
      const formatted = formatZodErrorToArabic(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      setFormError(formatted.message);
      return;
    }

    createFaculty.mutate(parsed.data, {
      onSuccess: () => onOpenChange(false),
      onError: (err) => {
        if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
        setFormError(extractArabicErrorMessage(err, 'تعذر إنشاء حساب عضو هيئة التدريس.'));
      },
    });
  };

  const pending = createFaculty.isPending || updateFaculty.isPending;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed start-1/2 top-1/2 z-50 max-h-[90vh] w-[min(94vw,600px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rtl:translate-x-1/2">
          <div className="bg-[#D4D8DF] p-px shadow-card masar-chamfer-lg">
            <div className="space-y-4 bg-[#FFFFFF] p-6 masar-chamfer-lg">
              <div className="flex items-center justify-between border-b border-divider pb-3">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <Dialog.Title className="font-title text-title-md font-semibold text-on-surface">
                    {isEdit ? 'تعديل بيانات عضو هيئة التدريس' : 'إضافة عضو هيئة تدريس جديد'}
                  </Dialog.Title>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="إغلاق النافذة"
                    className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
                  >
                    <X className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </Dialog.Close>
              </div>

              <MasarForm
                onSubmit={handleSubmit}
                showRequiredLegend
                errorCount={Object.keys(fieldErrors).length}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <MasarInput
                    label="الاسم الكامل"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="د. اسم عضو التدريس"
                    error={fieldErrors.fullName}
                  />
                  <MasarSelect
                    label="الدرجة العلمية"
                    required
                    value={academicRank}
                    onChange={(v) => setAcademicRank(v as AcademicRank)}
                    options={RANK_OPTIONS}
                    error={fieldErrors.academicRank}
                  />
                </div>

                {!isEdit && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <MasarInput
                      label="البريد الإلكتروني الجامعي"
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@zu.edu.ly"
                      error={fieldErrors.email}
                    />
                    <MasarInput
                      label="كلمة المرور المبدئية"
                      required
                      type="password"
                      value={initialPassword}
                      onChange={(e) => setInitialPassword(e.target.value)}
                      error={fieldErrors.initialPassword}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <MasarInput
                    label="رقم الواتساب"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+218912345678"
                    error={fieldErrors.whatsapp}
                  />
                  <MasarInput
                    label="النصاب الخارجي (جامعات أخرى)"
                    required
                    inputMode="numeric"
                    value={externalQuota}
                    onChange={(e) => setExternalQuota(e.target.value)}
                    error={fieldErrors.externalQuota}
                  />
                </div>

                <div className="rounded-[3px] border border-border bg-surface-subtle p-3">
                  <p className="mb-1.5 text-label-sm font-medium text-on-surface-muted">
                    معاينة السقف الوطني الموحد ({localLoad + parsedExternal} / 7):
                  </p>
                  <MasarQuotaBar localCount={localLoad} externalCount={parsedExternal} showLegend />
                </div>

                <ChamferedTagInput
                  label="التخصصات البحثية (3 إلى 5 وسوم)"
                  required
                  value={specializations}
                  onChange={setSpecializations}
                  minTags={3}
                  maxTags={5}
                  error={fieldErrors.specializations}
                />

                <ChamferedTagInput
                  label="الجامعات الليبية للإشراف الخارجي"
                  value={externalUniversities}
                  onChange={setExternalUniversities}
                  placeholder="أضف اسم الجامعة ثم اضغط + إضافة"
                  error={fieldErrors.externalUniversities}
                />

                {formError && <MasarNotice tone="full-cap">{formError}</MasarNotice>}

                <div className="flex flex-wrap justify-end gap-2 border-t border-divider pt-3">
                  <MasarButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                    إلغاء
                  </MasarButton>
                  <MasarButton type="submit" variant="primary" disabled={pending}>
                    {pending ? 'جارٍ الحفظ...' : isEdit ? 'حفظ التعديلات' : 'إنشاء حساب العضو'}
                  </MasarButton>
                </div>
              </MasarForm>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
