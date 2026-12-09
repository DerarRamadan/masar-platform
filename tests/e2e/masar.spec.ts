import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const AUTH_ROUTES = [
  { slug: 'dashboard-coordinator', path: '/dashboard/coordinator' },
  { slug: 'dashboard-faculty', path: '/dashboard/faculty' },
  { slug: 'dashboard-student', path: '/dashboard/student' },
  { slug: 'supervision-theses', path: '/supervision/theses' },
  { slug: 'supervision-smart-matching', path: '/supervision/smart-matching' },
  { slug: 'supervision-thesis-detail', path: '/supervision/theses/th-01' },
  { slug: 'supervision-student-advisors', path: '/supervision/student-advisors' },
  { slug: 'faculty-directory', path: '/faculty/directory' },
  { slug: 'faculty-self-profile', path: '/faculty/profile' },
  { slug: 'profile', path: '/profile' },
  { slug: 'faculty-profile', path: '/faculty/fac-01' },
  { slug: 'scheduling-studio', path: '/scheduling/studio' },
  { slug: 'scheduling-committees', path: '/scheduling/committees' },
  { slug: 'scheduling-availability', path: '/scheduling/availability' },
  { slug: 'scheduling-student-defense', path: '/scheduling/student-defense' },
  { slug: 'admin-forms-center', path: '/admin/forms-center' },
  { slug: 'admin-users-rooms', path: '/admin/users-rooms' },
  { slug: 'admin-reports-audit', path: '/admin/reports-audit' },
  { slug: 'admin-settings', path: '/admin/settings' },
];

const PUBLIC_ROUTES = [
  { slug: 'login', path: '/login' },
  { slug: 'reset-password', path: '/reset-password' },
  { slug: 'external-blind-review', path: '/external/blind-review/blind-tok-2026-01' },
  { slug: 'external-examiner', path: '/external/examiner/exam-tok-2026-01' },
];

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'qa-screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function loginViaForm(page: Page, email: string, password = 'Masar@2026') {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('البريد الجامعي أو الرقم الأكاديمي').fill(email);
  await page.getByLabel('كلمة المرور').fill(password);
  await page.getByRole('button', { name: 'دخول إلى المنصة' }).click();
  await expect(page).toHaveURL(/\/dashboard\//);
}

test('Live Fastify + Better Auth + SQLite: All 22+ Routes Visual, RTL & Zero-Error Verification', async ({ page }, testInfo) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  });

  const suffix = testInfo.project.name.includes('mobile') ? 'mobile' : 'desktop';

  // 1. Public routes
  for (const route of PUBLIC_ROUTES) {
    await page.goto(route.path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const dir = await page.evaluate(() => getComputedStyle(document.documentElement).direction);
    expect(dir).toBe('rtl');
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    const shotPath = path.join(SCREENSHOT_DIR, `${route.slug}-${suffix}.png`);
    await page.screenshot({ path: shotPath, fullPage: true });
    expect(fs.statSync(shotPath).size).toBeGreaterThan(15_000);
  }

  // 2. Real login via Better Auth + SQLite & reload persistence
  await loginViaForm(page, 'z.khalifa@zu.edu.ly');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/dashboard\/coordinator/);

  // 3. Authenticated routes
  for (const route of AUTH_ROUTES) {
    await page.goto(route.path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);

    const dir = await page.evaluate(() => getComputedStyle(document.documentElement).direction);
    expect(dir).toBe('rtl');

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    const roleSwitcherCount = await page.locator('[data-role-switcher="true"]').count();
    expect(roleSwitcherCount).toBe(0);
    const bodyText = await page.evaluate(() => document.body.innerText);
    expect(bodyText).not.toContain('تبديل الدور التجريبي');
    expect(bodyText).not.toContain('إعادة ضبط بيانات الديمو');

    const shotPath = path.join(SCREENSHOT_DIR, `${route.slug}-${suffix}.png`);
    await page.screenshot({ path: shotPath, fullPage: true });
    expect(fs.statSync(shotPath).size).toBeGreaterThan(15_000);
  }

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});

test('Live SQLite Persistence, Role Cache Isolation, Manual Booking Conflict & Accessibility Suite', async ({ page }, testInfo) => {
  const isMobile = testInfo.project.name.includes('mobile');
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const unexpectedErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      // Browser logs 409 Conflict from intentional scheduling conflict check; filter only non-409 console errors
      if (!msg.text().includes('409')) consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('response', (res) => {
    if (res.status() === 401 || res.status() >= 500) {
      unexpectedErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  await loginViaForm(page, 'z.khalifa@zu.edu.ly');

  if (isMobile) {
    // Mobile 390px 5-Item Bottom Nav & Far-Left (5th in RTL) القائمة Sheet
    const navButtons = page.locator('[data-mobile-nav="true"] a, [data-mobile-nav="true"] button');
    await expect(navButtons).toHaveCount(5);

    const menuTab = page.locator('[data-mobile-menu-tab="true"]');
    const menuBox = await menuTab.boundingBox();
    const firstTabBox = await navButtons.nth(0).boundingBox();
    expect(menuBox).not.toBeNull();
    expect(firstTabBox).not.toBeNull();
    // In RTL, 5th/far-left item has smaller x than 1st/rightmost item
    expect(menuBox!.x).toBeLessThan(firstTabBox!.x);

    await menuTab.click();
    const sheet = page.locator('[data-mobile-menu-sheet="true"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText('مختبر المطابقة')).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'ux-mobile-menu-sheet.png'), fullPage: false });

    await sheet.getByRole('button', { name: '125% كبير جدًا' }).click();
    await page.getByLabel('إغلاق القائمة').click();
    await page.reload({ waitUntil: 'networkidle' });
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20px');

    for (const checkPath of ['/dashboard/coordinator', '/supervision/theses', '/profile', '/scheduling/studio']) {
      await page.goto(checkPath, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    }

    // Reset to 100%
    await page.locator('[data-mobile-menu-tab="true"]').click();
    await page.locator('[data-mobile-menu-sheet="true"]').getByRole('button', { name: '100% عادي' }).click();
    await page.getByLabel('إغلاق القائمة').click();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(unexpectedErrors).toEqual([]);
    return;
  }

  // DESKTOP (1440x900)
  // 1. Live SQLite Version + Page-Referenced Comment persistence on /supervision/theses/th-01
  await page.goto('/supervision/theses/th-01', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'رابط Google Drive' }).click();
  const uniquePdfName = `live-pw-v-${Date.now()}.pdf`;
  await page.getByLabel('اسم ملف النسخة').fill(uniquePdfName);
  await page.getByLabel('رابط Google Drive').fill('https://drive.google.com/file/d/1masarLiveTest2026/view');
  await page.getByRole('button', { name: 'اعتماد وإرفاق النسخة الجديدة' }).click();
  await expect(page.getByText(uniquePdfName).first()).toBeVisible();

  const uniqueComment = `ملاحظة تحقق مباشر من قاعدة البيانات ${Date.now()}`;
  await page.getByLabel('رقم الصفحة / المرجع').fill('ص 44');
  await page.getByLabel('نص الملاحظة العلمية').fill(uniqueComment);
  await page.getByRole('button', { name: 'إضافة ملاحظة علمية' }).click();
  await expect(page.getByText(uniqueComment).first()).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText(uniquePdfName).first()).toBeVisible();
  await expect(page.getByText(uniqueComment).first()).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'ux-versions-comments-desktop.png'), fullPage: true });

  // 2. Manual Defense Session Modal & 409 Conflict Display on /scheduling/studio
  await page.goto('/scheduling/studio', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'حجز جلسة يدويًا' }).click();
  const modalHeading = page.getByRole('heading', { name: 'حجز جلسة مناقشة يدويًا' });
  await expect(modalHeading).toBeVisible();
  await page.getByRole('button', { name: 'تأكيد حجز الجلسة' }).click();
  await page.waitForTimeout(400);
  // If first booking succeeded (201) and closed modal, reopen and submit same slot to guarantee 409 conflict
  if (await modalHeading.isHidden()) {
    await page.getByRole('button', { name: 'حجز جلسة يدويًا' }).click();
    await expect(modalHeading).toBeVisible();
    await page.getByRole('button', { name: 'تأكيد حجز الجلسة' }).click();
  }
  await expect(page.getByText(/تعارض حجز القاعة|تعارض في أعضاء لجنة المناقشة|توجد جلسة مناقشة مؤكدة مسجلة لهذه الرسالة مسبقاً/).first()).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'ux-manual-session-conflict-desktop.png'), fullPage: false });
  await page.getByRole('button', { name: 'إلغاء' }).click();
  await expect(modalHeading).toBeHidden();

  // 3. Official Forms Center: Form 23 Blind Review A4 Sheet hides student/supervisor PII
  await page.goto('/admin/forms-center', { waitUntil: 'networkidle' });
  await page.getByLabel('نوع النموذج الرسمي').click();
  await page.getByRole('option', { name: /نموذج 23/ }).click();
  await expect(page.getByText(/محجوب الهوية بالكامل/)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'ux-form23-print-desktop.png'), fullPage: true });

  // 4. Logout + Login Role Switch (Coordinator -> Student) clears TanStack Query cache cleanly
  await page.locator('[data-user-menu-trigger="topbar"]').click();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page).toHaveURL(/\/login/);

  await loginViaForm(page, 'a.shaibani.pg@zu.edu.ly');
  await expect(page).toHaveURL(/\/dashboard\/student/);
  await expect(page.getByText('أحمد سالم الشيباني').first()).toBeVisible();

  // 5. Font Size Scaling 100% / 112.5% / 125% + Ctrl+K
  await page.locator('[data-top-utility-bar="true"] [data-font-size-control="true"]').getByRole('button', { name: '125% كبير جدًا' }).click();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20px');
  await page.reload({ waitUntil: 'networkidle' });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20px');
  await page.locator('[data-top-utility-bar="true"] [data-font-size-control="true"]').getByRole('button', { name: '100% عادي' }).click();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(unexpectedErrors).toEqual([]);
});

test('Wave 5 (R11–R14): Blind Review Sync, Coordinator CRUD Persistence, Quota Privacy & Role-Clean Workbench', async ({ page, browser }, testInfo) => {
  if (testInfo.project.name.includes('mobile')) return;

  // Reset DB to clean seeded state via Coordinator login, then re-login since reset clears sessions
  await loginViaForm(page, 'z.khalifa@zu.edu.ly');
  const resetStatus = await page.evaluate(async () => {
    const res = await fetch('/api/admin/reset-demo', { method: 'POST', credentials: 'include' });
    return res.status;
  });
  expect(resetStatus).toBe(200);
  await loginViaForm(page, 'z.khalifa@zu.edu.ly');

  // R11: Submit Form 23 in isolated Blind Reviewer context -> reload Coordinator ThesisWorkspacePage
  const brContext = await browser.newContext({ locale: 'ar-LY', viewport: { width: 1440, height: 900 } });
  const brPage = await brContext.newPage();
  await brPage.goto('http://127.0.0.1:4173/external/blind-review/blind-tok-2026-01', { waitUntil: 'networkidle' });
  await brPage.getByLabel('الملاحظات والتعديلات العلمية السرية').fill('تقييم علمي متكامل يؤكد جاهزية الرسالة للمناقشة مع تعديلات طفيفة.');
  await brPage.getByRole('button', { name: 'اعتماد وإرسال التحكيم السري' }).click();
  await expect(brPage.getByText('تم استلام تقرير التحكيم السري بنجاح')).toBeVisible();
  await brContext.close();

  await page.goto('/supervision/theses/th-04', { waitUntil: 'networkidle' });
  await expect(page.getByText('تم استلام تقرير التحكيم السري')).toBeVisible();
  await expect(page.getByText('قبول مع تعديلات طفيفة').first()).toBeVisible();
  await expect(page.getByText('مُحدّث تلقائيًا')).toBeVisible();

  // R12: Coordinator adds a new Faculty member via MasarFacultyModal -> F5 reload -> persists
  await page.goto('/faculty/directory', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '+ إضافة عضو هيئة تدريس' }).click();
  const uniqueEmail = `e2e.fac.${Date.now()}@zu.edu.ly`;
  await page.getByLabel('الاسم الكامل').fill('د. نوري محمد الفيتوري');
  await page.getByLabel('البريد الإلكتروني الجامعي').fill(uniqueEmail);
  await page.getByRole('button', { name: 'إنشاء حساب العضو' }).click();
  await expect(page.locator('table').getByText('د. نوري محمد الفيتوري')).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('table').getByText('د. نوري محمد الفيتوري')).toBeVisible();

  // Logout Coordinator -> Login as Faculty (fac-05: s.rayhan@zu.edu.ly)
  await page.locator('[data-user-menu-trigger="topbar"]').click();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page).toHaveURL(/\/login/);
  await loginViaForm(page, 's.rayhan@zu.edu.ly');

  // R13: Faculty sidebar lacks هيئة التدريس (7/7) and /faculty/directory redirects away
  const sidebarText = await page.locator('aside').innerText();
  expect(sidebarText).not.toContain('هيئة التدريس (7/7)');
  await page.goto('/faculty/directory', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/dashboard\/faculty/);

  // R14: Role-clean Faculty Workbench (/supervision/theses) -> 0 checkboxes, 0 إسناد المشرفين, segmented tabs filter cleanly
  await page.goto('/supervision/theses', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'طلابي والإشراف' })).toBeVisible();
  const checkboxCount = await page.locator('table [role="checkbox"]').count();
  expect(checkboxCount).toBe(0);
  const bodyText = await page.evaluate(() => document.body.innerText);
  expect(bodyText).not.toContain('إسناد المشرفين');
  await expect(page.getByRole('tab', { name: /طلابي تحت الإشراف/ })).toBeVisible();
  const committeeTab = page.getByRole('tab', { name: /لجان المناقشة المشارك بها/ });
  await expect(committeeTab).toBeVisible();
  await committeeTab.click();
  await expect(page.locator('table').getByText('عضو لجنة')).toBeVisible();
});

test('Wave 6 (R16 + R18): Route code-splitting on /login, Form 23 modal issuance & Form 25 lifecycle closure', async ({ page }) => {
  // R18: /login must not fetch Coordinator or Directory chunks
  const fetchedScripts: string[] = [];
  page.on('response', (res) => {
    const url = res.url();
    if (url.endsWith('.js')) fetchedScripts.push(url);
  });

  await page.goto('/login', { waitUntil: 'networkidle' });
  expect(fetchedScripts.some((u) => u.includes('CoordinatorDashboardPage'))).toBe(false);
  expect(fetchedScripts.some((u) => u.includes('FacultyDirectoryPage'))).toBe(false);

  // Login as Coordinator using existing loginViaForm helper
  await loginViaForm(page, 'z.khalifa@zu.edu.ly');
  await expect(page).toHaveURL(/\/dashboard\/coordinator/);

  // Ensure clean seeded state across desktop-1440 & mobile-390 runs
  const checkRes = await page.request.get('/api/theses/th-01');
  if (checkRes.ok()) {
    const th01 = (await checkRes.json()) as { stage?: string };
    if (th01.stage !== 'progress_form10') {
      await page.request.post('/api/admin/reset-demo');
      await loginViaForm(page, 'z.khalifa@zu.edu.ly');
    }
  }

  // R16.1: Open Stage 2 thesis (th-01) and issue Form 23 via MasarIssueBlindReviewModal
  await page.goto('/supervision/theses/th-01', { waitUntil: 'networkidle' });
  const issueBtn = page.getByRole('button', { name: /إحالة للتحكيم السري \(نموذج 23\)/ });
  await expect(issueBtn).toBeVisible();
  if (await issueBtn.isEnabled()) {
    await issueBtn.click();
    await page.getByRole('button', { name: 'إصدار رابط نموذج 23' }).click();
    await expect(page.getByText(/\/external\/blind-review\//)).toBeVisible({ timeout: 10000 });
    await page.getByRole('dialog').getByRole('button', { name: 'إغلاق', exact: true }).click();
  }

  // R16.2: Close Stage 4 thesis (th-15) via Form 25 lifecycle modal & verify persistence across reload
  await page.goto('/supervision/theses/th-15', { waitUntil: 'networkidle' });
  const unchecked = page.locator('[role="checkbox"][aria-checked="false"]');
  const uncheckedCount = await unchecked.count();
  for (let i = 0; i < uncheckedCount; i++) {
    await unchecked.first().click();
    await page.waitForTimeout(150);
  }
  const closeBtn = page.getByRole('button', { name: /اعتماد الإجازة وإغلاق الرسالة \(نموذج 25\)/ });
  await expect(closeBtn).toBeVisible({ timeout: 10000 });
  await closeBtn.click();
  await page.getByRole('dialog').getByRole('button', { name: 'اعتماد الإجازة (نموذج 25)' }).click();
  await expect(page.getByText(/تم اعتماد إجازة الرسالة وإغلاقها نهائياً/)).toBeVisible({ timeout: 10000 });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByText(/تم اعتماد إجازة الرسالة وإغلاقها نهائياً/)).toBeVisible();
});
