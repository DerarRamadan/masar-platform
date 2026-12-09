import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import * as Popover from '@radix-ui/react-popover';
import * as Switch from '@radix-ui/react-switch';
import { Command } from 'cmdk';
import { Drawer as VaulDrawer } from 'vaul';
import {
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  FileText,
  GraduationCap,
  LogOut,
  Search,
  SlidersHorizontal,
  User,
  Users,
  X,
} from 'lucide-react';
import type { FontScale, MasarNotification } from '@/domain/schemas';
import { cn, getArabicMonogram } from '@/lib/utils';
import { MasarBadge, MasarButton } from './MasarPrimitives';
import type { NavItem } from './types';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isDesktop;
}

export interface MasarFontSizeControlProps {
  value: FontScale;
  onChange: (scale: FontScale) => void;
  compact?: boolean;
  fullWidth?: boolean;
  className?: string;
}

const FONT_SCALE_OPTIONS: ReadonlyArray<{ value: FontScale; label: string; shortLabel: string }> = [
  { value: '100', label: '100% عادي', shortLabel: 'عادي' },
  { value: '112.5', label: '112.5% كبير', shortLabel: 'كبير' },
  { value: '125', label: '125% كبير جدًا', shortLabel: 'كبير جدًا' },
];

/**
 * 3-tier global typography scale control for senior faculty accessibility.
 * Styled strictly in Masar double-wrapper 8px chamfers with #003B8E active state.
 */
export function MasarFontSizeControl({
  value,
  onChange,
  compact = false,
  fullWidth = false,
  className,
}: MasarFontSizeControlProps) {
  return (
    <div
      role="group"
      aria-label="تفضيل حجم الخط"
      data-font-size-control="true"
      className={cn(
        'inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm',
        fullWidth && 'w-full',
        className
      )}
    >
      <div
        className={cn(
          'inline-flex items-center gap-0.5 bg-[#FFFFFF] p-0.5 masar-chamfer-sm',
          fullWidth && 'w-full'
        )}
      >
        {FONT_SCALE_OPTIONS.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                'inline-flex items-center justify-center whitespace-nowrap font-medium masar-chamfer-sm transition-colors duration-[120ms]',
                fullWidth && 'flex-1',
                compact ? 'min-h-[34px] px-2.5 text-[12px]' : 'min-h-[38px] px-2.5 text-[12px] lg:text-[13px]',
                active
                  ? 'masar-btn-primary bg-[#003B8E] font-semibold text-white'
                  : 'bg-[#FFFFFF] text-[#1B2430] hover:bg-[#F3F5F8]'
              )}
            >
              {compact ? opt.shortLabel : opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface MasarUserMenuProps {
  trigger: ReactNode;
  userName: string;
  userRoleLabel: string;
  userEmail: string;
  fontScale: FontScale;
  onFontScaleChange: (scale: FontScale) => void;
  emailAlerts?: boolean;
  onToggleEmailAlerts?: (next: boolean) => void;
  onNavigate: (href: string) => void;
  onLogout: () => void;
  align?: 'start' | 'end';
  side?: 'top' | 'bottom';
}

function UserMenuBody({
  userName,
  userRoleLabel,
  userEmail,
  fontScale,
  onFontScaleChange,
  emailAlerts = true,
  onToggleEmailAlerts,
  onNavigate,
  onLogout,
  onClose,
}: Omit<MasarUserMenuProps, 'trigger' | 'align' | 'side'> & { onClose: () => void }) {
  const [prefsOpen, setPrefsOpen] = useState(false);

  const go = (href: string) => {
    onClose();
    onNavigate(href);
  };

  return (
    <div className="space-y-3 text-start">
      <div className="flex items-center gap-3 border-b border-divider pb-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] bg-primary font-title text-sm font-bold text-on-primary">
          {getArabicMonogram(userName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-title-sm font-semibold text-on-surface">{userName}</p>
          <p className="truncate text-label-sm text-on-surface-muted">{userRoleLabel}</p>
          <p dir="ltr" className="truncate text-end font-mono text-label-sm text-primary">
            {userEmail}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <button
          type="button"
          onClick={() => go('/profile')}
          className="flex min-h-[44px] w-full items-center gap-2.5 px-3 py-2 text-start text-label-lg text-on-surface masar-chamfer-sm transition-colors hover:bg-surface-hover"
        >
          <User className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
          <span>ملفي الشخصي وبياناتي</span>
        </button>

        <button
          type="button"
          onClick={() => go('/profile?tab=documents')}
          className="flex min-h-[44px] w-full items-center gap-2.5 px-3 py-2 text-start text-label-lg text-on-surface masar-chamfer-sm transition-colors hover:bg-surface-hover"
        >
          <FileText className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
          <span>ملفاتي ومستنداتي</span>
        </button>

        <button
          type="button"
          aria-expanded={prefsOpen}
          onClick={() => setPrefsOpen((p) => !p)}
          className="flex min-h-[44px] w-full items-center justify-between gap-2.5 px-3 py-2 text-start text-label-lg text-on-surface masar-chamfer-sm transition-colors hover:bg-surface-hover"
        >
          <span className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
            <span>تفضيلات العرض والخط</span>
          </span>
          <ChevronDown
            className={cn('h-4 w-4 text-on-surface-muted transition-transform', prefsOpen && 'rotate-180')}
            strokeWidth={1.6}
          />
        </button>

        {prefsOpen && (
          <div className="space-y-2.5 border border-divider bg-surface-subtle p-3 masar-chamfer-sm">
            <p className="text-label-sm font-semibold text-on-surface-muted">حجم خط المنصة</p>
            <MasarFontSizeControl value={fontScale} onChange={onFontScaleChange} compact fullWidth />
            {onToggleEmailAlerts && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-label-sm text-on-surface">تنبيهات البريد الجامعي</span>
                <Switch.Root
                  checked={emailAlerts}
                  onCheckedChange={onToggleEmailAlerts}
                  aria-label="تفعيل تنبيهات البريد الجامعي"
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border p-0.5 transition-colors',
                    emailAlerts ? 'justify-end bg-primary' : 'justify-start bg-[#CBD5E1]'
                  )}
                >
                  <Switch.Thumb className="block h-4 w-4 rounded-full bg-[#FFFFFF] transition-all" />
                </Switch.Root>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-divider pt-2">
        <button
          type="button"
          onClick={() => {
            onClose();
            onLogout();
          }}
          className="flex min-h-[44px] w-full items-center gap-2.5 px-3 py-2 text-start text-label-lg font-semibold text-[#B91C1C] masar-chamfer-sm transition-colors hover:bg-[#FEF2F2]"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#B91C1C]" strokeWidth={1.6} />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );
}

/**
 * User Account Menu: Radix Chamfered Popover on Desktop (>= 768px) and Vaul Bottom Sheet on Mobile (390px).
 */
export function MasarUserMenu({
  trigger,
  align = 'end',
  side = 'bottom',
  ...bodyProps
}: MasarUserMenuProps) {
  const [open, setOpen] = useState(false);
  const isDesktop = useIsDesktop();

  if (isDesktop) {
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align={align}
            side={side}
            sideOffset={8}
            className="z-50 w-80 popover-shadow focus:outline-none"
          >
            <div className="bg-[#D4D8DF] p-px masar-chamfer-md">
              <div className="bg-[#FFFFFF] p-4 masar-chamfer-md">
                <UserMenuBody {...bodyProps} onClose={() => setOpen(false)} />
              </div>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  return (
    <VaulDrawer.Root open={open} onOpenChange={setOpen} direction="bottom">
      <VaulDrawer.Trigger asChild>{trigger}</VaulDrawer.Trigger>
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/45" />
        <VaulDrawer.Content className="fixed inset-x-0 bottom-0 z-50 bg-[#D4D8DF] pt-px masar-chamfer-top-lg sheet-shadow focus:outline-none">
          <div className="max-h-[85dvh] overflow-y-auto bg-[#FFFFFF] px-4 pb-6 pt-3 masar-chamfer-top-lg">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="mb-3 flex items-center justify-between border-b border-divider pb-2.5">
              <VaulDrawer.Title className="text-title-md font-semibold text-on-surface">
                الحساب والملف الشخصي
              </VaulDrawer.Title>
              <button
                type="button"
                aria-label="إغلاق قائمة الحساب"
                onClick={() => setOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
              >
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>
            <UserMenuBody {...bodyProps} onClose={() => setOpen(false)} />
          </div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  );
}

export interface MasarNotificationsPopoverProps {
  notifications: MasarNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (href: string) => void;
}

const NOTIFICATION_TONE: Record<MasarNotification['severity'], 'info' | 'near-cap' | 'full-cap'> = {
  info: 'info',
  warning: 'near-cap',
  urgent: 'full-cap',
};

function NotificationsList({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
  onClose,
}: MasarNotificationsPopoverProps & { onClose: () => void }) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-3 text-start">
      <div className="flex items-center justify-between gap-2 border-b border-divider pb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-title-sm font-semibold text-on-surface">الإشعارات الأكاديمية</span>
          <span className="rounded-[3px] bg-active-bg px-1.5 py-0.5 font-mono text-label-sm font-semibold text-primary tabular-nums">
            {unreadCount}
          </span>
        </div>
        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={onMarkAllRead}
          className="inline-flex min-h-[34px] items-center gap-1 px-2 text-label-sm font-medium text-primary hover:bg-surface-hover disabled:opacity-45 masar-chamfer-sm"
        >
          <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>تحديد الكل كمقروء</span>
        </button>
      </div>

      {notifications.length === 0 ? (
        <p className="py-6 text-center text-body-sm text-on-surface-muted">لا توجد إشعارات حالياً.</p>
      ) : (
        <div className="max-h-80 space-y-1.5 overflow-y-auto">
          {notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onMarkRead(item.id);
                onClose();
                onNavigate(item.href);
              }}
              className={cn(
                'flex w-full flex-col gap-1 border border-divider p-3 text-start masar-chamfer-sm transition-colors hover:bg-surface-hover',
                item.read ? 'bg-[#FFFFFF]' : 'bg-active-bg/45'
              )}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <MasarBadge tone={NOTIFICATION_TONE[item.severity]}>{item.title}</MasarBadge>
                {!item.read && (
                  <span aria-label="غير مقروء" className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                )}
              </div>
              <p className="text-body-sm text-on-surface-muted">{item.body}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Academic Notification Center: Bell with live unread count -> Popover on Desktop / Vaul Sheet on Mobile.
 */
export function MasarNotificationsPopover(props: MasarNotificationsPopoverProps) {
  const [open, setOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const unreadCount = props.notifications.filter((n) => !n.read).length;

  const triggerButton = (
    <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
      <button
        type="button"
        aria-label={`الإشعارات (${unreadCount} غير مقروء)`}
        className="relative inline-flex h-[42px] w-[42px] md:h-[38px] md:w-[38px] items-center justify-center bg-[#FFFFFF] text-on-surface masar-chamfer-sm transition-colors hover:bg-surface-hover"
      >
        <Bell className="h-4 w-4 text-primary" strokeWidth={1.6} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 end-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B91C1C] px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums"
          >
            {unreadCount}
          </span>
        )}
      </button>
    </span>
  );

  if (isDesktop) {
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>{triggerButton}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="end" sideOffset={8} className="z-50 w-96 popover-shadow focus:outline-none">
            <div className="bg-[#D4D8DF] p-px masar-chamfer-md">
              <div className="bg-[#FFFFFF] p-4 masar-chamfer-md">
                <NotificationsList {...props} onClose={() => setOpen(false)} />
              </div>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  return (
    <VaulDrawer.Root open={open} onOpenChange={setOpen} direction="bottom">
      <VaulDrawer.Trigger asChild>{triggerButton}</VaulDrawer.Trigger>
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/45" />
        <VaulDrawer.Content className="fixed inset-x-0 bottom-0 z-50 bg-[#D4D8DF] pt-px masar-chamfer-top-lg sheet-shadow focus:outline-none">
          <div className="max-h-[85dvh] overflow-y-auto bg-[#FFFFFF] px-4 pb-6 pt-3 masar-chamfer-top-lg">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="mb-2 flex items-center justify-between">
              <VaulDrawer.Title className="text-title-md font-semibold text-on-surface">
                مركز الإشعارات
              </VaulDrawer.Title>
              <button
                type="button"
                aria-label="إغلاق الإشعارات"
                onClick={() => setOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
              >
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>
            <NotificationsList {...props} onClose={() => setOpen(false)} />
          </div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  );
}

export interface CommandPaletteFacultyItem {
  id: string;
  fullName: string;
  rank: string;
  totalLoad: number;
  maxQuota: number;
}

export interface CommandPaletteThesisItem {
  id: string;
  code: string;
  title: string;
  studentName: string;
}

export interface MasarCommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navItems: NavItem[];
  faculty: CommandPaletteFacultyItem[];
  theses: CommandPaletteThesisItem[];
  onNavigate: (href: string) => void;
}

/**
 * Global Ctrl+K / ⌘K Quick Search Palette using cmdk + Radix Dialog.
 */
export function MasarCommandPalette({
  open,
  onOpenChange,
  navItems,
  faculty,
  theses,
  onNavigate,
}: MasarCommandPaletteProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const selectAndGo = (href: string) => {
    onOpenChange(false);
    onNavigate(href);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/45" />
        <Dialog.Content
          aria-label="البحث السريع في منصة مسار"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] pointer-events-none focus:outline-none"
        >
          <div className="pointer-events-auto w-full max-w-2xl bg-[#D4D8DF] p-px masar-chamfer-lg popover-shadow">
            <div className="overflow-hidden bg-[#FFFFFF] masar-chamfer-lg">
              <Dialog.Title className="sr-only">البحث السريع (Ctrl+K)</Dialog.Title>
              <Command label="البحث السريع" className="w-full">
                <div className="flex items-center gap-2.5 border-b border-divider px-4 py-3">
                  <Search className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                  <Command.Input
                    autoFocus
                    placeholder="ابحث عن طالب، رسالة ماجستير، عضو هيئة تدريس، أو صفحة..."
                    className="w-full bg-transparent text-body-md text-on-surface placeholder:text-placeholder focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="إغلاق البحث"
                    onClick={() => onOpenChange(false)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
                  >
                    <X className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </div>

                <Command.List className="max-h-[60vh] overflow-y-auto p-2">
                  <Command.Empty className="px-4 py-8 text-center text-body-sm text-on-surface-muted">
                    لا توجد نتائج مطابقة لكلمة البحث.
                  </Command.Empty>

                  <Command.Group heading="صفحات المنصة" className="px-2 py-1 text-label-sm font-semibold text-on-surface-muted">
                    {navItems.map((item) => (
                      <Command.Item
                        key={item.id}
                        value={`${item.label} ${item.href}`}
                        onSelect={() => selectAndGo(item.href)}
                        className="mt-1 flex min-h-[42px] cursor-pointer items-center justify-between gap-2 px-3 py-2 text-body-sm text-on-surface masar-chamfer-sm aria-selected:bg-active-bg aria-selected:text-primary"
                      >
                        <span className="flex items-center gap-2.5">
                          {item.icon}
                          <span>{item.label}</span>
                        </span>
                        <span className="font-mono text-label-sm text-on-surface-muted" dir="ltr">
                          {item.href}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>

                  {faculty.length > 0 && (
                    <Command.Group heading="هيئة التدريس والسقف الوطني (7/7)" className="mt-2 border-t border-divider px-2 pt-2 text-label-sm font-semibold text-on-surface-muted">
                      {faculty.map((member) => {
                        const isFull = member.totalLoad >= member.maxQuota;
                        return (
                          <Command.Item
                            key={member.id}
                            value={`${member.fullName} ${member.rank}`}
                            onSelect={() => selectAndGo(`/faculty/${member.id}`)}
                            className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-3 py-2 text-body-sm text-on-surface masar-chamfer-sm aria-selected:bg-active-bg"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <Users className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                              <span className="truncate font-medium">{member.fullName}</span>
                              <span className="hidden text-label-sm text-on-surface-muted sm:inline">
                                · {member.rank}
                              </span>
                            </span>
                            <MasarBadge tone={isFull ? 'full-cap' : member.totalLoad >= 6 ? 'near-cap' : 'available'}>
                              <span className="font-mono tabular-nums">{member.totalLoad}/{member.maxQuota}</span>
                            </MasarBadge>
                          </Command.Item>
                        );
                      })}
                    </Command.Group>
                  )}

                  <Command.Group heading="الرسائل والطلبة" className="mt-2 border-t border-divider px-2 pt-2 text-label-sm font-semibold text-on-surface-muted">
                    {theses.slice(0, 12).map((th) => (
                      <Command.Item
                        key={th.id}
                        value={`${th.code} ${th.title} ${th.studentName}`}
                        onSelect={() => selectAndGo(`/supervision/theses/${th.id}`)}
                        className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-3 py-2 text-body-sm text-on-surface masar-chamfer-sm aria-selected:bg-active-bg"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <BookOpen className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                          <span className="truncate">{th.title}</span>
                        </span>
                        <span className="shrink-0 font-mono text-label-sm text-primary tabular-nums">
                          {th.studentName} · {th.code}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                </Command.List>
              </Command>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export interface MasarMobileMenuSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navItems: NavItem[];
  activePath: string;
  userName: string;
  userRoleLabel: string;
  fontScale: FontScale;
  onFontScaleChange: (scale: FontScale) => void;
  onOpenSearch: () => void;
  onNavigate: (href: string) => void;
  onLogout: () => void;
}

/**
 * Full-pages Mobile Navigation Bottom Sheet triggered by rightmost `القائمة` tab on 390px viewports.
 */
export function MasarMobileMenuSheet({
  open,
  onOpenChange,
  navItems,
  activePath,
  userName,
  userRoleLabel,
  fontScale,
  onFontScaleChange,
  onOpenSearch,
  onNavigate,
  onLogout,
}: MasarMobileMenuSheetProps) {
  const isRouteActive = (href: string): boolean => {
    if (href === '/') return activePath === '/';
    return activePath === href || activePath.startsWith(`${href}/`);
  };

  return (
    <VaulDrawer.Root open={open} onOpenChange={onOpenChange} direction="bottom">
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/45" />
        <VaulDrawer.Content
          data-mobile-menu-sheet="true"
          className="fixed inset-x-0 bottom-0 z-50 bg-[#D4D8DF] pt-px masar-chamfer-top-lg sheet-shadow focus:outline-none"
        >
          <div className="max-h-[85dvh] overflow-y-auto bg-[#FFFFFF] px-4 pb-6 pt-3 masar-chamfer-top-lg">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="mb-3 flex items-center justify-between border-b border-divider pb-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <GraduationCap className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.6} />
                <div className="min-w-0">
                  <VaulDrawer.Title className="truncate text-title-md font-semibold text-on-surface">
                    قائمة صفحات المنصة
                  </VaulDrawer.Title>
                  <p className="truncate text-label-sm text-on-surface-muted">
                    {userName} · {userRoleLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => onOpenChange(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
              >
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>

            <div className="mb-3">
              <MasarButton
                variant="secondary"
                fullWidth
                leadingIcon={<Search className="h-4 w-4 text-primary" strokeWidth={1.6} />}
                onClick={() => {
                  onOpenChange(false);
                  onOpenSearch();
                }}
              >
                بحث سريع في الطلبة، الأساتذة، والصفحات
              </MasarButton>
            </div>

            <div className="space-y-1.5">
              {navItems.map((item) => {
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.id}
                    to={item.href}
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      'flex min-h-[48px] items-center justify-between gap-3 border px-3.5 py-2.5 text-label-lg masar-chamfer-sm transition-colors',
                      active
                        ? 'border-primary bg-active-bg font-semibold text-primary'
                        : 'border-divider bg-[#FFFFFF] text-on-surface hover:bg-surface-hover'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="shrink-0 text-primary">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="rounded-[3px] bg-surface-subtle px-2 py-0.5 font-mono text-label-sm tabular-nums text-primary">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="mt-4 space-y-2 border-t border-divider pt-4">
              <p className="text-label-md font-semibold text-on-surface-muted">تكبير الخط للقراءة المريحة</p>
              <MasarFontSizeControl value={fontScale} onChange={onFontScaleChange} fullWidth />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-divider pt-4">
              <MasarButton
                variant="secondary"
                fullWidth
                leadingIcon={<User className="h-4 w-4" strokeWidth={1.6} />}
                onClick={() => {
                  onOpenChange(false);
                  onNavigate('/profile');
                }}
              >
                ملفي الشخصي
              </MasarButton>
              <MasarButton
                variant="destructive"
                fullWidth
                leadingIcon={<LogOut className="h-4 w-4" strokeWidth={1.6} />}
                onClick={() => {
                  onOpenChange(false);
                  onLogout();
                }}
              >
                تسجيل الخروج
              </MasarButton>
            </div>
          </div>
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  );
}
