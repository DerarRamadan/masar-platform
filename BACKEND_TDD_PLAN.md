# MASAR Platform — Production Backend & TDD Plan (`BACKEND_TDD_PLAN.md`)

**Stack:** Bun (`1.4.2`) + **Fastify** + **Drizzle ORM** (`drizzle-orm/bun-sqlite`) + **SQLite** (`bun:sqlite`, `PRAGMA foreign_keys = ON`, WAL) + **Better Auth** (Drizzle SQLite adapter, `Bun.password`, session cookies + `bearer()` & `jwt()` plugins) + **Shared Arabic Zod** (`src/domain/validation.ts`) + **React Hook Form** + **TanStack Query v5**.

---

## 1. Two Targeted UI Fixes (Rule R1)
1. **Mobile 5-Item Bottom Nav (`src/components/masar/MasarShell.tsx`):**
   - Move the `القائمة` tab (`data-mobile-menu-tab="true"`) from position 1 (far-right in RTL) to position **5 (far-left in RTL)** after the 4 primary role tabs, preserving `grid-cols-5`, `#38BDF8` active indicator, and `masar-chamfer-top-md`.
2. **External Examiner Portal (`src/pages/external/ExternalExaminerPortalPage.tsx` + `src/components/masar/MasarExaminerForm19Card.tsx` + `PublicPortalLayout`):**
   - Seed `exam-tok-2026-01` in **`pending`** status so `/external/examiner/exam-tok-2026-01` opens directly in the interactive Form 19 state (3 preferred dates + time ranges + notes).
   - Add full edit support after submission («تعديل الرد والمواعيد المقترحة» → switches back to editable Form 19 prefilled with saved dates & notes → `PUT /api/external/examiner/:token`).
   - Add **`أ+`** font-size cycle button (`100% → 112.5% → 125%`) and **«العودة لتسجيل الدخول»** (`/login`) inside `PublicPortalLayout` header.

---

## 2. Drizzle SQLite Schema (`server/db/schema.ts`, Rule R2)
All foreign keys enforced via `PRAGMA foreign_keys = ON;`:

| # | Table | Purpose & Key Columns |
|---|-------|-----------------------|
| 1 | `users` | Better Auth user table + MASAR academic fields: `id`, `name`/`fullName`, `email` (unique), `emailVerified`, `image`, `passwordHash` (`Bun.password.hash`), `role` (`coordinator\|faculty\|student`), `academicDegree`, `department`, `whatsapp`, `registrationNumber`, `enrollmentSemester`, `gpa`, `fontSizeScale` (`100\|112.5\|125`), `emailAlerts`, `whatsappAlerts`, `deadlineReminders`, `createdAt`, `updatedAt` |
| 2 | `sessions` / `accounts` / `verifications` / `jwks` | Better Auth core session, credential account (`password` hashed via `Bun.password.hash`), verification, and JWT JWKS tables |
| 3 | `faculty_profiles` | `userId` (PK/FK -> `users.id`), `specializationTags` (JSON), `externalSupervisionsCount`, `externalUniversities` (JSON), `bio`, `maxCap` (default `7`), `isCoordinator`, `isAvailableForNew` |
| 4 | `theses` | `id`, `code` (unique), `title`, `abstract`, `keywords` (JSON), `studentId` (FK), `primarySupervisorId` (FK nullable), `coSupervisorId` (FK nullable), `stage` (`1..4`), `stageKey`, `status` (`active\|frozen\|completed\|withdrawn`), `startedAt`, `expectedDays`, `isFrozen`, `frozenAt`, `unfrozenAt`, `accumulatedFrozenDays`, `frozenReason`, `frozenSemesters` (`0..2`), `formsCompleted` (JSON), `revisionChecklist` (JSON), `createdAt`, `updatedAt` |
| 5 | `supervisions` | `id`, `supervisorId` (FK), `thesisId` (FK nullable), `institutionType` (`zawia\|external`), `institutionName`, `status` (`active\|completed\|withdrawn`), `createdAt`, `updatedAt` |
| 6 | `thesis_versions` | `id`, `thesisId` (FK), `versionNumber`, `fileName`, `fileSizeBytes`, `fileUrl`, `storageType` (`upload\|drive`), `uploadedAt` (immutable) |
| 7 | `thesis_comments` | `id`, `thesisId` (FK), `versionId` (FK), `authorId` (FK), `pageRef`, `body`, `status` (`open\|resolved`), `createdAt` |
| 8 | `form10_reports` | `id`, `thesisId` (FK), `supervisorId` (FK), `semester`, `decision`, `criteriaScores` (JSON — 6 criteria `0..100`), `notes`, `createdAt` |
| 9 | `form_checklists` | `id`, `thesisId` (FK), `formNumber` (`3\|6\|12\|21\|22\|25`), `receiptUrl`, `verifiedBy` (FK nullable), `verifiedAt`, `status` |
| 10 | `rooms` | `id`, `code` (unique), `name`, `building`, `capacity`, `hasProjector`, `hasVideoConf`, `isAvailable`, `createdAt`, `updatedAt` (15 ZU IT rooms) |
| 11 | `committees` & `committee_members` | `committees` (Form 17 metadata + external examiner status/token) + `committee_members` (`thesisId` FK, `type` `seminar\|defense`, `memberName`, `university`, `nationalId`, `role` `chair\|internal\|external\|supervisor`) |
| 12 | `external_tokens` | `id`, `token` (unique), `thesisId` (FK), `type` (`blind_review\|examiner`), `anonymousCode`, `assigneeName`, `assigneeUniversity`, `assignedAt`, `expiresAt` (30 days for Form 23), `status` (`pending\|submitted\|overdue`), `payload` (JSON), `submittedAt`, `createdAt`, `updatedAt` |
| 13 | `defense_sessions` | `id`, `thesisId` (FK), `roomId` (FK), `committeeId` (FK), `date`, `startTime`, `endTime`, `status` (`proposed\|confirmed\|completed`), `decision`, `createdAt`, `updatedAt` |
| 14 | `async_jobs` | `id`, `type` (`matching\|scheduling`), `status` (`queued\|running\|completed\|failed`), `progress`, `stepLabel`, `result` (JSON), `error`, `createdAt`, `updatedAt`, `completedAt` |
| 15 | `system_settings` | Singleton row (`id = 'singleton'`): `activeSemester`, `nationalCap` (`7`), `blindReviewDays` (`30`), `weightSim` (`45`), `weightPref` (`35`), `weightLoad` (`20`), `universityHeader`, `facultyHeader`, `departmentHeader`, `updatedAt` |
| 16 | `notifications` & `audit_logs` | `notifications` (`targetRoles`, `read`, `severity`, `href`) & immutable `audit_logs` (`actorId`, `action`, `entityType`, `entityId`, `beforeJson`, `afterJson`, `createdAt`) |
| 17 | `form19_availability`, `match_recommendations`, `user_documents` | Supporting normalized tables preserving 100% parity with all 22 frontend routes |

---

## 3. Shared Strict Arabic Zod Layer (`src/domain/validation.ts`, Rule R3)
- Global `masarArabicZodErrorMap` (`z.setErrorMap`) ensures **zero English Zod error defaults** anywhere.
- Enforces: trimmed non-empty strings, valid email, 12-digit Libyan National ID (`/^[12]\d{11}$/`), Libyan phone/WhatsApp, `endTime > startTime`, matching weights sum `=== 100`, non-negative numbers, grade range `0..100`, Google Drive URL validation, and `<= 20MB` file size limit.
- Unified error envelope on all `4xx`/`5xx` API responses:
  ```json
  { "error": { "code": "...", "message": "رسالة عربية واضحة", "fieldErrors": { "field": "رسالة الحقل" } } }
  ```

---

## 4. Fastify + Better Auth REST API Surface (`server/*`, Rule R4)
- **Auth (Better Auth + Convenience REST wrappers):**
  - `ALL /api/auth/*` (Better Auth native endpoints: `/api/auth/sign-in/email`, `/api/auth/sign-out`, `/api/auth/get-session`, `/api/auth/token`, `/api/auth/jwks`)
  - `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`
- **Profile & Preferences:**
  - `GET /api/profile`, `PATCH /api/profile`
  - `GET/PATCH /api/users/:id/profile`, `GET/PATCH /api/users/:id/preferences`, `GET/POST/DELETE /api/users/:id/documents`
- **Faculty & Students:**
  - `GET /api/faculty`, `GET /api/faculty/:id`, `PATCH /api/faculty/:id/external-quota`, `PATCH /api/faculty/:id/self-profile`
  - `GET /api/students`, `GET /api/students/:id`
- **Theses, Atomic 7/7 Cap, Form 6 Freeze, Form 10, Versions & Comments:**
  - `GET /api/theses`, `GET /api/theses/:id`, `POST /api/theses`
  - `PATCH /api/theses/:id/supervisor` (atomic SQLite transaction `db.transaction` enforcing 7/7 cap → `409 NATIONAL_SUPERVISION_CAP_REACHED`)
  - `POST /api/theses/bulk-assign`
  - `PATCH /api/theses/:id/status` (completing/withdrawing releases supervision slot)
  - `POST /api/theses/:id/freeze` (Form 6 freeze, max `2` semesters → `409 FREEZE_LIMIT_REACHED`)
  - `POST /api/theses/:id/form10`, `POST /api/theses/:id/versions`, `POST /api/theses/:id/comments`, `PATCH /api/theses/:id/checklist/:itemId`
- **External Token Portals (Zero-Login):**
  - `GET /api/blind-reviews` (authenticated)
  - `GET/POST /api/external/blind-review/:token` (strips student & supervisor identity at API level; `410 Gone` if expired >30 days; `404` if invalid)
  - `GET/POST/PUT /api/external/examiner/:token` (supports initial Form 19 submission AND subsequent edits of 3 dates + notes)
- **Committees, Scheduling & Async Jobs (`202 Accepted`):**
  - `GET/POST /api/committees`, `GET/POST /api/form19`, `GET /api/rooms`, `GET /api/schedule-slots`
  - `POST /api/defense-sessions` (hard room & committee-member overlap detection → `409 SCHEDULE_CONFLICT`)
  - `POST /api/matching/run` (`202`), `POST /api/scheduling/run` (`202`), `GET /api/jobs/:id`, `GET /api/match-recommendations`
- **Admin, RBAC (`coordinator` only), Audit & Notifications:**
  - `GET/PATCH /api/admin/settings` (`403` for non-coordinators), `POST /api/admin/import-csv`, `POST /api/admin/reset-demo`
  - `GET /api/audit-logs`, `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`, `GET /api/snapshot`

---

## 5. Strict TDD Matrix (`server/tests/*.test.ts`, Rule R5)
1. **`cap.test.ts`:** 7th student allowed, 8th rejected (`409` Arabic breakdown), `4 Zawia + 3 external = 7` rejected, duplicate/concurrent assignment rejected, completing/withdrawing thesis frees slot.
2. **`validation.test.ts`:** Empty/whitespace inputs, invalid email, invalid 12-digit Libyan National ID, `endTime <= startTime`, weights sum `!== 100` (`50+30+30=110`), negative numbers, grade `105` & `-5`, invalid Drive URL, file `> 20MB` — all return `400` Arabic `message` + `fieldErrors` with zero English Zod defaults.
3. **`blind-review.test.ts`:** Anonymity assertion (zero student name/ID/email or supervisor name in response JSON), expired token `410 Gone` in Arabic, unknown token `404`.
4. **`freeze-examiner.test.ts`:** Form 6 freeze pauses delay calculation, 3rd freeze semester rejected (`409`), external examiner submits AND later edits Form 19 + 3 proposed dates.
5. **`scheduling-jobs.test.ts`:** Hard room overlap (`409`), committee-member overlap (`409`), `POST /api/matching/run` (`202` → `completed` respecting `7/7`), `POST /api/scheduling/run` (`202` → `completed` conflict-free).
6. **`auth-rbac-profile.test.ts`:** Better Auth login/JWT/session cookies, unauthenticated `401`, student calling `/api/admin/settings` `403`, `/api/profile` update (`fontSizeScale: '125'`, WhatsApp, specialization tags) persists in SQLite across re-fetch, idempotent seed verification.
