import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  LayoutGrid,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { FontScale, MasarNotification } from '@/domain/schemas';
import { cn, getArabicMonogram } from '@/lib/utils';
import { applyFontScaleToDom, useUiStore } from '@/stores/useUiStore';
import {
  MasarCommandPalette,
  MasarFontSizeControl,
  MasarMobileMenuSheet,
  MasarNotificationsPopover,
  MasarUserMenu,
  type CommandPaletteFacultyItem,
  type CommandPaletteThesisItem,
} from './MasarAccountChrome';
import { MasarBadge } from './MasarPrimitives';
import type { NavItem } from './types';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface MasarAppShellProps {
  navItems: NavItem[];
  activePath: string;
  breadcrumbs: BreadcrumbItem[];
  userDisplayName: string;
  userRoleLabel: string;
  userEmail: string;
  fontScale: FontScale;
  onFontScaleChange: (scale: FontScale) => void;
  emailAlerts?: boolean;
  onToggleEmailAlerts?: (next: boolean) => void;
  notifications: MasarNotification[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  facultySearchItems: CommandPaletteFacultyItem[];
  thesisSearchItems: CommandPaletteThesisItem[];
  onNavigate: (href: string) => void;
  onLogout: () => void;
  children: ReactNode;
}

/**
 * Right-Side Chamfer-Following Royal Bracket SVG overlay for the active desktop sidebar item.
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
  breadcrumbs,
  userDisplayName,
  userRoleLabel,
  userEmail,
  fontScale,
  onFontScaleChange,
  emailAlerts,
  onToggleEmailAlerts,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  facultySearchItems,
  thesisSearchItems,
  onNavigate,
  onLogout,
  children,
}: MasarAppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const primaryPool = navItems.filter((item) => item.mobilePrimary);
  const mobileNavItems = (primaryPool.length >= 4 ? primaryPool : navItems).slice(0, 4);

  const isRouteActive = (href: string): boolean => {
    if (href === '/') return activePath === '/';
    return activePath === href || activePath.startsWith(`${href}/`);
  };

  const cycleFontScale = () => {
    const next: FontScale =
      fontScale === '100' ? '112.5' : fontScale === '112.5' ? '125' : '100';
    onFontScaleChange(next);
  };

  return (
    <div className="min-h-screen bg-canvas text-on-canvas">
      {/* Desktop 252px Start-Side (Right in RTL) Editorial Sidebar — 100% Authentic System */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[252px] flex-col border-e border-border bg-[#FFFFFF] md:flex">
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
                      'relative z-10 shrink-0 rounded-[3px] px-1.5 py-0.5 font-mono text-label-sm tabular-nums',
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

        {/* Interactive User Profile Footer Trigger */}
        <div className="border-t border-divider bg-surface-subtle p-3">
          <MasarUserMenu
            align="start"
            side="top"
            userName={userDisplayName}
            userRoleLabel={userRoleLabel}
            userEmail={userEmail}
            fontScale={fontScale}
            onFontScaleChange={onFontScaleChange}
            emailAlerts={emailAlerts}
            onToggleEmailAlerts={onToggleEmailAlerts}
            onNavigate={onNavigate}
            onLogout={onLogout}
            trigger={
              <button
                type="button"
                data-user-menu-trigger="sidebar"
                aria-label="قائمة الحساب الشخصي"
                className="flex min-h-[52px] w-full items-center justify-between gap-2.5 bg-[#FFFFFF] p-2.5 text-start border border-border masar-chamfer-md transition-colors hover:border-primary/50 hover:bg-surface-hover"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-primary font-title text-sm font-bold text-on-primary">
                    {getArabicMonogram(userDisplayName)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-label-md font-semibold text-on-surface">
                      {userDisplayName}
                    </span>
                    <span className="block truncate text-label-sm text-on-surface-muted">
                      {userRoleLabel}
                    </span>
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-on-surface-muted" strokeWidth={1.6} />
              </button>
            }
          />
        </div>
      </aside>

      {/* Mobile 56px Top Bar (390px) — Zero Demo Switcher, Fast Font Toggle + Notifications + User Avatar */}
      <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between gap-2 border-b border-border bg-[#FFFFFF] px-3 py-1.5 md:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <img
            src="/logos/zu-logo.png"
            alt="شعار جامعة الزاوية"
            className="h-8 w-8 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate font-headline text-[18px] font-bold leading-tight text-primary">
              منصة مسار
            </p>
            <p className="truncate text-[11px] text-on-surface-muted">
              {userRoleLabel}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
            <button
              type="button"
              onClick={cycleFontScale}
              aria-label={`تبديل حجم الخط (الحالي ${fontScale}%)`}
              className={cn(
                'inline-flex h-[42px] min-w-[44px] items-center justify-center px-2 text-[13px] font-bold masar-chamfer-sm transition-colors',
                fontScale === '100'
                  ? 'bg-[#FFFFFF] text-primary hover:bg-surface-hover'
                  : 'masar-btn-primary bg-[#003B8E] text-white'
              )}
            >
              <span>أ+</span>
            </button>
          </span>

          <MasarNotificationsPopover
            notifications={notifications}
            onMarkRead={onMarkNotificationRead}
            onMarkAllRead={onMarkAllNotificationsRead}
            onNavigate={onNavigate}
          />

          <MasarUserMenu
            align="end"
            side="bottom"
            userName={userDisplayName}
            userRoleLabel={userRoleLabel}
            userEmail={userEmail}
            fontScale={fontScale}
            onFontScaleChange={onFontScaleChange}
            emailAlerts={emailAlerts}
            onToggleEmailAlerts={onToggleEmailAlerts}
            onNavigate={onNavigate}
            onLogout={onLogout}
            trigger={
              <button
                type="button"
                data-user-menu-trigger="mobile"
                aria-label="حساب المستخدم"
                className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[3px] bg-primary font-title text-sm font-bold text-on-primary"
              >
                {getArabicMonogram(userDisplayName)}
              </button>
            }
          />
        </div>
      </header>

      {/* Main Fluid Workspace */}
      <main className="min-h-screen pb-24 md:ms-[252px] md:pb-8">
        {/* Slim Desktop Top Utility Bar */}
        <div
          data-top-utility-bar="true"
          className="sticky top-0 z-20 hidden min-h-[52px] items-center justify-between gap-4 border-b border-[#E2DFD9] bg-[#FFFFFF] px-4 py-1.5 lg:px-6 md:flex"
        >
          {/* Breadcrumbs */}
          <nav aria-label="مسار التنقل" className="flex min-w-0 items-center gap-1.5 text-[13px] text-on-surface-muted">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <span key={`${crumb.label}-${idx}`} className="flex min-w-0 items-center gap-1.5">
                  {idx > 0 && <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-placeholder" strokeWidth={1.6} />}
                  {crumb.href && !isLast ? (
                    <Link to={crumb.href} className="truncate hover:text-primary">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={cn('truncate', isLast && 'font-semibold text-on-surface')}>
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>

          {/* Search + Global Font Scale + Notifications + User Avatar */}
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
              <button
                type="button"
                data-command-trigger="true"
                onClick={() => setCommandOpen(true)}
                aria-label="فتح البحث السريع (Ctrl+K)"
                className="inline-flex min-h-[38px] items-center gap-2 bg-[#FFFFFF] px-3 text-[13px] text-on-surface-muted masar-chamfer-sm transition-colors hover:bg-surface-hover hover:text-on-surface"
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.6} />
                <span className="whitespace-nowrap">بحث سريع</span>
                <kbd
                  dir="ltr"
                  className="hidden rounded-[3px] border border-divider bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-on-surface-muted xl:inline"
                >
                  Ctrl+K
                </kbd>
              </button>
            </span>

            <MasarFontSizeControl value={fontScale} onChange={onFontScaleChange} />

            <MasarNotificationsPopover
              notifications={notifications}
              onMarkRead={onMarkNotificationRead}
              onMarkAllRead={onMarkAllNotificationsRead}
              onNavigate={onNavigate}
            />

            <MasarUserMenu
              align="end"
              side="bottom"
              userName={userDisplayName}
              userRoleLabel={userRoleLabel}
              userEmail={userEmail}
              fontScale={fontScale}
              onFontScaleChange={onFontScaleChange}
              emailAlerts={emailAlerts}
              onToggleEmailAlerts={onToggleEmailAlerts}
              onNavigate={onNavigate}
              onLogout={onLogout}
              trigger={
                <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
                  <button
                    type="button"
                    data-user-menu-trigger="topbar"
                    aria-label="فتح قائمة الملف الشخصي"
                    className="inline-flex min-h-[38px] items-center gap-2 bg-[#FFFFFF] ps-1.5 pe-2.5 text-start masar-chamfer-sm transition-colors hover:bg-surface-hover"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] bg-primary font-title text-xs font-bold text-on-primary">
                      {getArabicMonogram(userDisplayName)}
                    </span>
                    <span className="hidden max-w-[130px] truncate text-[13px] font-medium text-on-surface xl:inline">
                      {userDisplayName}
                    </span>
                  </button>
                </span>
              }
            />
          </div>
        </div>

        {/* Fluid Page Body */}
        <div className="w-full max-w-[1600px] px-4 py-5">
          {children}
        </div>
      </main>

      {/* Mobile Fixed 5-Item Bottom Navigation (5th / Far-Left in RTL: القائمة) */}
      <nav
        data-mobile-nav="true"
        aria-label="شريط التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-30 bg-[#D4D8DF] pt-px masar-chamfer-top-md sheet-shadow md:hidden"
      >
        <div className="grid grid-cols-5 bg-[#FFFFFF] pb-[env(safe-area-inset-bottom)] masar-chamfer-top-md">
          {/* 4 Core Primary Role Tabs (Positions 1..4 from Right in RTL) */}
          {mobileNavItems.map((item) => {
            const active = isRouteActive(item.href) && !mobileMenuOpen;
            return (
              <Link
                key={item.id}
                to={item.href}
                className={cn(
                  'relative flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 py-2 transition-colors duration-[120ms]',
                  active ? 'font-semibold text-primary' : 'text-on-surface-muted'
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[3px] w-9 bg-[#38BDF8]"
                  />
                )}
                <span
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-full',
                    active && 'masar-nav-icon-halo'
                  )}
                >
                  {item.icon}
                </span>
                <span className="max-w-full truncate text-[10.5px] leading-tight">
                  {item.mobileLabel ?? item.label}
                </span>
              </Link>
            );
          })}

          {/* 5th Tab (Far-Left in RTL): Full Pages Menu */}
          <button
            type="button"
            data-mobile-menu-tab="true"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="القائمة الكاملة لصفحات المنصة"
            className={cn(
              'relative flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 py-2 transition-colors duration-[120ms]',
              mobileMenuOpen ? 'font-semibold text-primary' : 'text-on-surface-muted'
            )}
          >
            {mobileMenuOpen && (
              <span aria-hidden="true" className="absolute top-0 h-[3px] w-9 bg-[#38BDF8]" />
            )}
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full',
                mobileMenuOpen && 'masar-nav-icon-halo'
              )}
            >
              <LayoutGrid className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <span className="max-w-full truncate text-[10.5px] leading-tight">القائمة</span>
          </button>
        </div>
      </nav>

      {/* Mobile Full-Pages Bottom Sheet & Ctrl+K Command Palette */}
      <MasarMobileMenuSheet
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        navItems={navItems}
        activePath={activePath}
        userName={userDisplayName}
        userRoleLabel={userRoleLabel}
        fontScale={fontScale}
        onFontScaleChange={onFontScaleChange}
        onOpenSearch={() => setCommandOpen(true)}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />

      <MasarCommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        navItems={navItems}
        faculty={facultySearchItems}
        theses={thesisSearchItems}
        onNavigate={onNavigate}
      />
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
  const fontScale = useUiStore((s) => s.fontScale);
  const setFontScale = useUiStore((s) => s.setFontScale);

  const cyclePortalFontScale = () => {
    const next: FontScale =
      fontScale === '100' ? '112.5' : fontScale === '112.5' ? '125' : '100';
    applyFontScaleToDom(next);
    setFontScale(next);
  };

  return (
    <div className="min-h-screen bg-canvas text-on-canvas">
      <header className="border-b border-border bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/logos/zu-logo.png"
              alt="شعار جامعة الزاوية"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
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

          <div className="flex flex-wrap items-center gap-2">
            {headerRight}
            <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
              <button
                type="button"
                data-portal-font-toggle="true"
                onClick={cyclePortalFontScale}
                aria-label={`تكبير حجم الخط (الحالي ${fontScale}%)`}
                className={cn(
                  'inline-flex min-h-[40px] min-w-[44px] items-center justify-center px-2.5 text-[13px] font-bold masar-chamfer-sm transition-colors',
                  fontScale === '100'
                    ? 'bg-[#FFFFFF] text-primary hover:bg-surface-hover'
                    : 'masar-btn-primary bg-[#003B8E] text-white'
                )}
              >
                <span>أ+</span>
              </button>
            </span>

            <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
              <Link
                to="/login"
                data-portal-back-login="true"
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap bg-[#FFFFFF] px-3 py-1.5 text-label-sm font-semibold text-primary masar-chamfer-sm transition-colors hover:bg-surface-hover"
              >
                <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                <span>العودة لتسجيل الدخول</span>
              </Link>
            </span>

            <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
              <span className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap bg-surface-subtle px-2.5 py-1 text-label-sm text-on-surface-muted masar-chamfer-sm">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.6} />
                <span>رابط مشفر مؤقت</span>
              </span>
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
