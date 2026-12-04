import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { cn, getArabicMonogram } from '@/lib/utils';
import { MasarSelect } from './MasarInputs';
import { MasarBadge, MasarButton } from './MasarPrimitives';
import type { DemoRoleKey, NavItem, SelectOption } from './types';

export interface MasarAppShellProps {
  navItems: NavItem[];
  activePath: string;
  demoRole: DemoRoleKey;
  onDemoRoleChange: (role: DemoRoleKey) => void;
  onResetDemoData?: () => void;
  userDisplayName?: string;
  userSubtitle?: string;
  topBarActions?: ReactNode;
  children: ReactNode;
}

const DEMO_ROLE_OPTIONS: SelectOption[] = [
  { value: 'coordinator', label: 'منسق القسم' },
  { value: 'faculty', label: 'عضو هيئة تدريس' },
  { value: 'student', label: 'طالب دراسات عليا' },
  { value: 'blind_reviewer', label: 'بوابة المقيم السري (Zero-Login)' },
  { value: 'external_examiner', label: 'بوابة الممتحن الخارجي (Zero-Login)' },
];

/**
 * Right-Side Chamfer-Following Royal Bracket SVG overlay for the active desktop sidebar item.
 * Draws a 2px #003B8E bracket with a subtle #38BDF8 outer glow wrapping top-start, start edge,
 * and smoothly following the 12px bottom-start 45-degree chamfer.
 */
function SidebarRoyalBracketOverlay() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 228 44"
      preserveAspectRatio="none"
      fill="none"
    >
      <defs>
        <filter id="masar-cyan-bracket-glow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow
            dx="-1"
            dy="0"
            stdDeviation="1.6"
            floodColor="#38BDF8"
            floodOpacity="0.55"
          />
        </filter>
      </defs>
      <path
        d="M 196 1 L 227 1 L 227 32 L 216 43 L 192 43"
        stroke="#003B8E"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
        filter="url(#masar-cyan-bracket-glow)"
      />
    </svg>
  );
}

export function MasarAppShell({
  navItems,
  activePath,
  demoRole,
  onDemoRoleChange,
  onResetDemoData,
  userDisplayName = 'د. زايد العربي خليفة',
  userSubtitle = 'قسم هندسة البرمجيات',
  topBarActions,
  children,
}: MasarAppShellProps) {
  const mobileNavItems = (
    navItems.filter((item) => item.mobilePrimary).length >= 4
      ? navItems.filter((item) => item.mobilePrimary)
      : navItems
  ).slice(0, 4);

  const isRouteActive = (href: string): boolean => {
    if (href === '/') return activePath === '/';
    return activePath === href || activePath.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-canvas text-on-canvas">
      {/* Desktop 252px Start-Side (Right in RTL) Editorial Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[252px] flex-col border-e border-[#DDE2EA] bg-white md:flex">
        {/* Institution Crest */}
        <div className="flex items-center gap-3 border-b border-divider px-4 py-4">
          <img
            src="/logos/zu-logo.png"
            alt="شعار جامعة الزاوية"
            className="h-10 w-10 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="font-headline text-headline-md leading-tight text-primary">
              منصة مسار
            </p>
            <p className="truncate text-label-sm text-on-surface-muted">
              جامعة الزاوية · تقنية المعلومات
            </p>
          </div>
        </div>

        {/* Navigation List */}
        <nav
          aria-label="التنقل الرئيسي"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-3"
        >
          {navItems.map((item) => {
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.id}
                to={item.href}
                className={cn(
                  'relative flex min-h-[44px] items-center justify-between gap-2.5 px-3 py-2 text-label-lg transition-colors duration-[120ms] masar-chamfer-md',
                  active
                    ? 'masar-royal-bracket font-semibold text-primary'
                    : 'text-on-surface-muted hover:bg-surface-hover hover:text-on-surface'
                )}
              >
                {active && <SidebarRoyalBracketOverlay />}
                <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'relative z-10 shrink-0 px-1.5 py-0.5 font-mono text-label-sm tabular-nums masar-chamfer-xs',
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-subtle text-on-surface-muted'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Demo Controls & User Monogram Footer */}
        <div data-role-switcher="true" className="space-y-3 border-t border-divider bg-[#F8FAFC] p-3">
          <MasarSelect
            label="تبديل الدور التجريبي"
            size="sm"
            value={demoRole}
            onChange={(val) => onDemoRoleChange(val as DemoRoleKey)}
            options={DEMO_ROLE_OPTIONS}
          />

          {onResetDemoData && (
            <MasarButton
              variant="secondary"
              size="sm"
              fullWidth
              onClick={onResetDemoData}
              leadingIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />}
            >
              إعادة ضبط بيانات الديمو
            </MasarButton>
          )}

          <div className="flex items-center gap-2.5 border-t border-divider pt-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-on-primary font-headline text-sm font-bold masar-chamfer-xs">
              {getArabicMonogram(userDisplayName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-label-md font-semibold text-on-surface">
                {userDisplayName}
              </p>
              <p className="truncate text-label-sm text-on-surface-muted">
                {userSubtitle}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile 56px Top Bar */}
      <header className="sticky top-0 z-30 flex h-[56px] items-center justify-between gap-2 border-b border-border bg-surface px-4 md:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logos/zu-logo.png"
            alt="شعار جامعة الزاوية"
            className="h-8 w-8 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate font-headline text-lg font-bold leading-tight text-primary">
              منصة مسار
            </p>
            <p className="truncate text-label-sm text-on-surface-muted">
              {userSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0" data-role-switcher="true">
          {topBarActions}
          <div className="w-36">
            <MasarSelect
              size="sm"
              value={demoRole}
              onChange={(val) => onDemoRoleChange(val as DemoRoleKey)}
              options={DEMO_ROLE_OPTIONS}
            />
          </div>
        </div>
      </header>

      {/* Main Fluid Workspace — anchored next to right sidebar without mx-auto void */}
      <main className="min-h-screen pb-24 md:ms-[252px] md:pb-8">
        <div className="w-full max-w-[1600px] px-4 py-5 md:px-5">
          {children}
        </div>
      </main>

      {/* Mobile Fixed 4-Item Bottom Navigation */}
      <nav
        data-mobile-nav="true"
        aria-label="شريط التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-30 bg-border pt-px masar-chamfer-top-md sheet-shadow md:hidden"
      >
        <div className="grid grid-cols-4 bg-surface masar-chamfer-top-md">
          {mobileNavItems.map((item) => {
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.id}
                to={item.href}
                className={cn(
                  'relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-label-sm transition-colors duration-[120ms]',
                  active ? 'font-semibold text-primary' : 'text-on-surface-muted'
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[3px] w-10 bg-primary"
                  />
                )}
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full',
                    active && 'masar-nav-icon-halo'
                  )}
                >
                  {item.icon}
                </span>
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export interface PublicPortalLayoutProps {
  portalBadge: string;
  portalSubtitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

/**
 * Isolated Zero-Login External Portal Layout (Blind Review Form 23 & External Examiner Form 19/22).
 * Contains ZU crest, portal badge, and ZERO admin sidebar.
 */
export function PublicPortalLayout({
  portalBadge,
  portalSubtitle = 'بوابة خارجية معزولة — لا تتطلب تسجيل دخول إداري',
  headerRight,
  children,
}: PublicPortalLayoutProps) {
  return (
    <div className="min-h-screen bg-canvas text-on-canvas">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/logos/zu-logo.png"
              alt="شعار جامعة الزاوية"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-headline text-headline-md leading-tight text-primary">
                  منصة مسار — جامعة الزاوية
                </p>
                <MasarBadge tone="info">{portalBadge}</MasarBadge>
              </div>
              <p className="mt-0.5 text-label-sm text-on-surface-muted">
                {portalSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {headerRight}
            <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#DDE2EA] bg-[#F8FAFC] px-2.5 py-1 text-label-sm text-[#54647B]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#003B8E]" strokeWidth={1.6} />
              <span>رابط مشفر مؤقت</span>
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
