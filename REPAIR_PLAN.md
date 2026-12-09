# REPAIR_PLAN.md — MASAR Platform Frontend Recovery & QA Audit

**Repository:** `/host/home/derar/Documents/Work/Asas/Students-Projects/2026/Master-Manger/masar-platform`
**Audit Scope:** `src/styles/*`, all 8 files in `src/components/masar/*`, `src/domain/rules.ts`, `tests/e2e/masar.spec.ts`, and all 22 page files in `src/pages/*`.

---

## 1. Systemic Violations by Rule (R1 – R8)

### R1 — Signature Chamfered Geometry + Pure White Surfaces
1. `src/styles/globals.css` (`L38-L98`): Defines `.masar-chamfer-lg` (`18px`), `.masar-chamfer-sm` (`10px`) instead of exact `16px` (`lg`), `12px` (`md`), `8px` (`sm`) with `3px` micro-radius, and uses physical `border-top-right-radius` / `border-bottom-left-radius` instead of logical `border-start-start-radius` / `border-end-end-radius`.
2. `src/components/masar/MasarPrimitives.tsx`:
   - `MasarCard` (`L30-L43`): Replaced double-wrapper `bg-[#D4D8DF] p-px masar-chamfer-*` + inner `bg-[#FFFFFF]` with `rounded-xl border border-[#DDE2EA]`.
   - `MasarButton` (`L82-L105`): Replaced `masar-chamfer-sm` with `rounded-lg`; `secondary` and `whatsapp` lack double-wrapper 1px chamfered border.
   - `MasarStatCard` (`L295`): Icon badge (<32px or 36px) uses `masar-chamfer-sm`.
3. `src/components/masar/MasarInputs.tsx`:
   - `MasarInput` (`L54-L63`), `MasarTextarea` (`L125-L141`), `MasarNumericInput` (`L213-L256`), `MasarSelect` (`L321-L355`), `MasarDropzone` (`L471-L485`): All stripped of double-wrapper chamfers and converted to `rounded-lg`/`rounded-xl`.
4. `src/components/masar/MasarPickers.tsx`:
   - `MasarSupervisorCombobox` (`L64-L113`): Trigger & popover converted to `rounded-lg`/`rounded-xl`; 28px monogram avatar (`< 32px`) still uses `masar-chamfer-xs` at `L157`.
   - `MasarDatePicker` (`L268-L335`): Trigger & popover converted to `rounded-lg`/`rounded-xl`.
5. `src/components/masar/MasarDataDisplay.tsx`:
   - `MasarDataTable` (`L172`): Converted to `rounded-xl border`.
   - `MasarQuotaBar` (`L61, L86, L90`): `< 32px` slot cells still have `masar-chamfer-xs` instead of unchamfered `3px`.
   - `Checkbox.Root` (`L202, L239, L303`): `18px` checkboxes (`< 32px`) still have `masar-chamfer-xs`.
   - `MasarFloatingBulkBar` (`L414`): `28px` count badge (`< 32px`) has `masar-chamfer-xs`.
6. `src/components/masar/MasarAcademicWidgets.tsx`:
   - `MasarChecklist` (`L604`): `18px` checkbox (`< 32px`) has `masar-chamfer-xs`.
   - `MasarThesisStepper` (`L512, L522`): Step cards use single `border` instead of double-wrapper; `24px` index badge (`< 32px`) has `masar-chamfer-xs`.
   - `MasarBlindCountdown` (`L196`) & `MasarThesisStepper` (`L491`): Single `border` instead of double-wrapper chamfer.
7. `src/components/masar/MasarShell.tsx`:
   - `32px` avatar (`L172`) & small nav count badge (`L135`) use `masar-chamfer-xs`; `PublicPortalLayout` chip (`L309`) uses `rounded-lg`.

### R2 — 100% Strict Component Reuse & Zero Raw UI in `src/pages/*`
1. `src/pages/faculty/FacultySelfProfilePage.tsx` (`L113`): Raw `<button type="button">` inside page JSX for tag deletion.
2. `src/pages/faculty/FacultyDirectoryPage.tsx` (`L113, L130`): Raw hand-styled `<a className="...">` button for WhatsApp and raw `rounded-xl` filter toolbar div instead of `MasarCard`/`MasarButton`.
3. `src/pages/faculty/FacultyProfilePage.tsx` (`L76, L80`): Raw hand-styled `<Link className="...">` and solid-green `<a className="... bg-status-available ...">` instead of `MasarButton`.
4. `src/pages/supervision/ThesesWorkbenchPage.tsx` (`L93`): Raw `rounded-xl border` filter bar div instead of `MasarCard`.
5. `src/pages/scheduling/FacultyDatePickerForm19Page.tsx` (`L78, L116`): Raw `rounded-lg border` sub-cards instead of `MasarCard`.
6. `src/pages/auth/ResetPasswordPage.tsx` (`L38`), `src/pages/scheduling/CommitteesForm17Page.tsx` (`L92`), `src/pages/scheduling/StudentDefensePage.tsx` (`L134`): Ad-hoc inline status/notice boxes instead of shared `MasarNotice` component.

### R3 — Contrast, Readability & Typography Precision
1. `src/pages/faculty/FacultyProfilePage.tsx` (`L80`): WhatsApp CTA uses `bg-status-available text-on-primary` (solid green) instead of clean white `MasarButton variant="whatsapp"` with `#0C8B51` green icon.
2. `src/components/masar/MasarPrimitives.tsx` (`L91`): `whatsapp` button icon uses `#15803D` instead of `#0C8B51`.
3. `Amiri` (`font-headline` / `font-serif`) misused on `< 20px` text (`text-title-md`, `text-title-sm`, small monograms) in:
   - `MasarPrimitives.tsx` (`L101` OK if `headline-md`, `MasarDataDisplay.tsx` `L486, L524` OK), `MasarPickers.tsx` (`L77, L157`), `MasarShell.tsx` (`L172`), `MasarAcademicWidgets.tsx` (`L285`), `LoginPage.tsx` (`L106`), `FacultyDashboardPage.tsx` (`L98`), `StudentAdvisorExplorerPage.tsx` (`L104`), `FacultyDirectoryPage.tsx` (`L77`), `FacultyProfilePage.tsx` (`L91, L110, L123`), `CommitteesForm17Page.tsx` (`L82`), `FacultyDatePickerForm19Page.tsx` (`L72, L100`), `StudentDefensePage.tsx` (`L93`), `UsersRoomsImportPage.tsx` (`L94`), `OfficialFormsCenterPage.tsx` (`L77, L82, L91`), `BlindReviewPortalPage.tsx` (`L98, L106`), `ExternalExaminerPortalPage.tsx` (`L118, L124`).
   - Fix: Restrict `font-headline` (`Amiri` Bold) strictly to headings `>= 20px` (`text-headline-lg`, `text-headline-lg-mobile`, `text-headline-md`, or explicit `text-[20px]+`); use `font-title` (`IBM Plex Sans Arabic`) for `< 20px` section titles and monograms.

### R4 — Zero Pill-Badge Soup & Clean Editorial Density
1. `MasarPrimitives.tsx` (`L173-L201`): `MasarBadge` currently renders an outer chamfered border + colored pill box everywhere, creating pill-badge soup inside tables and lists.
   - Fix: Refactor `MasarBadge` to clean **6px Status Dot (`h-1.5 w-1.5 rounded-full`) + crisp semantic text** (no enclosing box/border), and add `MasarInlineTags` for lightweight `·`-separated plain text tags.
2. Pages with pill-badge soup in table rows / cards:
   - `UsersRoomsImportPage.tsx` (`L55-L56, L64`)
   - `FacultyDirectoryPage.tsx` (`L91, L105`)
   - `ThesesWorkbenchPage.tsx` (`L74-L82`)
   - `SchedulingStudioPage.tsx` (`L89`)
   - `ReportsAuditLogPage.tsx` (`L36`)
   - `FacultyDashboardPage.tsx` (`L88`), `FacultyProfilePage.tsx` (`L95`), `SmartMatchingLabPage.tsx` (`L113`), `BlindReviewPortalPage.tsx` (`L87`), `MasarAcademicWidgets.tsx` (`L316`).
3. Oversized 3/4-box `MasarStatCard` grids in 6 pages instead of compact horizontal **Editorial Metric Strip** (`MasarMetricStrip` with `masar-chamfer-lg` white bar + `1px` vertical hairlines):
   - `CoordinatorDashboardPage.tsx` (`L66-L71`)
   - `FacultyDirectoryPage.tsx` (`L124-L129`)
   - `ThesisWorkspacePage.tsx` (`L105-L113`)
   - `SchedulingStudioPage.tsx` (`L113-L117`)
   - `StudentDefensePage.tsx` (`L83-L87`)
   - `ReportsAuditLogPage.tsx` (`L87-L116`)

### R5 — Specific Layout & Component Defects
1. **CSV Import Card** (`UsersRoomsImportPage.tsx:91-130`): Currently `grid-cols-3` leaves empty void beside dropzone and lacks CSV template download button. Fix: Balanced 2-column horizontal bar (`MasarSelect` + `تحميل قالب CSV` button beside compact `h-24` white chamfered `MasarDropzone` + `تنفيذ الاستيراد` button).
2. **Demo Role Switcher** (`MasarShell.tsx:21-27, L207`): Contains `بوابة المقيم السري (Zero-Login)` and `بوابة الممتحن الخارجي (Zero-Login)` causing BiDi truncation (`ro-Login...`, `ogin...`). Fix: Pure Arabic labels (`منسق القسم`, `عضو هيئة تدريس`, `طالب دراسات عليا`, `المقيم السري (نموذج 23)`, `الممتحن الخارجي (نموذج 19)`).
3. **15-inch Laptop Layout** (`MasarShell.tsx:219-221`): Ensure `md:ms-[252px]` + `<div className="w-full max-w-[1600px] px-4 py-5">` (exact `16px` gutter next to right sidebar, zero `mx-auto` gap).
4. **DatePicker Popover** (`MasarPickers.tsx:294-335`): Missing pure white chamfered popover, proper RTL Prev/Next arrows (`ChevronRight` on start/right, centered month, `ChevronLeft` on end/left), and Saturday-start short Arabic weekday headers (`س ح ن ث ر خ ج`).
5. **Student Dashboard & Thesis Stepper** (`domain/rules.ts:165-173`, `ThesisWorkspacePage.tsx:61-66`): Unify on strict **4-Stage Stepper** in one horizontal row (`1. التأسيس والتكليف` → `2. المتابعة الفصلية (نموذج 10)` → `3. التحكيم والجدولة` → `4. المناقشة والإغلاق`).
6. **Broken Internal Route Links & Untranslated Strings**:
   - `CoordinatorDashboardPage.tsx:106`: `/admin/audit` → `/admin/reports-audit`.
   - `FacultyDashboardPage.tsx:63,99`: `/scheduling/form19` → `/scheduling/availability`.
   - `StudentDashboardPage.tsx:42,110,113`: `/supervision/proposals` → `/supervision/student-advisors`, quick links → `/scheduling/student-defense` & `/admin/forms-center`.
   - `StudentDefensePage.tsx:74`: `/theses/${thesis.id}` → `/supervision/theses/${thesis.id}`.
   - `CommitteesForm17Page.tsx:115`: Localize `committee.externalExaminerStatus` to Arabic.
7. **Print CSS** (`src/styles/tokens.css:51-85`): Ensure `@media print` hides sidebar, mobile header/nav, and `[data-role-switcher]`, resets `<main>` offsets, and removes `clip-path` clipping on printed sheets.

### R6 — Build, Strict TypeScript & Isolation
- `globals.css` uses physical `border-top-right-radius` / `border-bottom-left-radius` (convert to logical properties).
- `bun run typecheck`, `bun run build`, `node scripts/verify-masar.mjs` must all exit `0`.

### R7 & R8 — Live 22-Route Playwright & Visual Self-Inspection
- `tests/e2e/masar.spec.ts` currently covers 19 routes (missing `/reset-password`, `/faculty/profile`, `/admin/settings`) and has zero interactive tests.
- Expand to all **22 routes** at `1440×900` and `390×844` + interactive tests (7/7 locked combobox, DatePicker popover, Floating Bulk Bar, Table pagination, Form 10 toggle, OR-Tools async polling) + open and visually inspect all captured screenshots.

---

## 2. File-by-File Page Audit Matrix (All 22 Files in `src/pages/`)

| # | Page File | Lines | Audit Violations Found | Surgical Fix |
|---|---|---|---|---|
| 1 | `auth/LoginPage.tsx` | 149 | `font-headline text-title-lg` (<20px); `MasarBadge` pill | Use `text-headline-md`; clean `MasarBadge` |
| 2 | `auth/ResetPasswordPage.tsx` | 101 | Inline notice box (`L38`) | Replace with `MasarNotice` |
| 3 | `dashboards/CoordinatorDashboardPage.tsx` | 137 | 4-box `MasarStatCard`; broken `/admin/audit` link; boxed `MasarBadge` | Use `MasarMetricStrip`; fix link to `/admin/reports-audit`; clean `MasarBadge` |
| 4 | `dashboards/FacultyDashboardPage.tsx` | 148 | Broken `/scheduling/form19` links; `text-title-lg` Amiri; boxed uni pills | Fix links to `/scheduling/availability`; `MasarInlineTags`; fix heading size |
| 5 | `dashboards/StudentDashboardPage.tsx` | 124 | Broken `/supervision/proposals` link; unchamfered avatar | Fix links; unchamfered `32px`+ or `rounded-[3px]` avatar |
| 6 | `supervision/ThesesWorkbenchPage.tsx` | 146 | Raw `rounded-xl` filter bar; table `MasarBadge` pills | Wrap toolbar in `MasarCard chamfer="md"`; clean `MasarBadge` dot+text |
| 7 | `supervision/SmartMatchingLabPage.tsx` | 132 | Bordered keyword spans (`L113`) | Replace with `MasarInlineTags` |
| 8 | `supervision/ThesisWorkspacePage.tsx` | 132 | 3-box `MasarStatCard`; 6-stage stepper instead of 4-stage | Use `MasarMetricStrip` and `buildFourStageThesisSteps` |
| 9 | `supervision/StudentAdvisorExplorerPage.tsx` | 142 | `font-headline` on monogram + `masar-chamfer-xs` | Use `font-title` + `rounded-[3px]` on monogram |
| 10 | `faculty/FacultyDirectoryPage.tsx` | 146 | 4-box `MasarStatCard`; raw `rounded-xl` filter bar; pill soup; raw `<a>` WhatsApp | Use `MasarMetricStrip`, `MasarCard`, `MasarInlineTags`, `MasarButton variant="whatsapp"` |
| 11 | `faculty/FacultyProfilePage.tsx` | 148 | Raw `<Link>` & solid green `<a>` WhatsApp; `font-serif` <20px; spec pills | Use `MasarButton`, `MasarInlineTags`, `font-title` |
| 12 | `faculty/FacultySelfProfilePage.tsx` | 140 | Raw `<button>` (`L113`) for tag removal | Replace with `MasarRemovableTags` |
| 13 | `scheduling/SchedulingStudioPage.tsx` | 133 | 3-box `MasarStatCard`; status pill in table | Use `MasarMetricStrip`; clean `MasarBadge` dot+text |
| 14 | `scheduling/CommitteesForm17Page.tsx` | 137 | Raw notice div; untranslated `externalExaminerStatus`; `font-headline` <20px | Use `MasarNotice`; Arabic status map; `font-title` |
| 15 | `scheduling/FacultyDatePickerForm19Page.tsx` | 135 | Raw `rounded-lg` slot cards; raw notice div; `font-headline` <20px | Use `MasarCard chamfer="md"` / `MasarNotice`; `font-title` |
| 16 | `scheduling/StudentDefensePage.tsx` | 147 | 3-box `MasarStatCard`; broken `/theses/:id` link; raw notice div | Use `MasarMetricStrip`; fix link to `/supervision/theses/:id`; `MasarNotice` |
| 17 | `admin/OfficialFormsCenterPage.tsx` | 149 | `font-headline` on <20px headings; print layout polish | Use `text-headline-md` / `font-title`; verify `@media print` |
| 18 | `admin/UsersRoomsImportPage.tsx` | 147 | Oversized dropzone + empty void; missing template download; table pill soup | Balanced 2-col CSV bar + template CTA + compact `MasarDropzone`; `MasarInlineTags` |
| 19 | `admin/ReportsAuditLogPage.tsx` | 149 | 4-box `MasarStatCard`; boxed pill in table | Use `MasarMetricStrip`; clean `MasarBadge` dot+text |
| 20 | `admin/SystemSettingsPage.tsx` | 129 | Minor `MasarCard chamfer="md"` preview | Use `MasarCard chamfer="md"` for letterhead preview |
| 21 | `external/BlindReviewPortalPage.tsx` | 147 | Keyword pill soup; `font-headline` <20px | Use `MasarInlineTags`; `font-title` on <20px headings |
| 22 | `external/ExternalExaminerPortalPage.tsx` | 147 | Raw `masar-chamfer-sm` slot container; `font-headline` <20px | Use `MasarCard chamfer="md"`; `font-title` on <20px headings |
