import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { GraduationCap, X } from 'lucide-react';
import type { Student } from '@/domain/schemas';
import {
  createCoordinatorStudentSchema,
  formatZodErrorToArabic,
  updateCoordinatorStudentSchema,
} from '@/domain/validation';
import {
  useCreateCoordinatorStudent,
  useUpdateCoordinatorStudent,
} from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage, MasarApiError } from '@/lib/apiErrors';
import { MasarForm } from './MasarForm';
import { MasarInput } from './MasarInputs';
import { MasarButton, MasarNotice } from './MasarPrimitives';

export interface MasarStudentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingStudent?: Student | null;
}

export function MasarStudentModal({
  open,
  onOpenChange,
  editingStudent = null,
}: MasarStudentModalProps) {
  const createStudent = useCreateCoordinatorStudent();
  const updateStudent = useUpdateCoordinatorStudent();
  const isEdit = Boolean(editingStudent);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('Masar@2026');
  const [studentNumber, setStudentNumber] = useState('');
  const [gpa, setGpa] = useState('3.50');
  const [specialization, setSpecialization] = useState('هندسة البرمجيات');
  const [whatsapp, setWhatsapp] = useState('+218920000000');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setFieldErrors({});
    if (editingStudent) {
      setFullName(editingStudent.fullName);
      setEmail(editingStudent.email);
      setStudentNumber(editingStudent.registrationNumber);
      setGpa(String(editingStudent.gpa));
      setSpecialization(editingStudent.track);
      setWhatsapp(editingStudent.phone);
    } else {
      setFullName('');
      setEmail('');
      setInitialPassword('Masar@2026');
      setStudentNumber('');
      setGpa('3.50');
      setSpecialization('هندسة البرمجيات');
      setWhatsapp('+218920000000');
    }
  }, [open, editingStudent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const numericGpa = Number.parseFloat(gpa);

    if (isEdit && editingStudent) {
      const parsed = updateCoordinatorStudentSchema.safeParse({
        fullName,
        studentNumber,
        gpa: Number.isNaN(numericGpa) ? -1 : numericGpa,
        specialization,
        whatsapp,
      });
      if (!parsed.success) {
        const formatted = formatZodErrorToArabic(parsed.error);
        setFieldErrors(formatted.fieldErrors);
        setFormError(formatted.message);
        return;
      }
      updateStudent.mutate(
        { id: editingStudent.id, ...parsed.data },
        {
          onSuccess: () => onOpenChange(false),
          onError: (err) => {
            if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
            setFormError(extractArabicErrorMessage(err, 'تعذر تحديث بيانات الطالب.'));
          },
        }
      );
      return;
    }

    const parsed = createCoordinatorStudentSchema.safeParse({
      fullName,
      email,
      initialPassword,
      studentNumber,
      gpa: Number.isNaN(numericGpa) ? -1 : numericGpa,
      specialization,
      whatsapp,
    });
    if (!parsed.success) {
      const formatted = formatZodErrorToArabic(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      setFormError(formatted.message);
      return;
    }

    createStudent.mutate(parsed.data, {
      onSuccess: () => onOpenChange(false),
      onError: (err) => {
        if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
        setFormError(extractArabicErrorMessage(err, 'تعذر تسجيل حساب الطالب.'));
      },
    });
  };

  const pending = createStudent.isPending || updateStudent.isPending;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed start-1/2 top-1/2 z-50 max-h-[90vh] w-[min(94vw,560px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rtl:translate-x-1/2">
          <div className="bg-[#D4D8DF] p-px shadow-card masar-chamfer-lg">
            <div className="space-y-4 bg-[#FFFFFF] p-6 masar-chamfer-lg">
              <div className="flex items-center justify-between border-b border-divider pb-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <Dialog.Title className="font-title text-title-md font-semibold text-on-surface">
                    {isEdit ? 'تعديل بيانات طالب الدراسات العليا' : 'إضافة طالب دراسات عليا جديد'}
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
                <MasarInput
                  label="الاسم الكامل للطالب"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="الاسم الثلاثي"
                  error={fieldErrors.fullName}
                />

                {!isEdit && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <MasarInput
                      label="البريد الإلكتروني الجامعي"
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name.pg@zu.edu.ly"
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
                    label="رقم القيد الجامعي"
                    required
                    value={studentNumber}
                    onChange={(e) => setStudentNumber(e.target.value)}
                    placeholder="2026999"
                    error={fieldErrors.studentNumber}
                  />
                  <MasarInput
                    label="المعدل التراكمي (من 4.00)"
                    required
                    inputMode="decimal"
                    value={gpa}
                    onChange={(e) => setGpa(e.target.value)}
                    error={fieldErrors.gpa}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <MasarInput
                    label="المسار / التخصص"
                    required
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    error={fieldErrors.specialization}
                  />
                  <MasarInput
                    label="رقم الواتساب"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    error={fieldErrors.whatsapp}
                  />
                </div>

                {formError && <MasarNotice tone="full-cap">{formError}</MasarNotice>}

                <div className="flex flex-wrap justify-end gap-2 border-t border-divider pt-3">
                  <MasarButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                    إلغاء
                  </MasarButton>
                  <MasarButton type="submit" variant="primary" disabled={pending}>
                    {pending ? 'جارٍ الحفظ...' : isEdit ? 'حفظ التعديلات' : 'تسجيل الطالب'}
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
