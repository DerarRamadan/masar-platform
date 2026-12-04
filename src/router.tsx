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
  UserCog,
  Sparkles,
  Users,
} from 'lucide-react';
import { MasarAppShell, type DemoRoleKey, type NavItem } from '@/components/masar';
import { useResetDemoData } from '@/hooks/queries/useMasarQueries';
import { useUiStore } from '@/stores/useUiStore';

import { LoginPage } from '@/pages/auth/LoginPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { CoordinatorDashboardPage } from '@/pages/dashboards/CoordinatorDashboardPage';
import { FacultyDashboardPage } from '@/pages/dashboards/FacultyDashboardPage';
import { StudentDashboardPage } from '@/pages/dashboards/StudentDashboardPage';
import { ThesesWorkbenchPage } from '@/pages/supervision/ThesesWorkbenchPage';
import { SmartMatchingLabPage } from '@/pages/supervision/SmartMatchingLabPage';
import { ThesisWorkspacePage } from '@/pages/supervision/ThesisWorkspacePage';
import { StudentAdvisorExplorerPage } from '@/pages/supervision/StudentAdvisorExplorerPage';
import { FacultyDirectoryPage } from '@/pages/faculty/FacultyDirectoryPage';
import { FacultyProfilePage } from '@/pages/faculty/FacultyProfilePage';
import { FacultySelfProfilePage } from '@/pages/faculty/FacultySelfProfilePage';
import { SchedulingStudioPage } from '@/pages/scheduling/SchedulingStudioPage';
import { CommitteesForm17Page } from '@/pages/scheduling/CommitteesForm17Page';
import { FacultyDatePickerForm19Page } from '@/pages/scheduling/FacultyDatePickerForm19Page';
import { StudentDefensePage } from '@/pages/scheduling/StudentDefensePage';
import { OfficialFormsCenterPage } from '@/pages/admin/OfficialFormsCenterPage';
import { UsersRoomsImportPage } from '@/pages/admin/UsersRoomsImportPage';
import { ReportsAuditLogPage } from '@/pages/admin/ReportsAuditLogPage';
import { SystemSettingsPage } from '@/pages/admin/SystemSettingsPage';
import { BlindReviewPortalPage } from '@/pages/external/BlindReviewPortalPage';
import { ExternalExaminerPortalPage } from '@/pages/external/ExternalExaminerPortalPage';

const ROLE_HOME_ROUTES: Record<DemoRoleKey, string> = {
  coordinator: '/dashboard/coordinator',
  faculty: '/dashboard/faculty',
  student: '/dashboard/student',
  blind_reviewer: '/external/blind-review/blind-tok-2026-01',
  external_examiner: '/external/examiner/exam-tok-2026-01',
};

const ROLE_META: Record<DemoRoleKey, { name: string; subtitle: string }> = {
  coordinator: { name: 'د. زايد العربي خليفة', subtitle: 'منسق الدراسات العليا — هندسة البرمجيات' },
  faculty: { name: 'د. صلاح الدين ريحان', subtitle: 'عضو هيئة تدريس — كلية تقنية المعلومات' },
  student: { name: 'أحمد سالم الشريف', subtitle: 'طالب ماجستير — قسم هندسة البرمجيات' },
  blind_reviewer: { name: 'مقيم سري خارجي', subtitle: 'بوابة التقييم السري (نموذج 23)' },
  external_examiner: { name: 'ممتحن خارجي', subtitle: 'بوابة الممتحن الخارجي (نموذج 19/22)' },
};

function getNavItems(role: DemoRoleKey): NavItem[] {
  if (role === 'student') {
    return [
      { id: 'student-dash', label: 'لوحة الطالب', path: '/dashboard/student', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
      { id: 'student-advisors', label: 'استكشاف المشرفين ونموذج 13', path: '/supervision/student-advisors', icon: <Users className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
      { id: 'student-defense', label: 'المناقشة والتعديلات', path: '/scheduling/student-defense', icon: <GraduationCap className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
      { id: 'forms-center', label: 'النماذج الرسمية PDF', path: '/admin/forms-center', icon: <FileText className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
    ];
  }
  if (role === 'faculty') {
    return [
      { id: 'faculty-dash', label: 'لوحة عضو التدريس', path: '/dashboard/faculty', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
      { id: 'theses', label: 'الرسائل والإشراف', path: '/supervision/theses', icon: <BookOpen className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
      { id: 'form19', label: 'اختيار 3 مواعيد (نموذج 19)', path: '/scheduling/availability', icon: <CalendarClock className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
      { id: 'faculty-dir', label: 'سجل السقف الوطني 7/7', path: '/faculty/directory', icon: <Users className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
      { id: 'faculty-self-profile', label: 'ملفي الأكاديمي والنصاب 7/7', path: '/faculty/profile', icon: <UserCog className="h-4 w-4" strokeWidth={1.6} /> },
      { id: 'committees', label: 'لجان المناقشة (نموذج 17)', path: '/scheduling/committees', icon: <ClipboardList className="h-4 w-4" strokeWidth={1.6} /> },
    ];
  }
  return [
    { id: 'coord-dash', label: 'لوحة المنسق', path: '/dashboard/coordinator', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
    { id: 'theses', label: 'منصة الرسائل والإشراف', path: '/supervision/theses', icon: <BookOpen className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
    { id: 'matching', label: 'مختبر المطابقة الذكية', path: '/supervision/smart-matching', icon: <Sparkles className="h-4 w-4" strokeWidth={1.6} /> },
    { id: 'faculty-dir', label: 'هيئة التدريس والسقف 7/7', path: '/faculty/directory', icon: <Users className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
    { id: 'scheduling', label: 'استوديو الجدولة (OR-Tools)', path: '/scheduling/studio', icon: <CalendarClock className="h-4 w-4" strokeWidth={1.6} />, mobilePrimary: true },
    { id: 'committees', label: 'لجان المناقشة (نموذج 17)', path: '/scheduling/committees', icon: <ClipboardList className="h-4 w-4" strokeWidth={1.6} /> },
    { id: 'form19', label: 'مواعيد الأعضاء (نموذج 19)', path: '/scheduling/availability', icon: <GraduationCap className="h-4 w-4" strokeWidth={1.6} /> },
    { id: 'forms-center', label: 'مركز النماذج الرسمية 6 PDF', path: '/admin/forms-center', icon: <FileText className="h-4 w-4" strokeWidth={1.6} /> },
    { id: 'users-rooms', label: 'القاعات والاستيراد CSV', path: '/admin/users-rooms', icon: <Building2 className="h-4 w-4" strokeWidth={1.6} /> },
    { id: 'reports-audit', label: 'التقارير وسجل التدقيق', path: '/admin/reports-audit', icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.6} /> },
    { id: 'admin-settings', label: 'الثوابت الأكاديمية والإعدادات', path: '/admin/settings', icon: <Settings className="h-4 w-4" strokeWidth={1.6} /> },
  ];
}

function AuthenticatedShellLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const demoRole = useUiStore((state) => state.demoRole);
  const setDemoRole = useUiStore((state) => state.setDemoRole);
  const resetDemoMutation = useResetDemoData();

  const meta = ROLE_META[demoRole];

  const handleRoleChange = (nextRole: DemoRoleKey) => {
    setDemoRole(nextRole);
    navigate(ROLE_HOME_ROUTES[nextRole]);
  };

  const handleResetDemo = () => {
    resetDemoMutation.mutate();
  };

  return (
    <MasarAppShell
      navItems={getNavItems(demoRole)}
      activePath={location.pathname}
      demoRole={demoRole}
      onDemoRoleChange={handleRoleChange}
      onResetDemoData={handleResetDemo}
      userDisplayName={meta.name}
      userSubtitle={meta.subtitle}
    >
      <Outlet />
    </MasarAppShell>
  );
}

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard/coordinator" replace /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/external/blind-review/:token', element: <BlindReviewPortalPage /> },
  { path: '/external/examiner/:token', element: <ExternalExaminerPortalPage /> },
  {
    element: <AuthenticatedShellLayout />,
    children: [
      { path: '/dashboard/coordinator', element: <CoordinatorDashboardPage /> },
      { path: '/dashboard/faculty', element: <FacultyDashboardPage /> },
      { path: '/dashboard/student', element: <StudentDashboardPage /> },
      { path: '/supervision/theses', element: <ThesesWorkbenchPage /> },
      { path: '/supervision/smart-matching', element: <SmartMatchingLabPage /> },
      { path: '/supervision/theses/:id', element: <ThesisWorkspacePage /> },
      { path: '/supervision/student-advisors', element: <StudentAdvisorExplorerPage /> },
      { path: '/faculty/directory', element: <FacultyDirectoryPage /> },
      { path: '/faculty/profile', element: <FacultySelfProfilePage /> },
      { path: '/faculty/:id', element: <FacultyProfilePage /> },
      { path: '/scheduling/studio', element: <SchedulingStudioPage /> },
      { path: '/scheduling/committees', element: <CommitteesForm17Page /> },
      { path: '/scheduling/availability', element: <FacultyDatePickerForm19Page /> },
      { path: '/scheduling/student-defense', element: <StudentDefensePage /> },
      { path: '/admin/forms-center', element: <OfficialFormsCenterPage /> },
      { path: '/admin/users-rooms', element: <UsersRoomsImportPage /> },
      { path: '/admin/reports-audit', element: <ReportsAuditLogPage /> },
      { path: '/admin/settings', element: <SystemSettingsPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/dashboard/coordinator" replace /> },
]);
