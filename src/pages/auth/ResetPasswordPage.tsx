import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarInput } from '@/components/masar';

export function ResetPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@') || !cleaned.includes('.')) {
      setError('يرجى إدخال بريد إلكتروني جامعي صالح (مثال: name@zu.edu.ly).');
      return;
    }
    setError(null);
    setSubmittedEmail(cleaned);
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
                <div className="flex items-start gap-3 border border-status-available/40 bg-surface-subtle p-4 masar-chamfer-sm">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-available" strokeWidth={1.6} />
                  <div className="space-y-1">
                    <p className="text-title-sm text-on-surface">تم إرسال رابط استعادة كلمة المرور</p>
                    <p className="text-body-sm text-on-surface-muted">
                      تحقق من بريدك الجامعي{' '}
                      <span className="font-mono text-mono-sm text-on-surface">{submittedEmail}</span>{' '}
                      واتبع التعليمات خلال 30 دقيقة.
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <MasarButton
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      setSubmittedEmail(null);
                      setEmail('');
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
              <form onSubmit={handleSubmit} className="space-y-4">
                <p className="text-body-sm text-on-surface-muted">
                  أدخل بريدك الإلكتروني الجامعي المسجل لدى مكتب الدراسات العليا لإرسال رابط تعيين كلمة مرور جديدة.
                </p>
                <MasarInput
                  type="email"
                  label="البريد الإلكتروني الجامعي"
                  placeholder="name@zu.edu.ly"
                  hint="تُرسل روابط الاستعادة فقط إلى عناوين البريد المؤسسي المعتمدة."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  leadingIcon={<Mail className="h-4 w-4" strokeWidth={1.6} />}
                  error={error ?? undefined}
                  autoComplete="email"
                />
                <MasarButton type="submit" fullWidth size="lg">
                  إرسال رابط الاستعادة
                </MasarButton>
                <div className="border-t border-divider pt-4 text-center">
                  <Link to="/login" className="inline-flex items-center gap-1.5 text-label-md font-medium text-primary hover:underline">
                    <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                    <span>العودة إلى صفحة تسجيل الدخول</span>
                  </Link>
                </div>
              </form>
            )}
          </div>
        </MasarCard>
      </div>
    </main>
  );
}

export default ResetPasswordPage;
