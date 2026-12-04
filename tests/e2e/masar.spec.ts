import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const ROUTES = [
  { slug: 'login', path: '/login' },
  { slug: 'dashboard-coordinator', path: '/dashboard/coordinator' },
  { slug: 'dashboard-faculty', path: '/dashboard/faculty' },
  { slug: 'dashboard-student', path: '/dashboard/student' },
  { slug: 'supervision-theses', path: '/supervision/theses' },
  { slug: 'supervision-smart-matching', path: '/supervision/smart-matching' },
  { slug: 'supervision-thesis-detail', path: '/supervision/theses/th-01' },
  { slug: 'supervision-student-advisors', path: '/supervision/student-advisors' },
  { slug: 'faculty-directory', path: '/faculty/directory' },
  { slug: 'faculty-profile', path: '/faculty/fac-01' },
  { slug: 'scheduling-studio', path: '/scheduling/studio' },
  { slug: 'scheduling-committees', path: '/scheduling/committees' },
  { slug: 'scheduling-availability', path: '/scheduling/availability' },
  { slug: 'scheduling-student-defense', path: '/scheduling/student-defense' },
  { slug: 'admin-forms-center', path: '/admin/forms-center' },
  { slug: 'admin-users-rooms', path: '/admin/users-rooms' },
  { slug: 'admin-reports-audit', path: '/admin/reports-audit' },
  { slug: 'external-blind-review', path: '/external/blind-review/blind-tok-2026-01' },
  { slug: 'external-examiner', path: '/external/examiner/exam-tok-2026-01' },
];

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'qa-screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

for (const route of ROUTES) {
  test(`MASAR visual & RTL integrity: ${route.path}`, async ({ page }, testInfo) => {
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

    await page.goto(route.path, { waitUntil: 'networkidle' });

    const dir = await page.evaluate(() => getComputedStyle(document.documentElement).direction);
    expect(dir).toBe('rtl');

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(failedRequests).toEqual([]);

    const suffix = testInfo.project.name.includes('mobile') ? 'mobile' : 'desktop';
    const shotPath = path.join(SCREENSHOT_DIR, `${route.slug}-${suffix}.png`);
    await page.screenshot({ path: shotPath, fullPage: true });
    expect(fs.statSync(shotPath).size).toBeGreaterThan(15_000);
  });
}
