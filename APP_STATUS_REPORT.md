# MASAR Platform (منصة مسار) — Comprehensive Architecture, Page-by-Page, Backend & Test Status Report

**Generated:** 2026-12-05  
**Repository:** `/host/home/derar/Documents/Work/Asas/Students-Projects/2026/Master-Manger/masar-platform`  
**Institution Scope:** University of Zawia — Faculty of Information Technology — Software Engineering Department

---

## 1. Executive Summary

| Layer | Technology & Implementation | Current State |
|---|---|---|
| **Frontend** | React 19 + Vite 6.4.6 + Tailwind CSS + React Hook Form + TanStack Query v5 + Zustand | **Live & Wired** to backend via `ApiMasarRepository` (`src/repositories/index.ts`) |
| **Shared Validation** | Zod (`src/domain/validation.ts`) with global `masarArabicZodErrorMap` | **100% Arabic errors** shared between client forms & Fastify routes |
| **Backend API** | Fastify 5.12.8 on Bun 1.4.2 (`http://127.0.0.1:3010`, proxied via Vite `/api`) | **Live & Verified** across 7 modular route files + 4 domain services |
| **Authentication** | Better Auth 1.7.29 (Drizzle SQLite adapter, `bearer()` & `jwt()` plugins, `Bun.password`) | **Live** (Cookie `HttpOnly` sessions + Bearer tokens + JWT JWKS) |
| **Database** | SQLite (`bun:sqlite`, `./data/masar.db`, `PRAGMA foreign_keys = ON`, WAL mode) + Drizzle ORM 0.45.4 | **24 tables**, idempotently seeded (49 users, 25 faculty, 24 students, 15 rooms, 24 theses) |
| **Backend TDD Tests** | `bun test` (`server/tests/*.test.ts`, 6 files) | **25 pass / 0 fail** (138 assertions, verified in this session) |
| **Static & Type Gates** | `bun x tsc --noEmit` & `node scripts/verify-masar.mjs` | **0 TS errors** · **100 / 100 Static Gate** (all 22 pages `<= 150` lines) |
| **Playwright E2E** | `tests/e2e/masar.spec.ts` (50 browser checks) | **Written**, last run was prior to `ApiMasarRepository` switch (not re-run in this session) |

---

## 2. Page-by-Page Inventory & Backend Wiring (All 22 Pages / 23 Routes)

Every page lives under `src/pages/`, uses `@/components/masar/*`, is `<= 150` lines (`3,074` lines total), has `0` raw HTML `<input>/<select>/<textarea>/<table>/<button>` tags, and has `0` direct `src/mocks/` imports.

### A. Authentication & Account Pages

| Page File & Lines | Route(s) | Features & Functions | Backend Linkage Status |
|---|---|---|---|
| `src/pages/auth/LoginPage.tsx` (140 lines) | `/login` | Institutional email/password login form (`zodResolver(loginInputSchema)`), Arabic field errors, and 5 one-click quick committee accounts (Coordinator, Faculty, Student, Blind Reviewer, External Examiner). | **Linked (`POST /api/auth/login`)**: Authenticated roles call Better Auth via `masarAuthApi.login()`, store Bearer token + session cookie, and sync `fontSizeScale`. External quick-links route directly to tokenized portals. |
| `src/pages/auth/ResetPasswordPage.tsx` (114 lines) | `/reset-password` | University email recovery form with Arabic validation (`resetPasswordInputSchema`) and confirmation notice. | **Linked (`POST /api/auth/reset-password`)**: Logs `PASSWORD_RESET_REQUESTED` in `audit_logs` and returns Arabic confirmation (no real SMTP email server configured). |
| `src/pages/faculty/FacultySelfProfilePage.tsx` (141 lines) | `/profile`, `/faculty/profile` | Unified personal profile for Coordinator, Faculty & Student: overview card (`7/7` quota or student GPA/reg#), 4 tabs (`info`, `documents`, `security`, `preferences`), 3–5 specialization tags, password strength meter, personal documents table, and 3-tier font scale (`100% / 112.5% / 125%`) + alert toggles. | **100% Linked**: `GET/PATCH /api/users/:id/profile`, `POST /api/auth/change-password`, `GET/POST/DELETE /api/users/:id/documents`, `GET/PATCH /api/users/:id/preferences`, `GET /api/settings`. |

### B. Role Dashboards

| Page File & Lines | Route | Features & Functions | Backend Linkage Status |
|---|---|---|---|
| `src/pages/dashboards/CoordinatorDashboardPage.tsx` (146 lines) | `/dashboard/coordinator` | 4 KPI metrics (active theses, 7/7 full-cap faculty, pending/overdue Form 23 reviews, Form 6 frozen count), operational alert links, and latest 5 audit log entries. | **100% Linked (Read)**: `GET /api/theses`, `GET /api/faculty`, `GET /api/blind-reviews`, `GET /api/audit-logs`. |
| `src/pages/dashboards/FacultyDashboardPage.tsx` (149 lines) | `/dashboard/faculty` | Displays faculty `7/7` national quota bar, external universities, list of supervised students, and inline monthly Form 10 quick-evaluator per student. | **100% Linked (Read & Write)**: `GET /api/faculty`, `GET /api/theses`, `GET /api/students`, `POST /api/theses/:id/form10`. |
| `src/pages/dashboards/StudentDashboardPage.tsx` (124 lines) | `/dashboard/student` | 4-stage thesis stepper (showing Form 6 freeze pause), assigned supervisor card with WhatsApp link, active/delay days metric, revision checklist progress, and scheduled defense date/room. | **100% Linked (Read)**: `GET /api/students`, `GET /api/theses`, `GET /api/faculty`, `GET /api/schedule-slots`, `GET /api/rooms`. |

### C. Supervision & Theses Pages

| Page File & Lines | Route | Features & Functions | Backend Linkage Status |
|---|---|---|---|
| `src/pages/supervision/ThesesWorkbenchPage.tsx` (146 lines) | `/supervision/theses` | Searchable, stage-filterable, paginated thesis table with multi-select floating bulk bar, CSV export, and slide-over inspector drawer for single or bulk supervisor assignment (`7/7` cap enforced). | **100% Linked (Read & Write)**: `GET /api/theses`, `GET /api/faculty`, `GET /api/students`, `PATCH /api/theses/:id/supervisor`, `POST /api/theses/bulk-assign`. |
| `src/pages/supervision/ThesisWorkspacePage.tsx` (140 lines) | `/supervision/theses/:id` | Detailed thesis workspace: active/delay/freeze metrics, 4-stage stepper, Form 6 freeze/unfreeze toggle, Form 23 countdown banner, Form 10 evaluator, revision checklist toggle, and student WhatsApp link. | **100% Linked (Read & Write)**: `GET /api/theses/:id`, `POST /api/theses/:id/freeze`, `POST /api/theses/:id/form10`, `PATCH /api/theses/:id/checklist/:itemId`, `GET /api/blind-reviews`. |
| `src/pages/supervision/SmartMatchingLabPage.tsx` (143 lines) | `/supervision/smart-matching` | Select target thesis, trigger async smart matching (`202 Accepted` + polling), view ranked candidates with similarity/load rationale & shared keywords, and assign supervisor directly. | **100% Linked (Read, Async Job & Write)**: `POST /api/matching/run`, `GET /api/jobs/:id`, `GET /api/match-recommendations`, `PATCH /api/theses/:id/supervisor`. |
| `src/pages/supervision/StudentAdvisorExplorerPage.tsx` (149 lines) | `/supervision/student-advisors` | Searchable faculty explorer with specialization filter & `7/7` quota bars + Form 13 research proposal submission form with `localStorage` auto-drafting and 3 ranked supervisor preferences. | **Linked (Read & Write)**: `GET /api/faculty`, `GET /api/students`, `POST /api/theses`. *(Note: Form 13 PDF dropzone holds local file metadata; file binary is not uploaded).* |

### D. Faculty Directory & Profiles

| Page File & Lines | Route | Features & Functions | Backend Linkage Status |
|---|---|---|---|
| `src/pages/faculty/FacultyDirectoryPage.tsx` (143 lines) | `/faculty/directory` | KPI strip (total, available, near-cap `6/7`, full-cap `7/7`), search, availability & rank filters, paginated table with `7/7` bars and WhatsApp action. | **100% Linked (Read)**: `GET /api/faculty`. |
| `src/pages/faculty/FacultyProfilePage.tsx` (142 lines) | `/faculty/:id` | Detailed faculty profile: `7/7` quota bar, specialization tags, list of supervised theses, WhatsApp button, and Form 12 external supervision quota declaration form. | **100% Linked (Read & Write)**: `GET /api/faculty/:id`, `GET /api/theses`, `GET /api/students`, `PATCH /api/faculty/:id/external-quota`. |

### E. Scheduling, Committees & Defense Pages

| Page File & Lines | Route | Features & Functions | Backend Linkage Status |
|---|---|---|---|
| `src/pages/scheduling/SchedulingStudioPage.tsx` (139 lines) | `/scheduling/studio` | Metrics strip, room/date/time-range filters, paginated schedule table, and `OR-Tools CP-SAT` conflict-free scheduling trigger with `202` job polling banner. | **Linked (Read & Async Job)**: `GET /api/schedule-slots`, `GET /api/rooms`, `GET /api/theses`, `GET /api/students`, `POST /api/scheduling/run`, `GET /api/jobs/:id`. *(Note: Manual single-session `POST /api/defense-sessions` is built & tested on backend, not yet exposed as a manual modal here).* |
| `src/pages/scheduling/CommitteesForm17Page.tsx` (147 lines) | `/scheduling/committees` | Form 17 defense committee creation (thesis, chair, internal & external examiner + university) generating a unique external examiner token, plus list of committees & portal links. | **100% Linked (Read & Write)**: `GET /api/committees`, `POST /api/committees`, `GET /api/theses`, `GET /api/faculty`. |
| `src/pages/scheduling/FacultyDatePickerForm19Page.tsx` (139 lines) | `/scheduling/availability` | Form 19 preference submission (3 Saturday-start date pickers + time ranges) and list of previously submitted availability records. | **100% Linked (Read & Write)**: `GET /api/form19`, `POST /api/form19`, `GET /api/theses`, `GET /api/faculty`. |
| `src/pages/scheduling/StudentDefensePage.tsx` (148 lines) | `/scheduling/student-defense` | Defense room/date/time metrics, committee members list, interactive revision checklist (Forms 21/22/25), and final bound PDF dropzone. | **Partially Linked**: `GET /api/theses`, `GET /api/schedule-slots`, `GET /api/rooms`, `GET /api/committees`, `PATCH /api/theses/:id/checklist/:itemId` are live; final PDF dropzone is client-side preview state (backend `POST /api/theses/:id/versions` exists & is tested, not yet wired to this dropzone). |

### F. Administration & Governance Pages

| Page File & Lines | Route | Features & Functions | Backend Linkage Status |
|---|---|---|---|
| `src/pages/admin/OfficialFormsCenterPage.tsx` (149 lines) | `/admin/forms-center` | Live A4 printable preview for 6 official ZU forms (`3, 12, 13, 17, 21, 25`) populated from selected thesis/student/supervisor + `window.print()` PDF export. | **Linked (Read)**: `GET /api/theses`, `GET /api/students`, `GET /api/faculty` + client-side CSS `@media print` rendering. |
| `src/pages/admin/UsersRoomsImportPage.tsx` (127 lines) | `/admin/users-rooms` | Downloadable CSV templates (`rooms`, `faculty`, `students`), CSV dropzone parser, bulk import execution, and paginated table of 15 ZU IT rooms. | **100% Linked (Read & Write)**: `GET /api/rooms`, `POST /api/admin/import-csv`. |
| `src/pages/admin/ReportsAuditLogPage.tsx` (128 lines) | `/admin/reports-audit` | Supervision utilization %, Form 6 freeze rate, Form 23 30-day compliance %, and searchable immutable audit log table. | **100% Linked (Read)**: `GET /api/faculty`, `GET /api/theses`, `GET /api/blind-reviews`, `GET /api/audit-logs`. |
| `src/pages/admin/SystemSettingsPage.tsx` (143 lines) | `/admin/settings` | Configure active semester, national cap, Form 23 window days, smart matching weights (`w1+w2+w3 === 100%`), PDF headers with live preview, and demo data reset button. | **100% Linked (Read & Write)**: `GET /api/settings`, `PATCH /api/admin/settings` (coordinator RBAC), `POST /api/admin/reset-demo`. |

### G. Zero-Login External Portals

| Page File & Lines | Route | Features & Functions | Backend Linkage Status |
|---|---|---|---|
| `src/pages/external/BlindReviewPortalPage.tsx` (147 lines) | `/external/blind-review/:token` | Isolated Form 23 double-blind portal with 30-day countdown, anonymized thesis abstract/keywords, recommendation selector, comments, optional PDF dropzone, `أ+` font toggle, and back-to-login button. | **100% Linked (Zero-Login)**: `GET /api/external/blind-review/:token` (strips student/supervisor PII, returns `410` if expired, `404` if invalid) & `POST /api/external/blind-review/:token`. |
| `src/pages/external/ExternalExaminerPortalPage.tsx` (130 lines) | `/external/examiner/:token` | Isolated Form 19/22 portal opening in pending state (`exam-tok-2026-01`), allowing submission of 3 preferred date/time slots + notes, post-submission summary, and full edit mode (`تعديل الرد والمواعيد المقترحة`), plus `أ+` & back-to-login. | **100% Linked (Zero-Login)**: `GET /api/external/examiner/:token`, `POST /api/external/examiner/:token`, `PUT /api/external/examiner/:token`. |

---

## 3. Global App Shell & Shared UX Features

- **Shell (`src/components/masar/MasarShell.tsx`, `MasarAccountChrome.tsx`, `src/router.tsx`):**
  - **Desktop (`>= 768px`):** 252px RTL sidebar with `masar-royal-bracket` (`#003B8E` + `#38BDF8` glow), interactive User Menu popover, top utility bar with breadcrumbs, `Ctrl+K` Command Palette (`cmdk`, searches pages, faculty `7/7` loads, and theses), 3-tier `MasarFontSizeControl` (`100% / 112.5% / 125%`), and live Notifications popover (`GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`).
  - **Mobile (`390px`):** 5-item bottom navigation bar (`grid-cols-5`) with 4 core role routes from the right and **`القائمة`** on the **5th (far-left)** slot opening a `masar-chamfer-top-lg` Vaul bottom sheet with all routes, search, font switcher, profile, and logout.
  - **Session Guard:** `AuthenticatedShellLayout` calls `GET /api/auth/me` via `masarAuthApi.getMe()` if local session/token is missing and redirects to `/login` on `401`.

---

## 4. Backend Architecture (`server/`)

### A. Runtime, Database & Auth
- **Entry & Server:** `server/index.ts` boots on `PORT` (`3010` default) and `HOST` (`127.0.0.1`). `server/app.ts` creates the Fastify instance with CORS, `/api/health`, 7 route modules, and global Arabic `MasarHttpError` envelope handler (`{ error: { code, message, fieldErrors } }`).
- **Database (`server/db/index.ts`, `schema.ts`, `push.ts`, `seed.ts`):**
  - Uses `bun:sqlite` with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`.
  - **24 Drizzle tables:** `users`, `sessions`, `accounts`, `verifications`, `jwks`, `faculty_profiles`, `theses`, `supervisions`, `thesis_versions`, `thesis_comments`, `form10_reports`, `form_checklists`, `rooms`, `committees`, `committee_members`, `external_tokens`, `defense_sessions`, `async_jobs`, `system_settings`, `notifications`, `audit_logs`, `form19_availability`, `match_recommendations`, `user_documents`.
  - **Idempotent Seed (`bun run db:seed`):** Verified double-run produces identical counts: `49` users (`25` faculty + `24` students, password `Masar@2026` hashed with `Bun.password.hash`), `15` ZU IT rooms, `24` theses, `106` active/completed supervision rows, `3` committees, `7` external tokens (`exam-tok-2026-01` seeded as `pending`).
- **Better Auth (`server/auth.ts`, `server/middleware/auth.ts`):**
  - Drizzle SQLite adapter (`user`, `session`, `account`, `verification`, `jwks`), `emailAndPassword` using `Bun.password.hash` / `Bun.password.verify`, `bearer()` + `jwt()` plugins (`issuer: 'masar.zu.edu.ly'`), dynamic local/LAN `trustedOrigins`, and `requireAuth` (`401`) / `requireRole` (`403`) middleware.

### B. Domain Services & Business Rules
1. **`server/services/supervision.service.ts`:**
   - `assignSupervisorAtomic`: `db.transaction` counting active `zawia + external` rows in `supervisions`, rejecting duplicates (`409 DUPLICATE_SUPERVISION`) and `total >= nationalCap` (`409 NATIONAL_SUPERVISION_CAP_REACHED` with exact Arabic breakdown).
   - `updateExternalQuotaAtomic`: Atomically reconciles external supervision rows against Zawia count and updates `faculty_profiles`.
   - `updateThesisStatusAtomic`: Marks matching `supervisions` as `completed` or `withdrawn`, immediately freeing capacity.
   - `toggleForm6FreezeAtomic`: Tracks `accumulatedFrozenDays` and caps `frozenSemesters` at `2` (`409 FREEZE_LIMIT_REACHED` on 3rd attempt).
2. **`server/services/matching.service.ts`:**
   - `startSmartMatchingJobService`: Persists job in `async_jobs` (`202 Accepted`), computes weighted Arabic token/keyword + load-balance scores (`w1*sim + w2*pref - w3*load`), strictly excludes any faculty at `>= nationalCap`, and writes `match_recommendations`.
3. **`server/services/scheduling.service.ts`:**
   - `createDefenseSessionAtomic`: Rejects unavailable rooms (`409 ROOM_UNAVAILABLE`), overlapping room bookings (`409 SCHEDULE_CONFLICT`), and overlapping committee members (`chair`, `supervisor`, `internalExaminer`, `externalExaminerName`).
   - `startSchedulingJobService`: Persists `202` async job and places unscheduled committees into conflict-free rooms/slots.
4. **`server/services/dto.service.ts`:**
   - `buildAnonymizedBlindReviewDTO`: Allow-listed DTO omitting `studentName`, `studentId`, `studentEmail`, `supervisorName`, and `supervisorId`.
   - `recordAuditLog`: Writes immutable entries to `audit_logs`.

### C. Complete REST Endpoint Inventory (51+ Endpoints)
- **Health & Auth:** `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`, `GET/POST /api/auth/*` (Better Auth native endpoints).
- **Profile & User:** `GET /api/profile`, `PATCH /api/profile`, `GET/PATCH /api/users/:id/profile`, `GET/PATCH /api/users/:id/preferences`, `GET/POST /api/users/:id/documents`, `DELETE /api/users/:id/documents/:docId`.
- **Faculty & Students:** `GET /api/faculty`, `GET /api/faculty/:id`, `PATCH /api/faculty/:id/external-quota`, `PATCH /api/faculty/:id/self-profile`, `GET /api/students`, `GET /api/students/:id`.
- **Theses & Supervision:** `GET/POST /api/theses`, `GET /api/theses/:id`, `PATCH /api/theses/:id/supervisor`, `POST /api/theses/bulk-assign`, `PATCH /api/theses/:id/status`, `POST /api/theses/:id/freeze`, `POST /api/theses/:id/form10`, `POST /api/theses/:id/versions`, `POST /api/theses/:id/comments`, `PATCH /api/theses/:id/checklist/:itemId`.
- **External Portals:** `GET /api/blind-reviews`, `GET/POST /api/external/blind-review/:token`, `GET/POST/PUT /api/external/examiner/:token`.
- **Scheduling & Jobs:** `GET/POST /api/committees`, `GET/POST /api/form19`, `GET /api/rooms`, `GET /api/schedule-slots`, `POST /api/defense-sessions`, `POST /api/matching/run`, `POST /api/scheduling/run`, `GET /api/jobs/:id`, `GET /api/match-recommendations`.
- **Admin, Audit & Notifications:** `GET /api/settings`, `GET/PATCH /api/admin/settings`, `POST /api/admin/import-csv`, `POST /api/admin/reset-demo`, `GET /api/audit-logs`, `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`, `GET /api/snapshot`.

---

## 5. Test Suite Coverage & Latest Verified Results

### A. Backend TDD Suite (`bun test` — `server/tests/*.test.ts`)
**Latest Run Result:** **25 pass, 0 fail, 138 `expect()` assertions** across **6 test files** (`2.92s`), using real Fastify `app.inject()` against isolated in-memory SQLite (`createDatabase(':memory:')`) with `PRAGMA foreign_keys = ON` and full ZU seed.

| Test File | Tests | What It Covers |
|---|---|---|
| `server/tests/cap.test.ts` | **4** | Allows 7th assignment & rejects 8th with `409` Arabic breakdown (`6 Zawia + 1 External`); rejects `4 Zawia + 3 External = 7/7`; rejects duplicate & concurrent race-condition assignments (`Promise.all` → `[200, 409]`); frees slot when thesis transitions to `completed` or `withdrawn`. |
| `server/tests/validation.test.ts` | **8** | Rejects empty/whitespace strings; invalid email; invalid 12-digit Libyan National ID; `endTime <= startTime`; matching weights sum `!== 100` (`50+30+30=110`); negative external quota; Form 10 grades `105` & `-5`; invalid Google Drive URL & file `> 20MB` — asserting `400` Arabic `message` + `fieldErrors` with **0** English Zod defaults. |
| `server/tests/blind-review.test.ts` | **3** | Verifies Form 23 response JSON contains zero occurrences of student name/ID/email or supervisor name; returns `410 Gone` in Arabic for expired tokens (`> 30` days); returns `404` in Arabic for unknown tokens. |
| `server/tests/freeze-examiner.test.ts` | **2** | Verifies Form 6 freeze pauses `computeThesisDelayDays` and rejects a 3rd freeze semester with `409 FREEZE_LIMIT_REACHED`; verifies `exam-tok-2026-01` opens in `pending` state, accepts initial `POST` submission of 3 slots + notes, and supports subsequent `PUT` edits. |
| `server/tests/scheduling-jobs.test.ts` | **3** | Rejects hard room overlap and committee-member overlap with `409 SCHEDULE_CONFLICT`; verifies `POST /api/matching/run` returns `202`, completes via `/api/jobs/:id`, and never recommends `>= 7/7` faculty; verifies `POST /api/scheduling/run` returns `202` and completes conflict-free. |
| `server/tests/auth-rbac-profile.test.ts` | **5** | Returns `401` for unauthenticated protected calls; returns `403` when a student calls `GET/PATCH /api/admin/settings`; issues valid 3-part Better Auth JWT via `/api/auth/token` & validates `/api/auth/me`; persists `PATCH /api/profile` (`fontSizeScale: '125'`, `whatsapp`, specialization tags) in SQLite; verifies `seedDatabase` is 100% idempotent. |

### B. Static, TypeScript & E2E Suites
- **`bun x tsc --noEmit`:** Exited `0` (0 TypeScript errors across `src/`, `server/`, `tests/`).
- **`node scripts/verify-masar.mjs`:** Scored **100 / 100** (`0` critical failures across 49 scanned source files and 22 pages).
- **`tests/e2e/masar.spec.ts` (Playwright):** Contains `3` test blocks (23 routes × 2 viewports = 46 visual/RTL checks + UX & Accessibility suite + Interactive Core Regression suite = 50 total Playwright runs). *Note: This suite passed 50/50 during the earlier `MockMasarRepository` stage and has not yet been re-executed against the live Fastify + Better Auth backend.*

---

## 6. Known Gaps & Next Optional Enhancements
1. **File Binary Upload & Version History UI:** `POST /api/theses/:id/versions` and `POST /api/theses/:id/comments` are implemented in Fastify + Drizzle SQLite, while `StudentAdvisorExplorerPage.tsx` and `StudentDefensePage.tsx` currently keep uploaded PDF metadata in local component state rather than persisting versions to `/api/theses/:id/versions`.
2. **Manual Defense Session Modal:** `POST /api/defense-sessions` (with room & member conflict detection) is implemented and covered by `bun test`, while `SchedulingStudioPage.tsx` currently triggers only the automated `POST /api/scheduling/run` job.
3. **Playwright E2E Re-run:** `tests/e2e/masar.spec.ts` can be updated to authenticate against `/login` (or inject the Better Auth session) and re-run against the live Fastify + SQLite server.
