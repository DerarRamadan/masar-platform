import { lazy, Suspense, useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router';
import {
  BookOpen,
  Building2,
  CalendarClock,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCog,
  Users,
} from 'lucide-react';
import {
  MasarAppShell,
  type BreadcrumbItem,
  type DemoRoleKey,
  type NavItem,
} from '@/components/masar';
import { getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import {
  useFacultyList,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useStudentsList,
  useThesesList,
  useUserPreferences,
  useUserProfile,
  useUpdateUserPreferences,
} from '@/hooks/queries/useMasarQueries';
import { applyFontScaleToDom, useUiStore } from '@/stores/useUiStore';
import { masarAuthApi } from '@/repositories';

const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'));
const CoordinatorDashboardPage = lazy(() => import('@/pages/dashboards/CoordinatorDashboardPage'));
const FacultyDashboardPage = lazy(() => import('@/pages/dashboards/FacultyDashboardPage'));
const StudentDashboardPage = lazy(() => import('@/pages/dashboards/StudentDashboardPage'));
const ThesesWorkbenchPage = lazy(() => import('@/pages/supervision/ThesesWorkbenchPage'));
const SmartMatchingLabPage = lazy(() => import('@/pages/supervision/SmartMatchingLabPage'));
const ThesisWorkspacePage = lazy(() => import('@/pages/supervision/ThesisWorkspacePage'));
const StudentAdvisorExplorerPage = lazy(() => import('@/pages/supervision/StudentAdvisorExplorerPage'));
const FacultyDirectoryPage = lazy(() => import('@/pages/faculty/FacultyDirectoryPage'));
const FacultyProfilePage = lazy(() => import('@/pages/faculty/FacultyProfilePage'));
const FacultySelfProfilePage = lazy(() => import('@/pages/faculty/FacultySelfProfilePage'));
const SchedulingStudioPage = lazy(() => import('@/pages/scheduling/SchedulingStudioPage'));
const CommitteesForm17Page = lazy(() => import('@/pages/scheduling/CommitteesForm17Page'));
const FacultyDatePickerForm19Page = lazy(() => import('@/pages/scheduling/FacultyDatePickerForm19Page'));
const StudentDefensePage = lazy(() => import('@/pages/scheduling/StudentDefensePage'));
const OfficialFormsCenterPage = lazy(() => import('@/pages/admin/OfficialFormsCenterPage'));
const UsersRoomsImportPage = lazy(() => import('@/pages/admin/UsersRoomsImportPage'));
const ReportsAuditLogPage = lazy(() => import('@/pages/admin/ReportsAuditLogPage'));
const SystemSettingsPage = lazy(() => import('@/pages/admin/SystemSettingsPage'));
const BlindReviewPortalPage = lazy(() => import('@/pages/external/BlindReviewPortalPage'));
const ExternalExaminerPortalPage = lazy(() => import('@/pages/external/ExternalExaminerPortalPage'));

function PageLoader() {
  return (
    <div className="flex min-h-[240px] items-center justify-center p-6 text-body-md text-on-surface-muted">
      جارٍ تحميل الصفحة...
    </div>
  );
}

const ROLE_META: Record<DemoRoleKey, { name: string; roleLabel: string; email: string; home: string }> = {
  coordinator: {
    name: 'د. زايد العربي خليفة',
    roleLabel: 'منسق الدراسات العليا',
    email: 'z.khalifa@zu.edu.ly',
    home: '/dashboard/coordinator',
  },
  faculty: {
    name: 'د. صلاح الدين ريحان',
    roleLabel: 'عضو هيئة تدريس',
    email: 's.rayhan@zu.edu.ly',
    home: '/dashboard/faculty',
  },
  student: {
    name: 'أحمد سالم الشيباني',
    roleLabel: 'طالب دراسات عليا',
    email: 'a.shaibani.pg@zu.edu.ly',
    home: '/dashboard/student',
  },
  blind_reviewer: {
    name: 'مقيم سري خارجي',
    roleLabel: 'نموذج 23',
    email: 'blind-review@zu.edu.ly',
    home: '/external/blind-review/blind-tok-2026-01',
  },
  external_examiner: {
    name: 'ممتحن خارجي',
    roleLabel: 'نموذج 19/22',
    email: 'examiner@zu.edu.ly',
    home: '/external/examiner/exam-tok-2026-01',
  },
};

const ROUTE_BREADCRUMBS: Record<string, { section: string; title: string }> = {
  '/dashboard/coordinator': { section: 'الرئيسية', title: 'لوحة منسق القسم' },
  '/dashboard/faculty': { section: 'الرئيسية', title: 'لوحة عضو هيئة التدريس' },
  '/dashboard/student': { section: 'الرئيسية', title: 'لوحة طالب الدراسات العليا' },
  '/supervision/theses': { section: 'الإشراف', title: 'الرسائل والإشراف' },
  '/supervision/smart-matching': { section: 'الإشراف', title: 'مختبر المطابقة الذكية' },
  '/supervision/student-advisors': { section: 'الإشراف', title: 'المشرفين ونموذج 13' },
  '/faculty/directory': { section: 'هيئة التدريس', title: 'دليل الأساتذة (7/7)' },
  '/faculty/profile': { section: 'الحساب الشخصي', title: 'ملفي الشخصي والأكاديمي' },
  '/profile': { section: 'الحساب الشخصي', title: 'ملفي الشخصي وبياناتي' },
  '/scheduling/studio': { section: 'الجدولة', title: 'استوديو الجدولة الآلية' },
  '/scheduling/committees': { section: 'الجدولة', title: 'لجان المناقشة (نموذج 17)' },
  '/scheduling/availability': { section: 'الجدولة', title: 'مواعيد الأعضاء (نموذج 19)' },
  '/scheduling/student-defense': { section: 'الجدولة', title: 'المناقشة والتعديلات' },
  '/admin/forms-center': { section: 'الإدارة', title: 'مركز النماذج الرسمية' },
  '/admin/users-rooms': { section: 'الإدارة', title: 'القاعات وبيانات CSV' },
  '/admin/reports-audit': { section: 'الإدارة', title: 'التقارير وسجل التدقيق' },
  '/admin/settings': { section: 'الإدارة', title: 'إعدادات النظام' },
};

function getHomeForRole(role: DemoRoleKey | null): string {
  switch (role) {
    case 'coordinator':
      return '/dashboard/coordinator';
    case 'faculty':
      return '/dashboard/faculty';
    case 'student':
      return '/dashboard/student';
    case 'blind_reviewer':
      return ROLE_META.blind_reviewer.home;
    case 'external_examiner':
      return ROLE_META.external_examiner.home;
    default:
      return '/login';
  }
}

function getNavItems(role: DemoRoleKey | null): NavItem[] {
  switch (role) {
    case 'student':
      return [
        { id: 'student-dash', label: 'لوحة الطالب', mobileLabel: 'لوحتي', href: '/dashboard/student', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'student-advisors', label: 'المشرفين ونموذج 13', mobileLabel: 'المشرفين', href: '/supervision/student-advisors', icon: <Users className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'student-defense', label: 'المناقشة والتعديلات', mobileLabel: 'المناقشة', href: '/scheduling/student-defense', icon: <GraduationCap className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'forms-center', label: 'النماذج الرسمية', mobileLabel: 'النماذج', href: '/admin/forms-center', icon: <FileText className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'profile', label: 'ملفي الشخصي', href: '/profile', icon: <UserCog className="h-4 w-4" strokeWidth={1.6} /> },
      ];
    case 'faculty':
      return [
        { id: 'faculty-dash', label: 'لوحة عضو التدريس', mobileLabel: 'الرئيسية', href: '/dashboard/faculty', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'theses', label: 'طلابي والإشراف', mobileLabel: 'الرسائل', href: '/supervision/theses', icon: <BookOpen className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'form19', label: 'مواعيد المناقشة (19)', mobileLabel: 'نموذج 19', href: '/scheduling/availability', icon: <CalendarClock className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'committees', label: 'لجان المناقشة (17)', mobileLabel: 'اللجان', href: '/scheduling/committees', icon: <ClipboardList className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'profile', label: 'ملفي الشخصي والأكاديمي', href: '/profile', icon: <UserCog className="h-4 w-4" strokeWidth={1.6} /> },
      ];
    case 'coordinator':
      return [
        { id: 'coord-dash', label: 'لوحة المنسق', mobileLabel: 'الرئيسية', href: '/dashboard/coordinator', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'theses', label: 'الرسائل والإشراف', mobileLabel: 'الرسائل', href: '/supervision/theses', icon: <BookOpen className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'matching', label: 'مختبر المطابقة', href: '/supervision/smart-matching', icon: <Sparkles className="h-4 w-4" strokeWidth={1.6} /> },
        { id: 'faculty-dir', label: 'هيئة التدريس (7/7)', mobileLabel: 'المشرفون', href: '/faculty/directory', icon: <Users className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'scheduling', label: 'استوديو الجدولة', mobileLabel: 'الجدولة', href: '/scheduling/studio', icon: <CalendarClock className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
        { id: 'committees', label: 'لجان المناقشة', href: '/scheduling/committees', icon: <ClipboardList className="h-4 w-4" strokeWidth={1.6} /> },
        { id: 'form19', label: 'مواعيد الأعضاء', href: '/scheduling/availability', icon: <GraduationCap className="h-4 w-4" strokeWidth={1.6} /> },
        { id: 'forms-center', label: 'النماذج الرسمية', href: '/admin/forms-center', icon: <FileText className="h-4 w-4" strokeWidth={1.6} /> },
        { id: 'users-rooms', label: 'القاعات وCSV', href: '/admin/users-rooms', icon: <Building2 className="h-4 w-4" strokeWidth={1.6} /> },
        { id: 'reports-audit', label: 'التقارير والتدقيق', href: '/admin/reports-audit', icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.6} /> },
        { id: 'admin-settings', label: 'إعدادات النظام', href: '/admin/settings', icon: <Settings className="h-4 w-4" strokeWidth={1.6} /> },
      ];
    default:
      return [];
  }
}

function buildBreadcrumbs(pathname: string, homeHref: string): BreadcrumbItem[] {
  const exact = ROUTE_BREADCRUMBS[pathname];
  if (exact) {
    return [{ label: 'منصة مسار', href: homeHref }, { label: exact.section }, { label: exact.title }];
  }
  if (pathname.startsWith('/supervision/theses/')) {
    return [{ label: 'منصة مسار', href: homeHref }, { label: 'الرسائل والإشراف', href: '/supervision/theses' }, { label: 'مساحة العمل التنفيذية' }];
  }
  if (pathname.startsWith('/faculty/')) {
    return [{ label: 'منصة مسار', href: homeHref }, { label: 'هيئة التدريس', href: '/faculty/directory' }, { label: 'ملف عضو هيئة التدريس' }];
  }
  return [{ label: 'منصة مسار', href: homeHref }, { label: 'لوحة التحكم' }];
}

function AuthenticatedShellLayout() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const demoRole = useUiStore((s) => s.demoRole);
  const activeUserId = useUiStore((s) => s.activeUserId);
  const isAuthenticated = useUiStore((s) => s.isAuthenticated);
  const authToken = useUiStore((s) => s.authToken);
  const fontScale = useUiStore((s) => s.fontScale);
  const setFontScale = useUiStore((s) => s.setFontScale);
  const setAuthenticatedSession = useUiStore((s) => s.setAuthenticatedSession);
  const logout = useUiStore((s) => s.logout);

  useEffect(() => {
    let cancelled = false;
    if (!isAuthenticated || !authToken) {
      masarAuthApi
        .getMe()
        .then(({ user }) => {
          if (cancelled) return;
          setAuthenticatedSession({
            role: user.role,
            userId: user.id,
            token: authToken,
            fontScale: user.fontSizeScale,
          });
        })
        .catch(() => {
          if (!cancelled) {
            logout();
            navigate('/login', { replace: true });
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authToken, setAuthenticatedSession, logout, navigate]);

  const safeRole: DemoRoleKey = demoRole ?? 'student';
  const safeUserId = activeUserId ?? '';
  const { data: userProfile } = useUserProfile(safeUserId);
  const { data: prefs } = useUserPreferences(safeUserId);
  const updatePrefs = useUpdateUserPreferences();
  const { data: notifications = [] } = useNotifications(safeRole);
  const markRead = useMarkNotificationRead(safeRole);
  const markAllRead = useMarkAllNotificationsRead(safeRole);
  const { data: facultyList = [] } = useFacultyList();
  const { data: studentsList = [] } = useStudentsList();
  const { data: thesesList = [] } = useThesesList();

  useEffect(() => {
    applyFontScaleToDom(fontScale);
  }, [fontScale]);

  useEffect(() => {
    if (!safeUserId) return;
    const stored = window.localStorage.getItem(`masar_font_scale_${safeUserId}`);
    if (!stored && prefs?.fontScale && prefs.fontScale !== fontScale) {
      setFontScale(prefs.fontScale, safeUserId);
    }
  }, [safeUserId, prefs?.fontScale, fontScale, setFontScale]);

  const meta = ROLE_META[safeRole];
  const displayName = userProfile?.fullName ?? meta.name;
  const email = userProfile?.email ?? meta.email;

  const facultySearchItems = useMemo(
    () =>
      safeRole !== 'coordinator'
        ? []
        : facultyList.map((f) => ({
            id: f.id,
            fullName: f.fullName,
            rank: f.rank,
            totalLoad: getFacultyTotalLoad(f),
            maxQuota: NATIONAL_SUPERVISION_CAP,
          })),
    [facultyList, safeRole],
  );

  const thesisSearchItems = useMemo(() => {
    const stuMap = new Map(studentsList.map((s) => [s.id, s.fullName]));
    return thesesList.map((t) => ({
      id: t.id,
      code: t.code,
      title: t.title,
      studentName: stuMap.get(t.studentId) ?? (safeRole === 'student' ? displayName : 'طالب دراسات عليا'),
    }));
  }, [thesesList, studentsList, safeRole, displayName]);

  const handleFontScaleChange = (nextScale: typeof fontScale) => {
    setFontScale(nextScale, safeUserId || undefined);
    if (safeUserId) {
      updatePrefs.mutate({ userId: safeUserId, fontScale: nextScale });
    }
  };

  if (!isAuthenticated || !demoRole) {
    return null;
  }

  return (
    <MasarAppShell
      navItems={getNavItems(demoRole)}
      activePath={location.pathname}
      breadcrumbs={buildBreadcrumbs(location.pathname, meta.home)}
      userDisplayName={displayName}
      userRoleLabel={meta.roleLabel}
      userEmail={email}
      fontScale={fontScale}
      onFontScaleChange={handleFontScaleChange}
      emailAlerts={prefs?.emailAlerts ?? true}
      onToggleEmailAlerts={(next) => safeUserId && updatePrefs.mutate({ userId: safeUserId, emailAlerts: next })}
      notifications={notifications}
      onMarkNotificationRead={(id) => markRead.mutate(id)}
      onMarkAllNotificationsRead={() => markAllRead.mutate()}
      facultySearchItems={facultySearchItems}
      thesisSearchItems={thesisSearchItems}
      onNavigate={(href) => navigate(href)}
      onLogout={() => {
        void masarAuthApi.logout();
        queryClient.clear();
        logout();
        navigate('/login');
      }}
    >
      <Outlet />
    </MasarAppShell>
  );
}

function RequireRole({ allowed, children }: { allowed: ReadonlyArray<DemoRoleKey>; children: React.ReactNode }) {
  const demoRole = useUiStore((s) => s.demoRole);
  const isAuthenticated = useUiStore((s) => s.isAuthenticated);
  if (!isAuthenticated || !demoRole) {
    return <Navigate to="/login" replace />;
  }
  if (!allowed.includes(demoRole)) {
    return <Navigate to={getHomeForRole(demoRole)} replace />;
  }
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

function RoleHomeRedirect() {
  const demoRole = useUiStore((s) => s.demoRole);
  const isAuthenticated = useUiStore((s) => s.isAuthenticated);
  return <Navigate to={isAuthenticated && demoRole ? getHomeForRole(demoRole) : '/login'} replace />;
}

export const router = createBrowserRouter([
  { path: '/', element: <RoleHomeRedirect /> },
  { path: '/login', element: <Suspense fallback={<PageLoader />}><LoginPage /></Suspense> },
  { path: '/reset-password', element: <Suspense fallback={<PageLoader />}><ResetPasswordPage /></Suspense> },
  { path: '/external/blind-review/:token', element: <Suspense fallback={<PageLoader />}><BlindReviewPortalPage /></Suspense> },
  { path: '/external/examiner/:token', element: <Suspense fallback={<PageLoader />}><ExternalExaminerPortalPage /></Suspense> },
  {
    element: <AuthenticatedShellLayout />,
    children: [
      { path: '/dashboard/coordinator', element: <RequireRole allowed={['coordinator']}><CoordinatorDashboardPage /></RequireRole> },
      { path: '/dashboard/faculty', element: <RequireRole allowed={['faculty']}><FacultyDashboardPage /></RequireRole> },
      { path: '/dashboard/student', element: <RequireRole allowed={['student']}><StudentDashboardPage /></RequireRole> },
      { path: '/supervision/theses', element: <RequireRole allowed={['coordinator', 'faculty']}><ThesesWorkbenchPage /></RequireRole> },
      { path: '/supervision/smart-matching', element: <RequireRole allowed={['coordinator']}><SmartMatchingLabPage /></RequireRole> },
      { path: '/supervision/theses/:id', element: <RequireRole allowed={['coordinator', 'faculty', 'student']}><ThesisWorkspacePage /></RequireRole> },
      { path: '/supervision/student-advisors', element: <RequireRole allowed={['student']}><StudentAdvisorExplorerPage /></RequireRole> },
      { path: '/faculty/directory', element: <RequireRole allowed={['coordinator']}><FacultyDirectoryPage /></RequireRole> },
      { path: '/faculty/profile', element: <RequireRole allowed={['coordinator', 'faculty', 'student']}><FacultySelfProfilePage /></RequireRole> },
      { path: '/profile', element: <RequireRole allowed={['coordinator', 'faculty', 'student']}><FacultySelfProfilePage /></RequireRole> },
      { path: '/faculty/:id', element: <RequireRole allowed={['coordinator']}><FacultyProfilePage /></RequireRole> },
      { path: '/scheduling/studio', element: <RequireRole allowed={['coordinator']}><SchedulingStudioPage /></RequireRole> },
      { path: '/scheduling/committees', element: <RequireRole allowed={['coordinator', 'faculty']}><CommitteesForm17Page /></RequireRole> },
      { path: '/scheduling/availability', element: <RequireRole allowed={['coordinator', 'faculty']}><FacultyDatePickerForm19Page /></RequireRole> },
      { path: '/scheduling/student-defense', element: <RequireRole allowed={['student']}><StudentDefensePage /></RequireRole> },
      { path: '/admin/forms-center', element: <RequireRole allowed={['coordinator', 'student']}><OfficialFormsCenterPage /></RequireRole> },
      { path: '/admin/users-rooms', element: <RequireRole allowed={['coordinator']}><UsersRoomsImportPage /></RequireRole> },
      { path: '/admin/reports-audit', element: <RequireRole allowed={['coordinator']}><ReportsAuditLogPage /></RequireRole> },
      { path: '/admin/settings', element: <RequireRole allowed={['coordinator']}><SystemSettingsPage /></RequireRole> },
    ],
  },
  { path: '*', element: <RoleHomeRedirect /> },
]);
