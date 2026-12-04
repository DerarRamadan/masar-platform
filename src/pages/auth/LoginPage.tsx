import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, EyeOff, GraduationCap, Lock, Mail, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { MasarBadge, MasarButton, MasarCard, MasarInput } from '@/components/masar';
import type { DemoRole } from '@/domain/schemas';
import { useUiStore } from '@/stores/useUiStore';

interface DemoLauncherItem {
  role: DemoRole;
  label: string;
  subtitle: string;
  route: string;
  icon: typeof Users;
}

const INTERNAL_ROLES: ReadonlyArray<DemoLauncherItem> = [
  { role: 'coordinator', label: 'منسق القسم', subtitle: 'إدارة الرسائل، السقف 7/7، وجدولة المناقشات', route: '/dashboard/coordinator', icon: ShieldCheck },
  { role: 'faculty', label: 'عضو هيئة التدريس', subtitle: 'د. زايد العربي خليفة — متابعة نموذج 10 و 19', route: '/dashboard/faculty', icon: UserCheck },
  { role: 'student', label: 'طالب الدراسات العليا', subtitle: 'متابعة مراحل الرسالة والتواصل مع المشرف', route: '/dashboard/student', icon: GraduationCap },
];

const EXTERNAL_PORTALS: ReadonlyArray<DemoLauncherItem> = [
  { role: 'blind_reviewer', label: 'بوابة المحكم السري (نموذج 23)', subtitle: 'دخول مباشر بدون حساب · هوية محجوبة', route: '/external/blind-review/blind-tok-2026-01', icon: EyeOff },
  { role: 'external_examiner', label: 'بوابة الممتحن الخارجي (نموذج 19/22)', subtitle: 'دخول مباشر بالرمز الآمن لتأكيد الموعد', route: '/external/examiner/exam-tok-2026-01', icon: Users },
];

export function LoginPage() {
  const navigate = useNavigate();
  const setDemoRole = useUiStore((s) => s.setDemoRole);
  const [email, setEmail] = useState('coordinator@zu.edu.ly');
  const [password, setPassword] = useState('••••••••••');
  const [error, setError] = useState<string | null>(null);

  const launchRole = (role: DemoRole, route: string) => {
    setDemoRole(role);
    navigate(route);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed.includes('@') || password.trim().length < 4) {
      setError('يرجى إدخال البريد الجامعي وكلمة المرور بشكل صحيح.');
      return;
    }
    setError(null);
    if (trimmed.includes('student') || trimmed.includes('stu')) {
      launchRole('student', '/dashboard/student');
    } else if (trimmed.includes('zayed') || trimmed.includes('faculty')) {
      launchRole('faculty', '/dashboard/faculty');
    } else {
      launchRole('coordinator', '/dashboard/coordinator');
    }
  };

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 sm:py-12">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard chamfer="lg" className="lg:col-span-6">
          <div className="space-y-6">
            <div className="flex items-center gap-3 border-b border-divider pb-5">
              <img src="/logos/zu-logo.png" alt="شعار جامعة الزاوية" className="h-14 w-14 shrink-0 object-contain" />
              <div className="min-w-0">
                <MasarBadge tone="info">منصة مسار · الدراسات العليا</MasarBadge>
                <h1 className="mt-1 font-headline text-headline-md text-on-canvas">تسجيل الدخول المؤسسي</h1>
                <p className="text-body-sm text-on-surface-muted">جامعة الزاوية — كلية تقنية المعلومات</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <MasarInput
                type="email"
                label="البريد الإلكتروني الجامعي"
                placeholder="name@zu.edu.ly"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leadingIcon={<Mail className="h-4 w-4" strokeWidth={1.6} />}
                error={error ?? undefined}
                autoComplete="email"
              />
              <MasarInput
                type="password"
                label="كلمة المرور"
                placeholder="أدخل كلمة المرور"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                leadingIcon={<Lock className="h-4 w-4" strokeWidth={1.6} />}
                autoComplete="current-password"
              />
              <div className="flex items-center justify-between pt-1">
                <Link to="/reset-password" className="text-label-md font-medium text-primary hover:underline">
                  نسيت كلمة المرور؟
                </Link>
                <span className="font-mono text-label-sm text-on-surface-muted">zu.edu.ly</span>
              </div>
              <MasarButton type="submit" fullWidth size="lg" trailingIcon={<ArrowLeft className="h-4 w-4" strokeWidth={1.6} />}>
                دخول إلى المنصة
              </MasarButton>
            </form>
          </div>
        </MasarCard>

        <MasarCard chamfer="lg" className="lg:col-span-6">
          <div className="space-y-5">
            <div className="border-b border-divider pb-4">
              <h2 className="font-headline text-title-lg text-on-canvas">الدخول التجريبي الفوري حسب الدور</h2>
              <p className="mt-1 text-body-sm text-on-surface-muted">اختر دوراً للانتقال المباشر وتجربة مسارات العمل الأكاديمية</p>
            </div>
            <div className="space-y-2.5">
              {INTERNAL_ROLES.map(({ role, label, subtitle, route, icon: Icon }) => (
                <MasarButton key={role} variant="secondary" fullWidth onClick={() => launchRole(role, route)} className="text-start">
                  <span className="flex w-full items-center justify-between gap-3 py-1">
                    <span className="flex items-center gap-2.5 text-start">
                      <Icon className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                      <span>
                        <span className="block text-label-lg font-semibold text-on-surface">{label}</span>
                        <span className="block text-label-sm text-on-surface-muted">{subtitle}</span>
                      </span>
                    </span>
                    <ArrowLeft className="h-4 w-4 shrink-0 text-on-surface-muted" strokeWidth={1.6} />
                  </span>
                </MasarButton>
              ))}
            </div>
            <div className="space-y-2.5 border-t border-divider pt-4">
              <p className="text-label-md font-semibold text-on-surface-muted">البوابات الخارجية (بدون تسجيل دخول)</p>
              {EXTERNAL_PORTALS.map(({ role, label, subtitle, route, icon: Icon }) => (
                <MasarButton key={role} variant="ghost" fullWidth onClick={() => launchRole(role, route)} className="border border-border text-start">
                  <span className="flex w-full items-center justify-between gap-3 py-1">
                    <span className="flex items-center gap-2.5 text-start">
                      <Icon className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                      <span>
                        <span className="block text-label-md font-semibold text-on-surface">{label}</span>
                        <span className="block text-label-sm text-on-surface-muted">{subtitle}</span>
                      </span>
                    </span>
                    <ArrowLeft className="h-4 w-4 shrink-0 text-on-surface-muted" strokeWidth={1.6} />
                  </span>
                </MasarButton>
              ))}
            </div>
          </div>
        </MasarCard>
      </div>
    </main>
  );
}

export default LoginPage;
