import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, EyeOff, GraduationCap, Lock, Mail, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarForm, MasarInput, MasarNotice } from '@/components/masar';
import type { DemoRole } from '@/domain/schemas';
import { loginInputSchema, type LoginInput } from '@/domain/validation';
import { applyApiErrorsToForm } from '@/lib/apiErrors';
import { masarAuthApi } from '@/repositories';
import { useUiStore } from '@/stores/useUiStore';

interface QuickRoleItem {
  role: DemoRole;
  label: string;
  route: string;
  email?: string;
  icon: typeof Users;
}

const DEMO_PASS = 'Masar@2026';

const QUICK_COMMITTEE_ACCOUNTS: ReadonlyArray<QuickRoleItem> = [
  { role: 'coordinator', label: 'منسق الدراسات العليا (Coordinator — z.khalifa)', route: '/dashboard/coordinator', email: 'z.khalifa@zu.edu.ly', icon: ShieldCheck },
  { role: 'faculty', label: 'عضو هيئة تدريس (Faculty — fac-02)', route: '/dashboard/faculty', email: 's.sharoun@zu.edu.ly', icon: UserCheck },
  { role: 'student', label: 'طالب دراسات عليا (Student — stu-01)', route: '/dashboard/student', email: 'a.shaibani.pg@zu.edu.ly', icon: GraduationCap },
  { role: 'blind_reviewer', label: 'المقيم السري (نموذج 23)', route: '/external/blind-review/blind-tok-2026-01', icon: EyeOff },
  { role: 'external_examiner', label: 'الممتحن الخارجي (نموذج 19)', route: '/external/examiner/exam-tok-2026-01', icon: Users },
];

export function LoginPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const setAuthenticatedSession = useUiStore((s) => s.setAuthenticatedSession);
  const signInAsRole = useUiStore((s) => s.signInAsRole);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [busyRole, setBusyRole] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: { email: 'z.khalifa@zu.edu.ly', password: DEMO_PASS },
  });

  const performLogin = async (email: string, password: string, preferredRoute?: string) => {
    setGlobalError(null);
    try {
      const res = await masarAuthApi.login(email, password);
      queryClient.clear();
      setAuthenticatedSession({
        role: res.user.role,
        userId: res.user.id,
        token: res.token,
        fontScale: res.user.fontSizeScale,
      });
      const fallbackRoute =
        res.user.role === 'student'
          ? '/dashboard/student'
          : res.user.role === 'faculty'
            ? '/dashboard/faculty'
            : '/dashboard/coordinator';
      navigate(preferredRoute ?? fallbackRoute);
    } catch (err) {
      applyApiErrorsToForm(err, setError, setGlobalError);
    }
  };

  const launchQuickAccount = async (item: QuickRoleItem) => {
    if (!item.email) {
      signInAsRole(item.role);
      navigate(item.route);
      return;
    }
    setBusyRole(item.role);
    await performLogin(item.email, DEMO_PASS, item.route);
    setBusyRole(null);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8 sm:py-12">
      <div className="w-full max-w-xl">
        <MasarCard chamfer="lg">
          <div className="space-y-6">
            <div className="flex items-center gap-3.5 border-b border-divider pb-5">
              <img src="/logos/zu-logo.png" alt="شعار جامعة الزاوية" className="h-14 w-14 shrink-0 object-contain" />
              <div className="min-w-0">
                <MasarBadge tone="info">جامعة الزاوية · كلية تقنية المعلومات</MasarBadge>
                <h1 className="mt-1 font-headline text-headline-md text-on-canvas">تسجيل الدخول إلى منصة مسار</h1>
                <p className="text-body-sm text-on-surface-muted">نظام إدارة رسائل الماجستير والإشراف الأكاديمي — قسم هندسة البرمجيات</p>
              </div>
            </div>

            <MasarForm onSubmit={handleSubmit((vals) => performLogin(vals.email, vals.password))} allowEnterSubmit errorCount={Object.keys(errors).length} className="space-y-4">
              <MasarInput type="email" label="البريد الجامعي أو الرقم الأكاديمي" required placeholder="name@zu.edu.ly" leadingIcon={<Mail className="h-4 w-4" strokeWidth={1.6} />} error={errors.email?.message} autoComplete="email" {...register('email')} />
              <MasarInput type="password" label="كلمة المرور" required placeholder="أدخل كلمة المرور" leadingIcon={<Lock className="h-4 w-4" strokeWidth={1.6} />} error={errors.password?.message} autoComplete="current-password" {...register('password')} />
              {globalError && <MasarNotice tone="full-cap">{globalError}</MasarNotice>}
              <div className="flex items-center justify-between pt-1">
                <Link to="/reset-password" className="text-label-md font-medium text-primary hover:underline">نسيت كلمة المرور؟</Link>
                <span className="font-mono text-label-sm text-on-surface-muted" dir="ltr">zu.edu.ly</span>
              </div>
              <MasarButton type="submit" fullWidth size="lg" disabled={isSubmitting} trailingIcon={<ArrowLeft className="h-4 w-4" strokeWidth={1.6} />}>
                {isSubmitting ? 'جارٍ التحقق والدخول...' : 'دخول إلى المنصة'}
              </MasarButton>
            </MasarForm>

            <section className="space-y-3 border-t border-divider pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-label-md font-semibold text-on-surface-muted">حسابات العرض السريع للجنة المناقشة</h2>
                <span className="text-label-sm text-on-surface-muted">دخول مباشر بضغطة واحدة</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {QUICK_COMMITTEE_ACCOUNTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <MasarButton
                      key={item.role}
                      variant="secondary"
                      size="sm"
                      fullWidth
                      disabled={busyRole !== null}
                      onClick={() => void launchQuickAccount(item)}
                      leadingIcon={<Icon className="h-4 w-4 text-primary" strokeWidth={1.6} />}
                      className="justify-start"
                    >
                      {busyRole === item.role ? 'جارٍ الدخول...' : item.label}
                    </MasarButton>
                  );
                })}
              </div>
            </section>
          </div>
        </MasarCard>
      </div>
    </main>
  );
}

export default LoginPage;
