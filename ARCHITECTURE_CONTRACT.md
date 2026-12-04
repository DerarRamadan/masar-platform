# ARCHITECTURE_CONTRACT.md — منصة مسار (MASAR)
**Institution:** جامعة الزاوية — كلية تقنية المعلومات — قسم هندسة البرمجيات (University of Zawia)
**Design System:** Style A — Madar × ZU Editorial (Strict Arabic RTL, Daylight Warm Stone `#F5F4F2`, Pure White `#FFFFFF`, ZU Royal Blue `#003B8E` <12%, Technical Cyan `#38BDF8` <1% C-Wrap/Halo/Pulse only, Academic Gold `#C5BA73` hairlines & hatched external quota slots only).

## 1. Exact 20-Screen Route Map & Exclusive Write Ownership

### Auth (Subagent C1 — `src/pages/auth/*`)
1. `/login` — `LoginPage.tsx`: University SSO / institutional email login + quick demo role launcher.
2. `/reset-password` — `ResetPasswordPage.tsx`: Institutional password recovery flow.

### Workspace 1: Role Dashboards (Subagent C1 — `src/pages/dashboards/*`)
3. `/dashboard/coordinator` — `CoordinatorDashboardPage.tsx`: Department Coordinator executive overview (active theses, 7/7 cap alerts, Form 23 30-day deadlines, OR-Tools scheduling readiness).
4. `/dashboard/faculty` — `FacultyDashboardPage.tsx`: Unified Faculty Dashboard (active supervisees, Form 10 quick evaluation queue, Form 19 defense date requests, external university quota declaration).
5. `/dashboard/student` — `StudentDashboardPage.tsx`: Student Postgraduate Journey Dashboard (6-stage thesis stepper, Form 6 freeze status, active milestones, supervisor contact via WhatsApp `wa.me`).

### Workspace 2: Supervision & Theses (Subagent C2 — `src/pages/supervision/*`)
6. `/supervision/theses` — `ThesesWorkbenchPage.tsx`: Main Supervision & Theses Workbench with Selectable Table, Table Bottom Navigation (`عرض 1–20 من ...`, Prev/Next, `10|20|50`), Floating Bulk Actions Bar, Side Inspector Drawer / Mobile 390px Bottom Sheet, and 7/7 Supervisor Combobox.
7. `/supervision/smart-matching` — `SmartMatchingLabPage.tsx`: Explainable AI Smart Matching Lab (`TF-IDF/Embeddings` + `Hungarian/Gale-Shapley` async job polling `queued → running → completed`, semantic score breakdown, 1-click assignment).
8. `/supervision/theses/:id` — `ThesisWorkspacePage.tsx`: Individual Thesis Detail Workspace (6-stage stepper, Form 3/6/10/12/13/23 timeline, Form 6 freeze toggle pausing delay counters, Form 10 6-button quick evaluator, Form 23 30-day blind countdown).
9. `/supervision/student-advisors` — `StudentAdvisorExplorerPage.tsx`: Student Advisor Explorer & Proposal Submission (filterable faculty cards with live 7/7 availability bar, research topics, Form 3 proposal upload via `MasarDropzone`).

### Workspace 3: Faculty & 7/7 National Quota (Subagent C3 — `src/pages/faculty/*`)
10. `/faculty/directory` — `FacultyDirectoryPage.tsx`: Faculty Directory & 7/7 National Quota Matrix (25 IT faculty, local ZU solid Royal Blue slots + external university hatched Gold `#C5BA73` slots, filter by availability/rank/track, WhatsApp `wa.me` quick contact).
11. `/faculty/:id` — `FacultyProfilePage.tsx`: Faculty Quick Profile (academic rank, specialization, ZU vs external university supervisees, Form 10/19 history, external quota declaration update).

### Workspace 4: Scheduling & Defenses (Subagent C4 — `src/pages/scheduling/*`)
12. `/scheduling/studio` — `SchedulingStudioPage.tsx`: Smart Scheduling Studio with OR-Tools async job polling (`queued → running → completed`), 15 IT rooms matrix, conflict-free timetable, Saturday-start `MasarDatePicker` + `MasarTimeRange`.
13. `/scheduling/committees` — `CommitteesForm17Page.tsx`: Defense Committees Workbench (Form 17 formation: supervisor, internal examiner, external examiner with 7/7 & conflict validation, Form 17 approval).
14. `/scheduling/availability` — `FacultyDatePickerForm19Page.tsx`: Faculty 3-Date Picker (Form 19 — faculty submits 3 preferred defense dates/time ranges using Saturday-start `MasarDatePicker` & `MasarTimeRange`).
15. `/scheduling/student-defense` — `StudentDefensePage.tsx`: Student Defense & Post-Defense Tracker (scheduled room/date/committee, Form 21/22/25 revision checklist, final PDF upload via `MasarDropzone`).

### Workspace 5: Official Forms, Admin & Audit (Subagent C5 — `src/pages/admin/*`)
16. `/admin/forms-center` — `OfficialFormsCenterPage.tsx`: Official 6 PDF Preview/Export Center (Forms 3, 12, 13, 17, 21, 25 — official University of Zawia letterhead preview, printable layout, instant export).
17. `/admin/users-rooms` — `UsersRoomsImportPage.tsx`: Users, 15 IT Rooms & CSV Import Workbench (`MasarDropzone` CSV uploader with schema validation preview, room capacity/equipment table).
18. `/admin/reports-audit` — `ReportsAuditLogPage.tsx`: Department Reports & Immutable Audit Log (supervision load distribution, Form 6 freeze audit, Form 23 compliance, filterable audit trail).

### Isolated Zero-Login External Portals (Subagent C5 — `src/pages/external/*`, rendered inside `PublicPortalLayout` with ZERO admin sidebar)
19. `/external/blind-review/:token` — `BlindReviewPortalPage.tsx`: Zero-Login Blind Reviewer Portal (Form 23 — strict anonymity hiding student/supervisor identity, 30-day countdown timer, rubric evaluation & confidential PDF upload).
20. `/external/examiner/:token` — `ExternalExaminerPortalPage.tsx`: Zero-Login External Examiner Portal (Form 19/22 — defense invitation details, 3-date confirmation, thesis PDF access, post-defense evaluation submission).

## 2. Drizzle-Aligned Domain & Repository Contract (Subagent B)
- `src/domain/schemas.ts`: Zod schemas for `FacultyMember`, `Student`, `Thesis`, `ThesisStage`, `Form10Evaluation`, `Form23BlindReview`, `DefenseCommittee`, `DefenseRoom`, `DefenseScheduleSlot`, `AsyncJob`, `AuditLogEntry`, `OfficialFormType`, `DemoRole`.
- `src/domain/rules.ts`:
  - `NATIONAL_SUPERVISION_CAP = 7`
  - `validateSupervisorAssignment(faculty, additionalCount = 1)`: rejects if `localActiveCount + externalActiveCount + additionalCount > 7` with Arabic error `"تجاوز السقف الوطني للإشراف (7/7 طلاب على مستوى الجامعات الليبية)"`.
  - `computeThesisDelayDays(thesis, now)`: pauses counter when `form6Freeze.isFrozen === true` (subtracts frozen interval).
  - `computeBlindReviewCountdown(review, now)`: computes remaining days out of 30-day Form 23 SLA and enforces anonymization (`stripIdentityForBlindReview`).
- `src/repositories/types.ts`: `IMasarRepository` — all methods async `Promise<T>`.
- `src/repositories/mock.repository.ts`: `MockMasarRepository` backed by `localStorage` (`masar_zawia_demo_v1`), seeded from `src/mocks/zawiaSeed.ts` (25 real ZU IT faculty starting with د. زايد العربي خليفة، أ.د. السيد عثمان شعرون، د. أسماء مصطفى الخماس، أ.د. العجيلي كشلاف، د. صلاح الدين ريحان، د. زكريا مرغم; 15 rooms; realistic theses & forms; async job state machine `queued → running → completed` for OR-Tools & Smart Matching).
- `src/repositories/index.ts`: Single swappable export `export const masarRepository: IMasarRepository = new MockMasarRepository();`.
- `src/hooks/queries/queryKeys.ts` + domain query/mutation hooks using **STRICT TanStack Query v5 object syntax** (`useQuery({ queryKey, queryFn, staleTime, gcTime })`, `isPending`).
- `src/stores/useUiStore.ts`: Zustand v5 ephemeral UI state (active `demoRole`, sidebar collapsed, selected thesis ID, table filters, pagination, mobile sheet open).

## 3. Non-Negotiable Coding & Verification Laws
- ZERO `@ts-ignore`, `@ts-nocheck`, `: any`.
- ZERO native `<select>`, `<input type="date">`, `<input type="time">`, `<input type="datetime-local">`, or number spinners.
- ZERO physical RTL Tailwind classes (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left-`); logical properties ONLY (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`).
- ZERO direct `mocks/` imports in `src/pages/`.
- ZERO scattered hex colors (`#[0-9a-fA-F]{3,8}`) in `src/pages/`.
- 100% of pages in `src/pages/` import from `@/components/masar` and remain concise (`<= 150` lines).
