import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarForm, MasarInput, MasarNotice } from '@/components/masar';
import { resetPasswordInputSchema, type ResetPasswordInput } from '@/domain/validation';
import { applyApiErrorsToForm } from '@/lib/apiErrors';
import { masarAuthApi } from '@/repositories';

export function ResetPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordInputSchema),
    defaultValues: { email: '' },
  });

  const onValidSubmit = async (values: ResetPasswordInput) => {
    setGlobalError(null);
    try {
      const res = await masarAuthApi.requestPasswordReset(values.email);
      setSubmittedEmail(res.email);
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-lg">
        <MasarCard chamfer="lg">
          <div className="space-y-6">
            <div className="flex items-center gap-3 border-b border-divider pb-5">
              <img src="/logos/zu-logo.png" alt="شعار جامعة الزاوية" className="h-12 w-12 shrink-0 object-contain" />
              <div className="min-w-0">
                <MasarBadge tone="info">استعادة الوصول المؤسسي</MasarBadge>
                <h1 className="mt-1 font-headline text-headline-md text-on-canvas">إعادة تعيين كلمة المرور</h1>
                <p className="text-body-sm text-on-surface-muted">منصة مسار للدراسات العليا — جامعة الزاوية</p>
              </div>
            </div>

            {submittedEmail ? (
              <div className="space-y-4">
                <MasarNotice tone="available" icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.6} />}>
                  <div className="space-y-1 text-on-surface">
                    <p className="text-title-sm">تم إرسال رابط استعادة كلمة المرور</p>
                    <p className="text-body-sm text-on-surface-muted">
                      تحقق من بريدك الجامعي{' '}
                      <span className="font-mono text-mono-sm text-on-surface">{submittedEmail}</span>{' '}
                      واتبع التعليمات خلال 30 دقيقة.
                    </p>
                  </div>
                </MasarNotice>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <MasarButton
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      setSubmittedEmail(null);
                      reset({ email: '' });
                    }}
                  >
                    استخدام بريد آخر
                  </MasarButton>
                  <Link to="/login" className="w-full">
                    <MasarButton fullWidth leadingIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.6} />}>
                      العودة لتسجيل الدخول
                    </MasarButton>
                  </Link>
                </div>
              </div>
            ) : (
              <MasarForm onSubmit={handleSubmit(onValidSubmit)} allowEnterSubmit errorCount={Object.keys(errors).length} className="space-y-4">
                <p className="text-body-sm text-on-surface-muted">
                  أدخل بريدك الإلكتروني الجامعي المسجل لدى مكتب الدراسات العليا لإرسال رابط تعيين كلمة مرور جديدة.
                </p>
                <MasarInput
                  type="email"
                  label="البريد الإلكتروني الجامعي"
                  required
                  placeholder="name@zu.edu.ly"
                  hint="تُرسل روابط الاستعادة فقط إلى عناوين البريد المؤسسي المعتمدة."
                  leadingIcon={<Mail className="h-4 w-4" strokeWidth={1.6} />}
                  error={errors.email?.message}
                  autoComplete="email"
                  {...register('email')}
                />
                {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}
                <MasarButton type="submit" fullWidth size="lg" disabled={isSubmitting}>
                  {isSubmitting ? 'جارٍ الإرسال...' : 'إرسال رابط الاستعادة'}
                </MasarButton>
                <div className="border-t border-divider pt-4 text-center">
                  <Link to="/login" className="inline-flex items-center gap-1.5 text-label-md font-medium text-primary hover:underline">
                    <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                    <span>العودة إلى صفحة تسجيل الدخول</span>
                  </Link>
                </div>
              </MasarForm>
            )}
          </div>
        </MasarCard>
      </div>
    </main>
  );
}

export default ResetPasswordPage;
