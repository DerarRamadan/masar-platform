# التقرير الجنائي الشامل لمنصة «مسار» (READ-ONLY FORENSIC AUDIT REPORT)

- **المشروع:** `masar-platform` — جامعة الزاوية، كلية تقنية المعلومات (قسم هندسة البرمجيات)
- **المكدس التقني:** React 19 + Vite 6 + TanStack Query v5 + React Hook Form + Zod + Fastify 5 + Better Auth + Drizzle ORM (SQLite)
- **وضع التنفيذ:** تدقيق جنائي للقراءة فقط (`Read-Only Forensic Audit`) — **صفر تعديلات على أي ملف كود**.
- **تاريخ التدقيق:** 2026-12-05

---

## القسم 0: سجل التغطية وإثبات القراءة فقط (Coverage Ledger)

### إحصائية التغطية الكاملة (Zero-Skip Audit)
| البند المفحوص | العدد المفحوص / الإجمالي | التغطية |
| :--- | :---: | :---: |
| **صفحات الواجهة (`src/pages/**`)** | `22 / 22` صفحة (`23` مساراً في `src/router.tsx` مع مسار `/profile`) | **100%** |
| **نقاط نهاية Fastify (`server/routes/*.ts` + `server/app.ts`)** | `63 / 63` (`62` مسار REST صريح + `1` مسار تمرير Better Auth `/api/auth/*`) | **100%** |
| **النماذج (`<form>`) والـ Modals وملفات الرفع (`MasarDropzone`)** | `11` عنصر `<form>` + `4` مناطق رفع/إجراء مستقلة (`15` وحدة إدخال) | **100%** |
| **استعلامات القوائم والجداول والـ `Select` (`db.select`)** | `15 / 15` دالة استعلام قائمة في `server/services/dto.service.ts` و`theses.routes.ts` | **100%** |
| **الحوادث المرصودة في الاختبار اليدوي** | `5 / 5` (`AUD-INC-001` إلى `AUD-INC-005`) | **100%** |

### ملخص الثغرات المكتشفة حسب الخطورة
| مستوى الخطورة | العدد | النطاق والمعرّفات |
| :--- | :-: | :--- |
| **`P0` — حرج / أمني / اختراق صلاحيات / عطل وظيفي كامل** | **16** | `AUD-INC-001`, `AUD-INC-002`, `AUD-INC-003`, `AUD-RBAC-001`..`AUD-RBAC-013` |
| **`P1` — منطق أعمال / آلة الحالات / شروط مسبقة مفقودة** | **14** | `AUD-INC-004`, `AUD-SM-001`..`AUD-SM-013` |
| **`P2` — النماذج / سلوك `Enter` / النجوم `*` / الترتيب `ORDER BY`** | **23** | `AUD-INC-005`, `AUD-FORM-001`..`AUD-FORM-012`, `AUD-ORD-001`..`AUD-ORD-010` |
| **`P3` — تناسق واجهة / تجربة مستخدم / نصوص وملصقات** | **6** | `AUD-UI-001`..`AUD-UI-006` |
| **الإجمالي الكلي للثغرات الموثقة** | **59** | موزعة على 4 موجات إصلاح جراحي في القسم 7 |

### إثبات القراءة فقط (`git status --short`)
> لم يتم تعديل أو حذف أو إعادة تنسيق أي ملف كود طوال هذا التدقيق. الملف الوحيد الذي أُنشئ هو `?? FORENSIC_AUDIT_REPORT.md` (الحالة أدناه تعكس حالة مستودع العمل السابقة قبل التدقيق مضافاً إليها هذا التقرير فقط):

```text
 M .gitignore
 M index.html
 M package.json
 M playwright.config.ts
 M src/components/masar/MasarAcademicWidgets.tsx
 M src/components/masar/MasarDataDisplay.tsx
 M src/components/masar/MasarInputs.tsx
 M src/components/masar/MasarPickers.tsx
 M src/components/masar/MasarPrimitives.tsx
 M src/components/masar/MasarShell.tsx
 M src/components/masar/index.ts
 M src/components/masar/types.ts
 M src/domain/rules.ts
 M src/domain/schemas.ts
 M src/hooks/queries/queryKeys.ts
 M src/hooks/queries/useMasarQueries.ts
 M src/mocks/zawiaSeed.ts
 M src/pages/admin/OfficialFormsCenterPage.tsx
 M src/pages/admin/ReportsAuditLogPage.tsx
 M src/pages/admin/SystemSettingsPage.tsx
 M src/pages/admin/UsersRoomsImportPage.tsx
 M src/pages/auth/LoginPage.tsx
 M src/pages/auth/ResetPasswordPage.tsx
 M src/pages/dashboards/CoordinatorDashboardPage.tsx
 M src/pages/dashboards/FacultyDashboardPage.tsx
 M src/pages/dashboards/StudentDashboardPage.tsx
 M src/pages/external/BlindReviewPortalPage.tsx
 M src/pages/external/ExternalExaminerPortalPage.tsx
 M src/pages/faculty/FacultyDirectoryPage.tsx
 M src/pages/faculty/FacultyProfilePage.tsx
 M src/pages/faculty/FacultySelfProfilePage.tsx
 M src/pages/scheduling/CommitteesForm17Page.tsx
 M src/pages/scheduling/FacultyDatePickerForm19Page.tsx
 M src/pages/scheduling/SchedulingStudioPage.tsx
 M src/pages/scheduling/StudentDefensePage.tsx
 M src/pages/supervision/SmartMatchingLabPage.tsx
 M src/pages/supervision/StudentAdvisorExplorerPage.tsx
 M src/pages/supervision/ThesesWorkbenchPage.tsx
 M src/pages/supervision/ThesisWorkspacePage.tsx
 M src/repositories/index.ts
 M src/repositories/mock.repository.ts
 M src/repositories/types.ts
 M src/router.tsx
 M src/styles/globals.css
 M src/styles/tokens.css
 M tailwind.config.ts
 M tests/e2e/masar.spec.ts
 M tsconfig.json
 M tsconfig.tsbuildinfo
 M vite.config.ts
?? APP_STATUS_REPORT.md
?? BACKEND_TDD_PLAN.md
?? FORENSIC_AUDIT_REPORT.md
?? REPAIR_PLAN.md
?? USER_GUIDE_AND_MANUAL_QA.md
?? UX_UPGRADE_PLAN.md
?? bunfig.toml
?? drizzle.config.ts
?? package-lock.json
?? public/fonts/
?? scripts/dev-all.mjs
?? server/
?? src/components/masar/MasarAccountChrome.tsx
?? src/components/masar/MasarExaminerForm19Card.tsx
?? src/components/masar/MasarManualSessionModal.tsx
?? src/components/masar/MasarOfficialFormSheet.tsx
?? src/components/masar/MasarProfileWidgets.tsx
?? src/components/masar/MasarVersionsCommentsPanel.tsx
?? src/domain/validation.ts
?? src/lib/apiErrors.ts
?? src/repositories/api.repository.ts
```

---

## القسم 1: التشريح الجنائي للحوادث الخمس المرصودة في الاختبار اليدوي (Incident Dossiers)

### 1) `AUD-INC-001` — هوية وصلاحيات «د. زايد العربي خليفة» (`P0`)
- **مسار البيانات الكامل:**
  1. **Seed (`src/mocks/zawiaSeed.ts:24-34`):**
     ```ts
     id: 'fac-01', fullName: 'د. زايد العربي خليفة',
     email: 'z.khalifa@zu.edu.ly', isCoordinator: true,
     ```
  2. **DB Seeding (`server/db/seed.ts:110`):**
     ```ts
     role: fac.isCoordinator ? 'coordinator' : 'faculty',
     ```
     يُخزَّن في جدول `users` بدور `coordinator` (وليس `faculty`)، وهو المنسق الوحيد في الـ Seed.
  3. **Better Auth + Middleware (`server/auth.ts:60`, `server/middleware/auth.ts:44-56`):**
     ```ts
     role: { type: 'string', required: false, defaultValue: 'student' }, // server/auth.ts:60
     const row = db.select().from(users).where(eq(users.id, userId)).get(); // server/middleware/auth.ts:44
     return { ..., role: row.role, ... }; // server/middleware/auth.ts:51
     ```
  4. **صفحة الدخول وافتراضات المتجر (`src/pages/auth/LoginPage.tsx:24,45` + `src/stores/useUiStore.ts:6-7,69-70`):**
     ```ts
     defaultValues: { email: 'z.khalifa@zu.edu.ly', password: DEMO_PASS }, // LoginPage.tsx:45
     return { demoRole: 'coordinator', activeUserId: 'fac-01', isAuthenticated: false, authToken: null }; // useUiStore.ts:68-73
     ```
  5. **قائمة الـ Sidebar والـ Fallback (`src/router.tsx:68-73,140-152,295-317`):**
     ```ts
     if (role === 'student') { ... }
     if (role === 'faculty') { ... }
     return [ /* 11 عنصراً للمنسق */ ]; // src/router.tsx:140-152 (أي دور غير student/faculty يسقط هنا!)
     ```
     ولا يوجد أي Route Guard حسب الدور في `src/router.tsx:295-317` (`MISSING_IN_CODE`).
  6. **أيقونة التبديل `⇕` أسفل القائمة الجانبية (`src/components/masar/MasarShell.tsx:200-220`):**
     ```tsx
     <ChevronsUpDown className="h-4 w-4 shrink-0 text-on-surface-muted" strokeWidth={1.6} /> // MasarShell.tsx:219
     ```
     هذه الأيقونة تفتح قائمة الحساب `MasarUserMenu` (`src/components/masar/MasarAccountChrome.tsx:160-232`: ملفي الشخصي، مستنداتي، تفضيلات الخط، تسجيل الخروج) وليست Role Switcher، لكنها تستخدم رمز تبديل الحسابات `⇕` الموحي بوجود تبديل أدوار.
  7. **اعتماد أي مشرف من الباك إند (`server/routes/theses.routes.ts:137`):**
     ```ts
     const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
     ```
- **السبب الجذري (سطر واحد):** د. زايد (`fac-01`) مُسجَّل صراحةً في الـ Seed كـ `coordinator` وهو البريد الافتراضي المُعبّأ تلقائياً في `/login` مع افتراض `useUiStore` لدور `coordinator`، بينما يوسّع المسار `PATCH /api/theses/:id/supervisor` الصلاحية لـ `faculty` أيضاً مما يسمح لأي عضو تدريس باعتماد مشرفين لأي طالب، مع غياب تام لحراسة المسارات بالأدوار في `src/router.tsx`.

---

### 2) `AUD-INC-002` — إرسال نموذج خطة البحث (الطالب) عند ضغط `Enter` ببيانات ناقصة + السماح بتكرار التقديم (`P0`)
- **مسار البيانات الكامل:**
  1. **الإرسال العرضي بزر `Enter` (`src/pages/supervision/StudentAdvisorExplorerPage.tsx:120-127,139`):**
     ```tsx
     <form onSubmit={handleSubmit} className="space-y-3" noValidate> // line 120 — MISSING_IN_CODE: onKeyDown
     <MasarInput label="الكلمات المفتاحية (مفصولة بفاصلة)" ... /> // line 127 — <input type="text">
     <MasarButton type="submit" fullWidth ...> // line 139
     ```
     ضغط `Enter` داخل حقل «الكلمات المفتاحية» (وهو `<input type="text">` قياسي داخل `<form>`) يفعّل الإرسال التلقائي للـ HTML Form لعدم وجود `onKeyDown` يمنع ذلك ولعدم استخدام مكوّن وسوم (`ChamferedTagInput`).
  2. **التحقّق الضعيف وحقن قيم افتراضية صامتة (`src/pages/supervision/StudentAdvisorExplorerPage.tsx:70,79` + `src/domain/validation.ts:247-256`):**
     ```ts
     keywords: keywords.length > 0 ? keywords : ['هندسة البرمجيات', 'نموذج 13'], // StudentAdvisorExplorerPage.tsx:70
     preferredSupervisorId: z.string().trim().min(1).nullable().optional(), // validation.ts:254
     rankedSupervisorIds: z.array(z.string().trim().min(1)).max(3, ...).optional(), // validation.ts:255
     ```
     الفرونت إند يحقن كلمتين افتراضيتين صامتاً إذا تُرك الحقل فارغاً، والرغبات الثلاث (`preferredSupervisorId`, `rankedSupervisorIds`) اختيارية في Zod (لا يوجد `.min(1)` ولا إلزام بالرغبات)، وملف الـ PDF اختياري تماماً (`if (file) await addVersion...` في السطر `79`).
  3. **تجاهل الباك إند للرغبات وغياب منع التكرار (`server/routes/theses.routes.ts:74-118` + `server/db/index.ts:104-128`):**
     ```ts
     app.post('/api/theses', async (request, reply) => {
       const actor = await requireAuth(auth, db, request); // لا يتحقق من دور student ولا من actor.id === body.studentId
       // MISSING_IN_CODE: لا يوجد أي فحص لوجود رسالة نشطة مسبقة لنفس studentId
       db.insert(theses).values({ /* لا يخزن preferredSupervisorId ولا rankedSupervisorIds إطلاقاً! */ }).run();
     ```
     كما لا يوجد في `server/db/index.ts:104-128` أو `server/db/schema.ts:97-127` أي Partial Unique Index على `theses(student_id)` (`MISSING_IN_CODE`).
- **السبب الجذري (سطر واحد):** غياب منع إرسال `Enter` داخل `<form>` + حقن كلمات مفتاحية افتراضية صامتة في الواجهة + جعل الرغبات وملف الـ PDF اختيارية (بل وتجاهل تخزين الرغبات في DB) + غياب فحص/قيد تفرد الرسالة النشطة لكل طالب في `POST /api/theses` وقاعدة البيانات.

---

### 3) `AUD-INC-003` — فراغ نتائج «مختبر المطابقة الذكية» رغم رسالة النجاح `100% — تم توليد 5 توصية` (`P0`)
- **مسار البيانات الكامل (`UI → Fastify → Repository → TanStack Query → Render`):**
  1. **الضغط على الزر (`src/pages/supervision/SmartMatchingLabPage.tsx:45-46,81-85`):**
     ```ts
     const { data: recommendations = [] } = useMatchRecommendations(targetThesisId || undefined); // line 45
     const { data: polledJob } = useAsyncJobPolling(activeJobId); // line 46
     startAsyncJob.mutate({ type: 'smart_matching', thesisId: targetThesisId }, { onSuccess: (job) => setActiveJobId(job.jobId) }); // line 84
     ```
  2. **استجابة Fastify الحرفية (`POST /api/matching/run` في `server/routes/scheduling.routes.ts:246-263` + `server/services/matching.service.ts:142-217`):**
     - استجابة `202 Accepted` الأولى:
       ```json
       { "id": "job-match-xxxxxxxx", "jobId": "job-match-xxxxxxxx", "type": "smart_matching", "status": "queued", "progress": 15, "stepLabel": "بدء تحليل النصوص الأكاديمية وفحص السقف الوطني (7/7)...", "createdAt": "...", "updatedAt": "...", "completedAt": null, "resultSummary": null }
       ```
     - استجابة `GET /api/jobs/:id` بعد اكتمال `queueMicrotask`:
       ```json
       { "id": "job-match-xxxxxxxx", "jobId": "job-match-xxxxxxxx", "type": "smart_matching", "status": "completed", "progress": 100, "stepLabel": "اكتملت المطابقة الذكية: تم توليد 5 توصية متوافقة مع السقف الوطني (7/7).", "resultSummary": "اكتملت المطابقة الذكية: تم توليد 5 توصية متوافقة مع السقف الوطني (7/7)." }
       ```
  3. **مفاتيح `TanStack Query` والخلل القاتل في `invalidateQueries` (`src/hooks/queries/queryKeys.ts:34-35` + `src/hooks/queries/useMasarQueries.ts:174-178`):**
     ```ts
     // src/hooks/queries/queryKeys.ts:34-35
     matchRecommendations: (thesisId?: string) =>
       [...masarKeys.all, 'matchRecommendations', thesisId ?? 'all'] as const,

     // src/hooks/queries/useMasarQueries.ts:174-178
     if (job?.status === 'completed') {
       void queryClient.invalidateQueries({ queryKey: masarKeys.matchRecommendations() });
     }
     ```
     - الاستعلام النشط في الصفحة يشترك في المفتاح **`['masar', 'matchRecommendations', '<targetThesisId>']`** (`useMasarQueries.ts:160`).
     - دالة `useAsyncJobPolling` تُبطل المفتاح **`['masar', 'matchRecommendations', 'all']`** لأن `thesisId` غير مُمرَّر فيتحول إلى `'all'`!
     - بالتالي لا يطابق بادئة الاستعلام أبداً، ولا يعاد استدعاء `GET /api/match-recommendations?thesisId=<id>` وتبقى `recommendations = []` في `SmartMatchingLabPage.tsx:58,132`!
  4. **لماذا سمح بتشغيل المطابقة على رسالة ناقصة بلا PDF وبلا رغبات؟**
     - `server/services/matching.service.ts:42-63`: `MISSING_IN_CODE` لأي فحص لوجود ملف PDF في `thesis_versions` أو وجود رغبات مصنفة؛ بل إن السطر `89` يحسب `pref` بعبارة صورية `const pref = matchedKeywords.length > 0 ? 0.9 : 0.65` لعدم تخزين الرغبات في جدول `theses` أصلاً.
     - `SmartMatchingLabPage.tsx:118`: تعطيل الزر يتحقق فقط من `!targetThesisId || startAsyncJob.isPending`.
- **السبب الجذري (سطر واحد):** مفتاح `masarKeys.matchRecommendations()` يُرجع `['masar', 'matchRecommendations', 'all']` فلا يُبطل كاش `['masar', 'matchRecommendations', targetThesisId]` عند اكتمال المهمة فتظل التوصيات الـ 5 مخفية، كما تفتقر `executeMatchingComputation` لأي تحقق من اكتمال PDF ورغبات نموذج 13.

---

### 4) `AUD-INC-004` — تفعيل نموذج 10 وزر رفع PDF والملاحظات في المرحلة 1 + تلوّث `(PDF / CSV)` وقصّ الترويسة (`P1`)
- **مسار البيانات الكامل:**
  1. **تفعيل نموذج 10 لرسالة بلا مشرف في المرحلة 1:**
     - الواجهة (`src/pages/supervision/ThesisWorkspacePage.tsx:128`):
       ```tsx
       <MasarForm10Evaluator value={currentUiF10} onChange={handleForm10Change} monthLabel={latestF10?.monthLabel ?? 'الفصل الأول 2026'} disabled={submitForm10.isPending} />
       ```
       `MISSING_IN_CODE`: لا يوجد أي شرط يتحقق من `thesis.stage === 'progress_form10'` أو `Boolean(thesis.supervisorId)` أو `!thesis.form6Freeze.isFrozen` أو صلاحية الدور!
     - الباك إند (`server/routes/theses.routes.ts:227-260`): يتحقق فقط من `requireRole(..., ['coordinator', 'faculty'])` ووجود الرسالة؛ `MISSING_IN_CODE` لفحص المرحلة أو وجود مشرف أو عدم التجميد.
  2. **تفعيل زر «اعتماد وإرفاق النسخة الجديدة» بلا ملف + نص `(PDF / CSV)`:**
     - نص التلوث (`src/components/masar/MasarInputs.tsx:470` + `src/components/masar/MasarVersionsCommentsPanel.tsx:163-169`):
       ```ts
       helperText = 'اسحب الملف وأفلته هنا أو انقر للاختيار (PDF / CSV)', // MasarInputs.tsx:470
       <MasarDropzone label="إرفاق نسخة جديدة من الرسالة" accept=".pdf" ... /> // MasarVersionsCommentsPanel.tsx:163 (لم يمرّر helperText!)
       ```
     - زر الإرفاق النشط بلا ملف (`src/components/masar/MasarVersionsCommentsPanel.tsx:188-196`):
       ```tsx
       <MasarButton type="button" fullWidth disabled={addVersion.isPending} onClick={handleUploadVersion}>
       ```
       `MISSING_IN_CODE`: لا يتحقق من `(storageMode === 'upload' && !selectedFile) || (storageMode === 'drive' && !driveUrl.trim())`.
     - لوحة الملاحظات (`MasarVersionsCommentsPanel.tsx:236-271`): مفعّلة في المرحلة 1 حتى بدون مشرف مسند للرسالة (`disabled={addComment.isPending || versions.length === 0}` فقط).
  3. **قصّ/تداخل الترويسة مع سطر بيانات الطالب:**
     - الشريط العلوي `MasarShell.tsx:299`: `className="sticky top-0 z-20 hidden min-h-[52px] ..."` مثبّت فوق المحتوى المتدفق في `<main>` (`MasarShell.tsx:295,386`) بدون `scroll-mt` في الترويسات، بينما يضع `MasarPrimitives.tsx:316` تخطيط `sm:flex-row sm:items-end` حيث تزاحم أزرار `actions` الثلاثة في `ThesisWorkspacePage.tsx:104-117` عمود العنوان والسطر الفرعي `subtitle` (`الطالب: ... · المشرف: ...`)، كما أن `body { overflow-x: hidden }` (`src/styles/globals.css:21`) مع `sticky top-0 z-20` يقصّ الجزء العلوي من الترويسة عند أي تمرير أو تكبير خط (`112.5%`/`125%`).
- **السبب الجذري (سطر واحد):** غياب حراسة المرحلة/المشرف عن `MasarForm10Evaluator` و`POST /api/theses/:id/form10` و`MasarVersionsCommentsPanel`، وعدم تمرير `helperText` خاص بالـ PDF وعدم تعطيل زر الرفع عند فراغ الملف، مع تداخل الشريط العلوي `sticky top-0 z-20` وتزاحم `sm:items-end` في `MasarPageHeader`.

---

### 5) `AUD-INC-005` — ظهور الرسائل الجديدة في آخر صفحة بجدول «الرسائل والإشراف» (`P2`)
- **مسار البيانات الكامل:**
  1. **استعلام Drizzle (`server/services/dto.service.ts:138-139`):**
     ```ts
     export function listThesisDTOs(db: MasarDb): Thesis[] {
       const thesisRows = db.select().from(theses).all(); // MISSING_IN_CODE: .orderBy(desc(theses.createdAt))
     ```
  2. **الفرونت إند (`src/pages/supervision/ThesesWorkbenchPage.tsx:24,41` + `src/stores/useUiStore.ts:165`):**
     ```ts
     const pagedTheses = useMemo(() => theses.slice((ui.currentPage - 1) * ui.pageSize, ui.currentPage * ui.pageSize), ...); // line 41
     pageSize: 20, // useUiStore.ts:165 — ومع 24 رسالة مبدئية، أي رسالة جديدة تأخذ الفهرس 24+ (الصفحة 2!)
     ```
- **السبب الجذري (سطر واحد):** غياب جملة `.orderBy(desc(theses.createdAt))` في `listThesisDTOs` (`server/services/dto.service.ts:139`) وغياب الترتيب في `ThesesWorkbenchPage.tsx:41` يجعل SQLite يُرجع الرسائل بترتيب الإدراج التصاعدي (`rowid`) فتسقط كل رسالة جديدة في آخر صفحة.

---

## القسم 2: مصفوفة صلاحيات الباك إند الكاملة (All 63 Fastify Endpoints × 5 Roles)

> **ملاحظة معمارية مهمة:** جميع المسارات في المشروع لا تستخدم Fastify `preHandler` hook، بل تستدعي `requireAuth` أو `requireRole` داخل جسم الـ handler (`server/middleware/auth.ts:59-90`). القيمة `MISSING_IN_CODE` تعني غياب التحقق تماماً في الكود.

| # | Method & Path | File:Line | Auth Guard (Actual) | Allowed Roles (Actual) | Ownership / IDOR Check (Drizzle WHERE) | Mass-Assignment / Zod Check | Severity & ID |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `GET /api/health` | `server/app.ts:41` | None (Public probe) | All (Public) | N/A | N/A | OK |
| 2 | `POST /api/auth/login` | `server/routes/auth.routes.ts:38` | Public (`signInEmail`) | All (Public) | By email+password | `loginInputSchema` | OK |
| 3 | `POST /api/auth/logout` | `server/routes/auth.routes.ts:99` | Session cookie/Bearer (`signOut`) | Authenticated | Own session | None | OK |
| 4 | `GET /api/auth/me` | `server/routes/auth.routes.ts:109` | `requireAuth` (L110) | `coordinator, faculty, student` | Own `actor` | N/A | OK |
| 5 | `POST /api/auth/reset-password` | `server/routes/auth.routes.ts:115` | Public | All (Public) | None (logs audit with `actorRole:'student'`) | `resetPasswordInputSchema` | `P3` (`AUD-UI-001`) |
| 6 | `POST /api/auth/change-password` | `server/routes/auth.routes.ts:134` | `requireAuth` (L135) | `coordinator, faculty, student` | `targetUserId !== actor.id && actor.role !== 'coordinator'` (L139) | `changePasswordInputSchema` | OK |
| 7 | `GET/POST /api/auth/*` | `server/routes/auth.routes.ts:194` | Better Auth `auth.handler` (L213) | Better Auth managed | Better Auth managed | **تحذير:** `sign-up/email` مفتوح افتراضياً في `emailAndPassword.enabled: true` (`server/auth.ts:49-50`) دون تعطيل التسجيل الذاتي | `P0` (`AUD-RBAC-001`) |
| 8 | `GET /api/profile` | `server/routes/profile.routes.ts:123` | `requireAuth` (L124) | `coordinator, faculty, student` | `actor.id` فقط (L125) | N/A | OK |
| 9 | `PATCH /api/profile` | `server/routes/profile.routes.ts:138` | `requireAuth` (L139) | `coordinator, faculty, student` | `actor.id` فقط (L141) | `updateProfileInputSchema` (يسمح بتغيير `email` دون التحقق من تفرده -> قد يرمي 500 SQLite UNIQUE) | `P2` (`AUD-FORM-011`) |
| 10 | `GET /api/users/:id/profile` | `server/routes/profile.routes.ts:146` | `requireAuth` (L147) | `coordinator, faculty, student` | `MISSING_IN_CODE` — أي طالب يقرأ ملف وهاتف وبريد أي مستخدم/طالب آخر! | N/A | `P0` (`AUD-RBAC-002`) |
| 11 | `PATCH /api/users/:id/profile` | `server/routes/profile.routes.ts:155` | `requireAuth` (L156) | Self or `coordinator` | `params.id !== actor.id && actor.role !== 'coordinator'` (L157) | `updateProfileInputSchema` | OK |
| 12 | `GET /api/users/:id/preferences` | `server/routes/profile.routes.ts:165` | `requireAuth` (L166) | `coordinator, faculty, student` | `MISSING_IN_CODE` — أي مستخدم يقرأ تفضيلات أي مستخدم آخر | N/A | `P1` (`AUD-RBAC-002`) |
| 13 | `PATCH /api/users/:id/preferences` | `server/routes/profile.routes.ts:170` | `requireAuth` (L171) | Self or `coordinator` | `params.id !== actor.id && actor.role !== 'coordinator'` (L172) | `updatePreferencesInputSchema` | OK |
| 14 | `GET /api/users/:id/documents` | `server/routes/profile.routes.ts:196` | `requireAuth` (L197) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: أي طالب يقرأ المستندات الشخصية لأي مستخدم آخر! | N/A | `P0` (`AUD-RBAC-003`) |
| 15 | `POST /api/users/:id/documents` | `server/routes/profile.routes.ts:201` | `requireAuth` (L202) | Self or `coordinator` | `params.id !== actor.id && actor.role !== 'coordinator'` (L203) | `addUserDocumentInputSchema` | OK |
| 16 | `DELETE /api/users/:id/documents/:docId` | `server/routes/profile.routes.ts:235` | `requireAuth` (L238) | Self or `coordinator` | `params.id !== actor.id && actor.role !== 'coordinator'` (L239) | N/A | OK |
| 17 | `GET /api/faculty` | `server/routes/faculty.routes.ts:25` | `requireAuth` (L26) | `coordinator, faculty, student` | Public academic directory for logged-in users | N/A | OK |
| 18 | `GET /api/faculty/:id` | `server/routes/faculty.routes.ts:30` | `requireAuth` (L31) | `coordinator, faculty, student` | Directory detail | N/A | OK |
| 19 | `PATCH /api/faculty/:id/external-quota` | `server/routes/faculty.routes.ts:39` | `requireRole(['coordinator','faculty'])` (L42) | `coordinator`, self `faculty` | `actor.role === 'faculty' && actor.id !== params.id` (L43) | `updateExternalQuotaInputSchema` | OK |
| 20 | `PATCH /api/faculty/:id/self-profile` | `server/routes/faculty.routes.ts:67` | `requireRole(['coordinator','faculty'])` (L70) | `coordinator`, self `faculty` | `actor.role === 'faculty' && actor.id !== params.id` (L71) | `updateProfileInputSchema` | OK |
| 21 | `GET /api/students` | `server/routes/faculty.routes.ts:138` | `requireAuth` (L139) | `coordinator, faculty, student` | `MISSING_IN_CODE` — الطالب يقرأ قائمة كل الطلاب وأرقامهم الوطنية/قيدهم ومعدلاتهم `gpa` وهواتفهم! | N/A | `P0` (`AUD-RBAC-004`) |
| 22 | `GET /api/students/:id` | `server/routes/faculty.routes.ts:143` | `requireAuth` (L144) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: الطالب يقرأ بيانات ومعدل `gpa` أي طالب آخر! | N/A | `P0` (`AUD-RBAC-004`) |
| 23 | `GET /api/theses` | `server/routes/theses.routes.ts:41` | `requireAuth` (L44) | `coordinator, faculty, student` | `MISSING_IN_CODE` — الطالب يقرأ رسائل جميع الطلاب الآخرين وتقييماتهم النموذج 10؛ والعضو يقرأ كل الرسائل دون تصفية! | Query filter only | `P0` (`AUD-RBAC-005`) |
| 24 | `GET /api/theses/:id` | `server/routes/theses.routes.ts:65` | `requireAuth` (L66) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: الطالب يقرأ تفاصيل وتقييمات وملاحظات رسالة أي طالب آخر! | N/A | `P0` (`AUD-RBAC-005`) |
| 25 | `POST /api/theses` | `server/routes/theses.routes.ts:74` | `requireAuth` (L75) | `coordinator, faculty, student` | `MISSING_IN_CODE` — لا يتحقق أن `body.studentId === actor.id` عندما يكون الفاعل `student`! يستطيع الطالب إنشاء رسائل باسم أي طالب آخر! | `createThesisProposalInputSchema` (يتجاهل `preferredSupervisorId`/`rankedSupervisorIds`) | `P0` (`AUD-RBAC-006`) |
| 26 | `PATCH /api/theses/:id/supervisor` | `server/routes/theses.routes.ts:134` | `requireRole(['coordinator','faculty'])` (L137) | `coordinator`, **`faculty`** | `MISSING_IN_CODE` — أي `faculty` يستطيع اعتماد/تغيير مشرف أي رسالة لأي طالب وتمرير `actorName`/`actorRole` مزوّرين من `body` (L146-147)! | `assignSupervisorInputSchema` (يسمح بـ `actorName`/`actorRole` من العميل!) | `P0` (`AUD-RBAC-007`) |
| 27 | `POST /api/theses/bulk-assign` | `server/routes/theses.routes.ts:156` | `requireRole(['coordinator'])` (L157) | `coordinator` | Coordinator scope | `bulkAssignSupervisorInputSchema` (يسمح بتزوير `actorName`/`actorRole` في L171-172) | `P2` (`AUD-RBAC-007`) |
| 28 | `PATCH /api/theses/:id/status` | `server/routes/theses.routes.ts:192` | `requireRole(['coordinator','faculty'])` (L193) | `coordinator`, **`faculty`** | `MISSING_IN_CODE` — أي `faculty` يستطيع إغلاق (`completed`) أو سحب (`withdrawn`) أي رسالة لا يشرف عليها! | `updateThesisStatusInputSchema` | `P0` (`AUD-RBAC-008`) |
| 29 | `POST /api/theses/:id/freeze` | `server/routes/theses.routes.ts:206` | `requireRole(['coordinator','faculty'])` (L207) | `coordinator`, **`faculty`** | `MISSING_IN_CODE` — أي `faculty` يستطيع تجميد/إلغاء تجميد أي رسالة لا يشرف عليها! | `toggleForm6FreezeInputSchema` (يقبل `actorName`/`actorRole` من `body`) | `P0` (`AUD-RBAC-008`) |
| 30 | `POST /api/theses/:id/form10` | `server/routes/theses.routes.ts:227` | `requireRole(['coordinator','faculty'])` (L228) | `coordinator`, **`faculty`** | `MISSING_IN_CODE` — أي `faculty` يستطيع تقييم أي رسالة لا يشرف عليها وتمرير `body.facultyId` لانتحال مشرف آخر (L238)! | `submitForm10InputSchema` | `P0` (`AUD-RBAC-009`) |
| 31 | `GET /api/theses/:id/versions` | `server/routes/theses.routes.ts:285` | `requireAuth` (L286) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: أي طالب يقرأ ملفات وروابط Drive لرسائل طلاب آخرين! | N/A | `P0` (`AUD-RBAC-010`) |
| 32 | `POST /api/theses/:id/versions` | `server/routes/theses.routes.ts:300` | `requireAuth` (L301) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: أي طالب يستطيع رفع ملفات داخل رسالة طالب آخر! | `createThesisVersionInputSchema` | `P0` (`AUD-RBAC-010`) |
| 33 | `GET /api/theses/:id/comments` | `server/routes/theses.routes.ts:353` | `requireAuth` (L354) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: أي طالب يقرأ ملاحظات مشرفي طلاب آخرين! | N/A | `P0` (`AUD-RBAC-010`) |
| 34 | `POST /api/theses/:id/comments` | `server/routes/theses.routes.ts:380` | `requireAuth` (L381) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: أي مستخدم يضيف تعليقاً على رسالة لا يملكها ولا يشرف عليها! | `createThesisCommentInputSchema` | `P0` (`AUD-RBAC-010`) |
| 35 | `PATCH /api/theses/:id/comments/:commentId` | `server/routes/theses.routes.ts:437` | `requireAuth` (L440) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: أي مستخدم يغلق/يفتح تعليقات رسالة لا تخصه! | None | `P0` (`AUD-RBAC-010`) |
| 36 | `PATCH /api/theses/:id/checklist/:itemId` | `server/routes/theses.routes.ts:477` | `requireAuth` (L480) | `coordinator, faculty, student` | `MISSING_IN_CODE` — IDOR: أي طالب يستطيع تغيير قائمة تعديلات الإجازة (نموذج 21/25) لرسالة طالب آخر أو حتى لرسالته دون اعتماد المشرف! | None | `P0` (`AUD-RBAC-010`) |
| 37 | `GET /api/blind-reviews` | `server/routes/external.routes.ts:25` | `requireAuth` (L26) | `coordinator, faculty, student` | `MISSING_IN_CODE` — **كارثة سرية!** الطالب والمشرف يستطيعان استدعاء `/api/blind-reviews` وقراءة `token` و`reviewerAlias` و`recommendation` للتحكيم السري نموذج 23! | N/A | `P0` (`AUD-RBAC-011`) |
| 38 | `GET /api/external/blind-review/:token` | `server/routes/external.routes.ts:31` | Zero-Login Token + 30d expiry `410` (L55) | `blind_reviewer` (Token) | By unique `token` | انظر فحص تعمية نموذج 23 أدناه | OK (مع ملاحظة `thesisCode`) |
| 39 | `POST /api/external/blind-review/:token` | `server/routes/external.routes.ts:73` | Zero-Login Token + 30d expiry `410` (L97) | `blind_reviewer` (Token) | By unique `token` (`MISSING_IN_CODE` لمنع إعادة الإرسال بعد `status === 'submitted'`) | `submitBlindReviewInputSchema` | `P1` (`AUD-SM-009`) |
| 40 | `GET /api/external/examiner/:token` | `server/routes/external.routes.ts:148` | Zero-Login Token (`MISSING_IN_CODE` لفحص `expiresAt`) | `external_examiner` (Token) | By unique `token` | N/A | `P1` (`AUD-SM-010`) |
| 41 | `POST /api/external/examiner/:token` | `server/routes/external.routes.ts:259` | Zero-Login Token (`MISSING_IN_CODE` لفحص `expiresAt` أو قفل التعديل بعد تثبيت الجلسة) | `external_examiner` (Token) | By unique `token` | `submitExaminerForm19InputSchema` | `P1` (`AUD-SM-010`) |
| 42 | `PUT /api/external/examiner/:token` | `server/routes/external.routes.ts:267` | Zero-Login Token (`MISSING_IN_CODE` لفحص `expiresAt` أو قفل التعديل بعد تثبيت الجلسة) | `external_examiner` (Token) | By unique `token` | `submitExaminerForm19InputSchema` | `P1` (`AUD-SM-010`) |
| 43 | `GET /api/committees` | `server/routes/scheduling.routes.ts:41` | `requireAuth` (L42) | `coordinator, faculty, student` | `MISSING_IN_CODE` — **تسريب خطير:** يُرجع `externalExaminerToken` السري لجميع اللجان حتى للطلبة، فيستطيع أي طالب الدخول لبوابة الممتحن الخارجي وتعديل رد الممتحن! | N/A | `P0` (`AUD-RBAC-011`) |
| 44 | `POST /api/committees` | `server/routes/scheduling.routes.ts:46` | `requireRole(['coordinator','faculty'])` (L47) | `coordinator`, **`faculty`** | `MISSING_IN_CODE` — أي `faculty` يستطيع تشكيل لجنة مناقشة معتمدة (نموذج 17) لأي رسالة وتجاوز دور المنسق! | `saveCommitteeForm17InputSchema` (لا يتحقق من `supervisorId === internalExaminerId` ولا `supervisorId === chairId`!) | `P0` (`AUD-RBAC-008`) + `P1` (`AUD-SM-007`) |
| 45 | `GET /api/form19` | `server/routes/scheduling.routes.ts:173` | `requireAuth` (L174) | `coordinator, faculty, student` | `MISSING_IN_CODE` — الطالب يقرأ جميع تفضيلات أعضاء التدريس | N/A | `P2` (`AUD-RBAC-012`) |
| 46 | `POST /api/form19` | `server/routes/scheduling.routes.ts:178` | `requireRole(['coordinator','faculty'])` (L179) | `coordinator, faculty` | `MISSING_IN_CODE` — العضو يستطيع تمرير `body.facultyId` لانتحال عضو آخر! | `submitForm19AvailabilityInputSchema` | `P1` (`AUD-RBAC-009`) |
| 47 | `GET /api/rooms` | `server/routes/scheduling.routes.ts:218` | `requireAuth` (L219) | `coordinator, faculty, student` | Reference data | N/A | OK |
| 48 | `GET /api/schedule-slots` | `server/routes/scheduling.routes.ts:223` | `requireAuth` (L224) | `coordinator, faculty, student` | Public defense schedule | N/A | OK |
| 49 | `POST /api/defense-sessions` | `server/routes/scheduling.routes.ts:228` | `requireRole(['coordinator'])` (L229) | `coordinator` | Coordinator only | `createDefenseSessionInputSchema` | OK (RBAC) |
| 50 | `POST /api/matching/run` | `server/routes/scheduling.routes.ts:246` | `requireRole(['coordinator'])` (L249) | `coordinator` | Coordinator only | No Zod on `{ thesisId? }` | OK (RBAC) |
| 51 | `POST /api/scheduling/run` | `server/routes/scheduling.routes.ts:265` | `requireRole(['coordinator'])` (L266) | `coordinator` | Coordinator only | None | OK (RBAC) |
| 52 | `GET /api/jobs/:id` | `server/routes/scheduling.routes.ts:275` | `requireAuth` (L276) | `coordinator, faculty, student` | `MISSING_IN_CODE` — الطالب يقرأ حالة مهام المنسق | N/A | `P3` (`AUD-RBAC-012`) |
| 53 | `GET /api/match-recommendations` | `server/routes/scheduling.routes.ts:284` | `requireAuth` (L287) | `coordinator, faculty, student` | `MISSING_IN_CODE` — الطالب والعضو يقرؤون توصيات المطابقة الداخلية لكل الرسائل | N/A | `P2` (`AUD-RBAC-012`) |
| 54 | `GET /api/settings` | `server/routes/admin.routes.ts:47` | `requireAuth` (L48) | `coordinator, faculty, student` | Read-only headers/cap | N/A | OK |
| 55 | `GET /api/admin/settings` | `server/routes/admin.routes.ts:53` | `requireRole(['coordinator'])` (L54) | `coordinator` | Coordinator only | N/A | OK |
| 56 | `PATCH /api/admin/settings` | `server/routes/admin.routes.ts:58` | `requireRole(['coordinator'])` (L59) | `coordinator` | Coordinator only | `updateSystemSettingsInputSchema` | OK |
| 57 | `POST /api/admin/import-csv` | `server/routes/admin.routes.ts:119` | `requireRole(['coordinator'])` (L120) | `coordinator` | Coordinator only | `importCsvRecordsInputSchema` | OK |
| 58 | `POST /api/admin/reset-demo` | `server/routes/admin.routes.ts:276` | `requireRole(['coordinator'])` (L277) | `coordinator` | Coordinator only | None | OK |
| 59 | `GET /api/audit-logs` | `server/routes/admin.routes.ts:282` | `requireAuth` (L283) | `coordinator, faculty, student` | `MISSING_IN_CODE` — **ثغرة خصوصية:** الطالب يقرأ كامل سجل التدقيق بما فيه تسجيلات دخول الآخرين وتقارير نموذج 23! | N/A | `P0` (`AUD-RBAC-012`) |
| 60 | `GET /api/notifications` | `server/routes/admin.routes.ts:287` | `requireAuth` (L288) | `coordinator, faculty, student` | `MISSING_IN_CODE` — الطالب يمرر `?role=coordinator` فيقرأ إشعارات المنسق! | None | `P1` (`AUD-RBAC-012`) |
| 61 | `PATCH /api/notifications/:id/read` | `server/routes/admin.routes.ts:292` | `requireAuth` (L293) | `coordinator, faculty, student` | `MISSING_IN_CODE` — أي مستخدم يعدل حالة قراءة إشعار عام/إشعار دور آخر (الإشعارات مشتركة غير مقيدة بـ `userId`) | None | `P2` (`AUD-RBAC-012`) |
| 62 | `POST /api/notifications/read-all` | `server/routes/admin.routes.ts:301` | `requireAuth` (L304) | `coordinator, faculty, student` | `MISSING_IN_CODE` — أي طالب يرسل `{ role: 'coordinator' }` فيُعلّم كل إشعارات المنسق كمقروءة! | None | `P1` (`AUD-RBAC-012`) |
| 63 | `GET /api/snapshot` | `server/routes/admin.routes.ts:317` | `requireAuth` (L318) | `coordinator, faculty, student` | `MISSING_IN_CODE` — **أخطر ثغرة تسريب في النظام (`P0`):** أي طالب مسجل يطلب `GET /api/snapshot` فيحصل على **كامل قاعدة البيانات**: كل الطلاب، كل الرسائل، كل المستندات الشخصية، كل `blindReviews` برموزها السرية، كل `committees` برموز الممتحنين الخارجيين، وكل `auditLogs`! | N/A | `P0` (`AUD-RBAC-013`) |

### فحص تعمية نموذج 23 (Blind Review PII Leak Audit)
- **الحقول المُرجعة حرفياً من `GET` و`POST /api/external/blind-review/:token` (`server/services/dto.service.ts:234-258`):**
  ```ts
  { reviewId, token, anonymousCode, reviewerAlias, thesisCode, title, abstract, keywords, assignedAt, dueAt, status, recommendation, comments, submittedAt }
  ```
- **نتيجة الفحص:**
  1. `GET/POST /api/external/blind-review/:token` **خالية تماماً** من `studentName`, `studentId`, `studentEmail`, `supervisorName`, `fileName` — ممتاز.
  2. **لكن يوجد تسريبان جانبيان خطيران:**
     - `AUD-RBAC-011`: المسار `GET /api/blind-reviews` (`server/routes/external.routes.ts:25-28`) والمسار `GET /api/snapshot` (`server/routes/admin.routes.ts:317-360`) متاحان بـ `requireAuth` فقط (بدون `requireRole(['coordinator'])`)، مما يكشف `token` التحكيم السري و`reviewerAlias` للطالب والمشرف!
     - `AUD-UI-002`: في `OfficialFormsCenterPage.tsx` (`src/components/masar/MasarOfficialFormSheet.tsx:114-142`) يتم إخفاء اسم الطالب والمشرف عند طباعة `form23`، لكن في بوابة المحكّم السري (`BlindReviewPortalPage.tsx:104`) يظهر `review.thesisCode` (مثل `MS-SE-2026-004`) مما قد يُستخدم كمُعرّف غير مباشر للربط إذا تسرّب الرمز، كما أن ملف الـ PDF المرفق من المحكّم (`BlindReviewPortalPage.tsx:39,132`) يُخزَّن في `useState` فقط ولا يُرسل للخادم إطلاقاً!

---

## القسم 3: مصفوفة صلاحيات الفرونت إند وفجوة التطابق (22 Pages + Sidebar + Action Buttons)

> **الاكتشاف الهيكلي الحرج (`AUD-RBAC-014` — `P0`):** في `src/router.tsx:294-317` لا يوجد **أي Route Guard حسب الدور** داخل `<AuthenticatedShellLayout />`! أي مستخدم مصادق (بما في ذلك `student` و`faculty`) يستطيع كتابة أي رابط إداري مباشرة في المتصفح (مثل `/admin/settings`، `/supervision/smart-matching`، `/admin/reports-audit`) فتُفتح الصفحة كاملة وتجلب البيانات من الباك إند (الذي يفتقر بدوره لحراسة الدور في معظم مسارات `GET`)!

### أ) جدول جميع الصفحات الـ 22 (23 مساراً)
| # | Page / Route | File:Line | Route / Render Guard | Visible in Sidebar To | Backend Parity | ID |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `LoginPage` (`/login`) | `src/router.tsx:290` | Public | Public | `MATCH` | — |
| 2 | `ResetPasswordPage` (`/reset-password`) | `src/router.tsx:291` | Public | Public | `MATCH` | — |
| 3 | `BlindReviewPortalPage` (`/external/blind-review/:token`) | `src/router.tsx:292` | Token-only | External | `MATCH` (ملف التقرير غير مُرسل للباك إند) | `AUD-FORM-009` |
| 4 | `ExternalExaminerPortalPage` (`/external/examiner/:token`) | `src/router.tsx:293` | Token-only | External | `MATCH` | — |
| 5 | `CoordinatorDashboardPage` (`/dashboard/coordinator`) | `src/router.tsx:297` | `AuthenticatedShellLayout` فقط (`MISSING_IN_CODE` لـ Role Guard) | `coordinator` | `UI_LEAK` + `API_LEAK` (الطالب يفتحه بالرابط المباشر ويرى الإحصائيات و`auditLogs`) | `AUD-RBAC-014` |
| 6 | `FacultyDashboardPage` (`/dashboard/faculty`) | `src/router.tsx:298` | `AuthenticatedShellLayout` فقط | `faculty` | `UI_LEAK` (يُفتح للطالب بالرابط ويعرض `facultyList[0]` عند عدم تطابق `activeFacultyId` في L39-42) | `AUD-RBAC-014` |
| 7 | `StudentDashboardPage` (`/dashboard/student`) | `src/router.tsx:299` | `AuthenticatedShellLayout` فقط | `student` | `UI_LEAK` | `AUD-RBAC-014` |
| 8 | `ThesesWorkbenchPage` (`/supervision/theses`) | `src/router.tsx:300` | `AuthenticatedShellLayout` فقط | `coordinator, faculty` | `UI_LEAK` + `API_LEAK` (يسمح للعضو بالوصول لزر «اعتماد المشرف» و«إسناد مشرف جماعي»! `ThesesWorkbenchPage.tsx:108,122`) | `AUD-RBAC-007` |
| 9 | `SmartMatchingLabPage` (`/supervision/smart-matching`) | `src/router.tsx:301` | `AuthenticatedShellLayout` فقط | `coordinator` | `UI_LEAK` (يُفتح للعضو/الطالب بالرابط ويعرض التوصيات عبر `GET /api/match-recommendations`) | `AUD-RBAC-014` |
| 10 | `ThesisWorkspacePage` (`/supervision/theses/:id`) | `src/router.tsx:302` | `AuthenticatedShellLayout` فقط | Linked from tables | `UI_LEAK` + `API_LEAK` (الطالب يرى زر «إيقاف قيد نموذج 6» و«التقييم الفصلي نموذج 10» في L106-111,128!) | `AUD-RBAC-014` |
| 11 | `StudentAdvisorExplorerPage` (`/supervision/student-advisors`) | `src/router.tsx:303` | `AuthenticatedShellLayout` فقط | `student` | `UI_LEAK` (يُفتح للمنسق/العضو ويُقدم مقترحاً باسم `students[0]`!) | `AUD-RBAC-006` |
| 12 | `FacultyDirectoryPage` (`/faculty/directory`) | `src/router.tsx:304` | `AuthenticatedShellLayout` فقط | `coordinator, faculty` | `MATCH` | — |
| 13 | `FacultyProfilePage` (`/faculty/:id`) | `src/router.tsx:307` | `AuthenticatedShellLayout` فقط | Linked from directory | `UI_LEAK` (فورم «إقرار الإشراف الخارجي» ظاهر للطالب ولأي أستاذ آخر في L108-115 رغم رفض الباك إند `403`!) | `AUD-RBAC-014` |
| 14 | `FacultySelfProfilePage` (`/profile` & `/faculty/profile`) | `src/router.tsx:305-306` | `AuthenticatedShellLayout` فقط | `coordinator, faculty, student` | `MATCH` (يربط `activeUserId`) | — |
| 15 | `SchedulingStudioPage` (`/scheduling/studio`) | `src/router.tsx:308` | `AuthenticatedShellLayout` فقط | `coordinator` | `UI_LEAK` (يُفتح للعضو/الطالب مع أزرار «حجز جلسة يدويًا» و«تشغيل تحسين OR-Tools» في L111-116!) | `AUD-RBAC-014` |
| 16 | `CommitteesForm17Page` (`/scheduling/committees`) | `src/router.tsx:309` | `AuthenticatedShellLayout` فقط | `coordinator, faculty` | `API_LEAK` (رابط بوابة الممتحن الخارجي وزر اعتماد اللجنة مفتوحان للعضو في L109,134-136!) | `AUD-RBAC-008` |
| 17 | `FacultyDatePickerForm19Page` (`/scheduling/availability`) | `src/router.tsx:310` | `AuthenticatedShellLayout` فقط | `coordinator, faculty` | `UI_LEAK` (يُفتح للطالب بالرابط ويعرض كل تفضيلات الأعضاء) | `AUD-RBAC-014` |
| 18 | `StudentDefensePage` (`/scheduling/student-defense`) | `src/router.tsx:311` | `AuthenticatedShellLayout` فقط | `student` | `UI_LEAK` (قائمة التعديلات 21/22/25 قابلة للتأشير من الطالب مباشرة!) | `AUD-RBAC-010` |
| 19 | `OfficialFormsCenterPage` (`/admin/forms-center`) | `src/router.tsx:312` | `AuthenticatedShellLayout` فقط | `coordinator, student` | `API_LEAK` (يعرض قائمة **كل الرسائل** في الكلية للطالب، فيستطيع طباعة نماذج طلاب آخرين!) | `AUD-RBAC-005` |
| 20 | `UsersRoomsImportPage` (`/admin/users-rooms`) | `src/router.tsx:313` | `AuthenticatedShellLayout` فقط | `coordinator` | `UI_LEAK` (يُفتح للعضو/الطالب بالرابط) | `AUD-RBAC-014` |
| 21 | `ReportsAuditLogPage` (`/admin/reports-audit`) | `src/router.tsx:314` | `AuthenticatedShellLayout` فقط | `coordinator` | `UI_LEAK` + `API_LEAK` (الطالب يقرأ كل `auditLogs` عبر `GET /api/audit-logs`!) | `AUD-RBAC-012` |
| 22 | `SystemSettingsPage` (`/admin/settings`) | `src/router.tsx:315` | `AuthenticatedShellLayout` فقط | `coordinator` | `UI_LEAK` (يُفتح بالرابط ويعرض الإعدادات عبر `/api/settings` مع زر الحفظ وإعادة ضبط الديمو) | `AUD-RBAC-014` |

### ب) جدول أزرار الإجراءات الحساسة + Command Palette (`Ctrl+K`)
| الزر / الإجراء الحساس | File:Line | Render Guard Condition | Visible To (Actual) | Backend Parity | ID |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **زر «اعتماد المشرف» (منضدة الرسائل)** | `src/pages/supervision/ThesesWorkbenchPage.tsx:122` | `MISSING_IN_CODE` | `coordinator, faculty` (وأي زائر للرابط) | `API_LEAK` (الباك إند يسمح لـ `faculty` أيضاً!) | `AUD-RBAC-007` |
| **زر «إسناد مشرف جماعي»** | `src/pages/supervision/ThesesWorkbenchPage.tsx:108` | `MISSING_IN_CODE` | `coordinator, faculty` | `UI_LEAK` (الباك إند `coordinator` فقط) | `AUD-RBAC-014` |
| **زر «تشغيل المطابقة الذكية»** | `src/pages/supervision/SmartMatchingLabPage.tsx:118` | `MISSING_IN_CODE` | أي زائر للرابط | `UI_LEAK` (الباك إند `coordinator` فقط) | `AUD-RBAC-014` |
| **زر «إيقاف قيد (نموذج 6)»** | `src/pages/supervision/ThesisWorkspacePage.tsx:106-111` | `MISSING_IN_CODE` | `coordinator, faculty, student`! | `UI_LEAK` للطالب / `API_LEAK` لعضو غير مشرف | `AUD-RBAC-008` |
| **أزرار «التقييم الفصلي (نموذج 10)»** | `src/pages/supervision/ThesisWorkspacePage.tsx:128` | `MISSING_IN_CODE` | `coordinator, faculty, student`! | `UI_LEAK` للطالب / `API_LEAK` لعضو غير مشرف + مرحلة 1 | `AUD-RBAC-009` |
| **زر «اعتماد وإرفاق النسخة الجديدة» + التعليقات** | `src/components/masar/MasarVersionsCommentsPanel.tsx:188,257` | `MISSING_IN_CODE` | الجميع (حتى لرسائل الآخرين!) | `API_LEAK` (الباك إند لا يتحقق من الملكية!) | `AUD-RBAC-010` |
| **زر «حجز جلسة يدويًا» + «تشغيل OR-Tools»** | `src/pages/scheduling/SchedulingStudioPage.tsx:111-116` | `MISSING_IN_CODE` | أي زائر للرابط | `UI_LEAK` (الباك إند `coordinator` فقط) | `AUD-RBAC-014` |
| **زر «اعتماد اللجنة وتوليد رابط الممتحن»** | `src/pages/scheduling/CommitteesForm17Page.tsx:109` | `MISSING_IN_CODE` | `coordinator, faculty` (وأي زائر) | `API_LEAK` (الباك إند يسمح لـ `faculty`!) | `AUD-RBAC-008` |
| **زر «تنفيذ الاستيراد CSV»** | `src/pages/admin/UsersRoomsImportPage.tsx:110` | `MISSING_IN_CODE` | أي زائر للرابط | `UI_LEAK` (الباك إند `coordinator` فقط) | `AUD-RBAC-014` |
| **زر «اعتماد وحفظ الإعدادات» + «إعادة ضبط البيانات»** | `src/pages/admin/SystemSettingsPage.tsx:124,135` | `MISSING_IN_CODE` | أي زائر للرابط | `UI_LEAK` (الباك إند `coordinator` فقط) | `AUD-RBAC-014` |
| **بحث `Ctrl+K` (`MasarCommandPalette`)** | `src/router.tsx:213-215,244-252` | `MISSING_IN_CODE` | `student` يبحث في **كل رسائل الكلية** وينتقل إلى `/supervision/theses/:id` لرسائل طلاب آخرين! | `API_LEAK` | `AUD-RBAC-005` |

---

## القسم 4: جرد النماذج والحقول وسلوك `Enter` (Forms & Field-Level Contract Matrix)

### أ) جرد جميع النماذج (`11 <form>` + `4` مناطق رفع مستقلة)
| # | اسم الفورم / Modal | File:Line | منع `Enter` العرضي؟ | `<button>` داخل `<form>` بدون `type="button"`؟ | يستخدم `zodResolver`؟ | تعطيل الزر أثناء الإرسال؟ | منع التكرار في الباك إند؟ | ID |
| :-: | :--- | :--- | :-: | :--- | :-: | :-: | :-: | :--- |
| 1 | تسجيل الدخول | `src/pages/auth/LoginPage.tsx:98` | لا (مطلوب في تسجيل الدخول) | لا (`MasarButton` افتراضه `type="button"` في `MasarPrimitives.tsx:81`) | نعم (L47) | نعم (`isSubmitting`, L106) | N/A | OK |
| 2 | استعادة كلمة المرور | `src/pages/auth/ResetPasswordPage.tsx:81` | لا | لا | نعم (L22) | نعم (`isSubmitting`, L96) | لا (لا يوجد Rate Limit) | `P3` (`AUD-UI-001`) |
| 3 | خطة البحث (نموذج 13) | `src/pages/supervision/StudentAdvisorExplorerPage.tsx:120` | **`MISSING_IN_CODE`** (يتسبب بـ `AUD-INC-002`!) | لا (`MasarButton` و`MasarSelect` و`MasarDropzone` بها `type="button"`) | لا (يستخدم `safeParse` يدوي L73) | نعم (L139) | **`MISSING_IN_CODE`** (يسمح بعدة خطط نشطة!) | `P0` (`AUD-INC-002`) |
| 4 | إقرار الإشراف الخارجي | `src/pages/faculty/FacultyProfilePage.tsx:108` | `MISSING_IN_CODE` (`Enter` بحقل الجامعات يرسل الفورم) | لا | نعم (L31) | نعم (L114) | N/A (تحديث) | `P2` (`AUD-FORM-003`) |
| 5 | تشكيل لجنة (نموذج 17) | `src/pages/scheduling/CommitteesForm17Page.tsx:87` | `MISSING_IN_CODE` | لا | نعم (L51) | نعم (L109) | **`MISSING_IN_CODE`** (يمكن إنشاء عدة لجان لنفس الرسالة!) | `P1` (`AUD-FORM-004`) |
| 6 | تفضيلات المواعيد (نموذج 19 داخلي) | `src/pages/scheduling/FacultyDatePickerForm19Page.tsx:70` | `MISSING_IN_CODE` | لا | نعم (L44) | نعم (L96) | **`MISSING_IN_CODE`** (يمكن تكرار صفوف `form19_availability` لنفس العضو والرسالة!) | `P2` (`AUD-FORM-005`) |
| 7 | تفضيلات الممتحن الخارجي (نموذج 19) | `src/components/masar/MasarExaminerForm19Card.tsx:158` | `MISSING_IN_CODE` | لا | نعم (L58) | نعم (L226) | نعم (يحدّث اللجنة والـ token) | `P2` (`AUD-FORM-006`) |
| 8 | التحكيم السري (نموذج 23) | `src/pages/external/BlindReviewPortalPage.tsx:122` | `MISSING_IN_CODE` | لا | نعم (L50) | نعم (L135) | **`MISSING_IN_CODE`** في الباك إند (الواجهة تخفي الفورم، لكن `POST` المباشر يعيد الكتابة فوق التقرير!) | `P1` (`AUD-FORM-009`) |
| 9 | إعدادات النظام | `src/pages/admin/SystemSettingsPage.tsx:84` | `MISSING_IN_CODE` | لا | نعم (L38) | نعم (L124) | نعم (Singleton `onConflictDoUpdate`) | `P2` (`AUD-FORM-007`) |
| 10 | البيانات الشخصية (`/profile`) | `src/components/masar/MasarProfileWidgets.tsx:231` | `MISSING_IN_CODE` (**خطير:** `Enter` داخل حقل «أضف وسماً تخصصياً» في L288 يرسل كامل الفورم بدلاً من إضافة الوسم!) | لا | لا (`safeParse` يدوي L192) | نعم (L332) | N/A (تحديث) | `P2` (`AUD-FORM-008`) |
| 11 | تغيير كلمة المرور (`/profile`) | `src/components/masar/MasarProfileWidgets.tsx:391` | `MISSING_IN_CODE` | لا | لا (`safeParse` يدوي L364) | نعم (L457) | N/A | OK |
| 12 | إضافة ملاحظة علمية | `src/components/masar/MasarVersionsCommentsPanel.tsx:236` | `MISSING_IN_CODE` (`Enter` بحقل رقم الصفحة يرسل الفورم) | لا | لا (`safeParse` يدوي L99) | نعم (L261) | لا | `P2` (`AUD-FORM-010`) |
| 13 | حجز جلسة مناقشة يدويًا (Modal) | `src/components/masar/MasarManualSessionModal.tsx:128` | `MISSING_IN_CODE` | لا | لا (`safeParse` يدوي L83) | نعم (L180) | نعم (فحص تعارض `409` في `scheduling.service.ts:88-120`) | `P2` (`AUD-FORM-012`) |
| 14 | رفع نسخة PDF (`MasarVersionsCommentsPanel` + `StudentDefensePage`) | `MasarVersionsCommentsPanel.tsx:163`, `StudentDefensePage.tsx:124` | N/A (خارج `<form>`) | N/A | نعم يدوي / لا في `StudentDefensePage` | **لا** في `MasarVersionsCommentsPanel.tsx:188` (نشط بلا ملف!) | N/A | `P1` (`AUD-INC-004`) |
| 15 | استيراد CSV (`UsersRoomsImportPage`) + مستندات شخصية (`MasarProfileWidgets`) | `UsersRoomsImportPage.tsx:108`, `MasarProfileWidgets.tsx:535` | N/A (خارج `<form>`) | N/A | لا (يتحقق الباك إند فقط) | نعم في CSV (`!selectedFile`) | نعم لـ email (`existing` check) | `P2` (`AUD-FORM-011`) |

### ب) جدول عقود الحقول (Field-Level Contract Matrix)
> **اكتشاف عام (`AUD-FORM-001` — `P2`):** مكوّنات `MasarInput` (`MasarInputs.tsx:46-53`) و`MasarTextarea` (`MasarInputs.tsx:123-130`) و`MasarSelect` (`MasarInputs.tsx:331-338`) و`MasarNumericInput` (`MasarInputs.tsx:223-230`) و`MasarDropzone` (`MasarInputs.tsx:502-506`) و`MasarSupervisorCombobox` (`MasarPickers.tsx:54-60`) **لا تدعم خاصية `required` ولا تعرض نجمة حمراء `*` إطلاقاً (`MISSING_IN_CODE`)** في أي حقل بجميع النماذج!

| الفورم / الحقل | إجباري Frontend Zod؟ | إجباري Backend Zod/Drizzle؟ | نجمة `*`؟ | نوع الإدخال (وهل يحتاج `ChamferedTagInput`؟) | قيود الملفات (`accept`/size) | الثغرة |
| :--- | :-: | :-: | :-: | :--- | :--- | :--- |
| **نموذج 13:** عنوان خطة البحث (`StudentAdvisorExplorerPage.tsx:125`) | نعم (`min 8`) | نعم (`min 8`, `NOT NULL`) | لا | `MasarInput` | N/A | `AUD-FORM-001` |
| **نموذج 13:** الملخص البحثي (`StudentAdvisorExplorerPage.tsx:126`) | نعم (`min 20`) | نعم (`min 20`, `NOT NULL`) | لا | `MasarTextarea` | N/A | `AUD-FORM-001` |
| **نموذج 13:** الكلمات المفتاحية (`StudentAdvisorExplorerPage.tsx:127`) | **مُتحايل عليه!** (حقن صامت في L70) | نعم (`min 1`, `NOT NULL`) | لا | `MasarInput` نصي بفاصلة — **يحتاج `ChamferedTagInput`** | N/A | `AUD-INC-002` + `AUD-FORM-002` |
| **نموذج 13:** الرغبات الثلاث (`pref1, pref2, pref3` L128-130) | **لا** (`.optional()`) | **لا** (ولا تُخزَّن في DB أصلاً!) | لا | `MasarSupervisorCombobox` | N/A | `AUD-INC-002` + `AUD-FORM-002` |
| **نموذج 13:** ملف خطة البحث PDF (`StudentAdvisorExplorerPage.tsx:131`) | **لا** | **لا** | لا | `MasarDropzone` | `accept=".pdf"` فقط — `MISSING_IN_CODE` لفحص الامتداد/20MB في الواجهة قبل الإرسال + `helperText` افتراضي `(PDF / CSV)`! | `AUD-INC-002` + `AUD-FORM-002` |
| **نموذج 17:** الرسالة/رئيس اللجنة/الممتحن الداخلي/اسم وجامعة الخارجي (`CommitteesForm17Page.tsx:92-102`) | نعم | نعم | لا | `MasarSelect` / `Combobox` / `MasarInput` | N/A | `AUD-FORM-001` + **غياب حقل الرقم الوطني الليبي** (`externalExaminerNationalId`) من الفورم رغم وجوده في `validation.ts:378`! (`AUD-FORM-004`) |
| **نموذج 19 (داخلي):** `thesisId` + 3 مواعيد (`FacultyDatePickerForm19Page.tsx:75-92`) | نعم (`min 1, max 3`) | نعم (`min 1, max 3`) | لا | `MasarSelect` + `DatePicker` + `TimeRange` | N/A | `AUD-FORM-001` (الواجهة تكتب «3 مواعيد مطلوبة» لكن Zod يقبل موعداً واحداً `min(1)`!) |
| **نموذج 19 (خارجي):** 3 مواعيد + ملاحظات (`MasarExaminerForm19Card.tsx:171-218`) | نعم (`notes min 5`) | نعم (`preferredDates` optional!) | لا | `DatePicker` + `TimeRange` + `Textarea` | N/A | `AUD-FORM-006` |
| **نموذج 23 (محكم سري):** التوصية + الملاحظات (`BlindReviewPortalPage.tsx:124-131`) | نعم (`comments min 10`) | نعم (`comments min 10`) | لا | `MasarSelect` + `Textarea` | N/A | `AUD-FORM-001` |
| **نموذج 23 (محكم سري):** ملف التقرير PDF (`BlindReviewPortalPage.tsx:132`) | لا | **غير موجود بالباك إند!** | لا | `MasarDropzone` | `accept=".pdf"` — يُخزَّن في `reportFile` state فقط ولا يُرسل مع `submitMutation`! | `AUD-FORM-009` |
| **الملف الشخصي:** وسوم التخصص (`MasarProfileWidgets.tsx:283-303`) | نعم (3–5 للأكاديميين) | نعم (3–5 للأكاديميين) | لا | `MasarInput` + زر «إضافة» — **يحتاج `ChamferedTagInput` ومنع `Enter`** | N/A | `AUD-FORM-008` |
| **الملف الشخصي:** الجامعات الخارجية (`MasarProfileWidgets.tsx:306` + `FacultyProfilePage.tsx:111`) | لا | لا (`default([])`) | لا | `MasarInput` نصي بفاصلة — **يحتاج `ChamferedTagInput`** | N/A | `AUD-FORM-003` |
| **رفع نسخ الرسالة:** PDF / Drive (`MasarVersionsCommentsPanel.tsx:163-184`) | نعم عند الضغط | نعم (`MAX_UPLOAD_BYTES = 20MB`) | لا | `MasarDropzone` / `MasarInput` | `accept=".pdf"`؛ لا يوجد تحقق حجم 20MB في `MasarDropzone` نفسه (يفشل فقط عند الضغط عبر Zod) و`helperText` يعرض `(PDF / CSV)` | `AUD-INC-004` |
| **المستندات الشخصية:** (`MasarProfileWidgets.tsx:535`) | لا | نعم (`addUserDocumentInputSchema`) | لا | `MasarDropzone compact` | `accept=".pdf,.docx,.doc,.png,.jpg"` لكن زر الرفع بالوضع `compact` مكتوب فيه حرفياً **`اختيار ملف CSV`** (`MasarInputs.tsx:585`)! | `AUD-UI-003` |
| **الحجز اليدوي:** اللجنة/القاعة/التاريخ/الوقت (`MasarManualSessionModal.tsx:129-170`) | نعم | نعم (`endTime > startTime`) | لا | `MasarSelect` + `DatePicker` + `TimeRange` | N/A | `AUD-FORM-001` + `AUD-FORM-012` |

---

## القسم 5: مصفوفة آلة الحالات والشروط المسبقة (4-Stage State Machine & Invariants)

| # | الإجراء / النموذج | المراحل والشروط المفترضة نظاماً | حراسة الواجهة (`File:Line`) | حراسة الباك إند (`File:Line`) | الثغرة (`AUD-SM-XXX`) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | **إنشاء خطة بحث جديدة (`POST /api/theses`)** | طالب لا يملك رسالة نشطة/مجمدة + 3 رغبات + PDF | `MISSING_IN_CODE` (`StudentAdvisorExplorerPage.tsx:62-84`) | `MISSING_IN_CODE` (`server/routes/theses.routes.ts:74-132` + `server/db/index.ts:104-128`) | **`P0` `AUD-SM-001`** (لا يوجد Partial Unique Index ولا فحص منع تعدد الرسائل النشطة للطالب) |
| 2 | **تشغيل المطابقة الذكية (`POST /api/matching/run`)** | رسالة بالمرحلة 1 غير مسندة + لها PDF `v1` + رغبات نموذج 13 | `MISSING_IN_CODE` (`SmartMatchingLabPage.tsx:118`) | `MISSING_IN_CODE` (`server/services/matching.service.ts:42-63`) | **`P1` `AUD-SM-002`** (يعمل على رسائل مسندة أو بلا PDF أو بلا رغبات؛ ويستخدم `pref` وهمي L89) |
| 3 | **إسناد المشرف + السقف الوطني `7/7` (`PATCH /api/theses/:id/supervisor`)** | منسق فقط + فحص `zawia + external < 7` داخل `db.transaction` + تحرير المقعد عند الإغلاق | `MasarSupervisorCombobox` يقفل `7/7` (`MasarPickers.tsx`) | **ذرّي سليم داخل `db.transaction`** (`supervision.service.ts:51-174`) وتحرير المقعد عند `completed`/`withdrawn` (`supervision.service.ts:300-321`)؛ **لكن لا يتحقق أن الرسالة غير مجمدة/غير مكتملة** ولا يحدّث `stage` إلى `2`! | **`P1` `AUD-SM-003`** (تعيين المشرف يضع `stageKey = 'supervisor_assignment_form13'` ويبقي `stage = 1`؛ لا يوجد انتقال تلقائي إلى `progress_form10`!) |
| 4 | **تحديث النصاب الخارجي (`PATCH /api/faculty/:id/external-quota`)** | `zawia + external <= nationalCap` داخل `db.transaction` | `max={maxExternalAllowed}` (`FacultyProfilePage.tsx:110`) | **ذرّي سليم** (`supervision.service.ts:186-269`) | OK |
| 5 | **تقديم التقييم الفصلي — نموذج 10 (`POST /api/theses/:id/form10`)** | المشرف المعيّن فقط + المرحلة 2+ (`primarySupervisorId !== null`) + غير مجمدة (نموذج 6) + عدم تكرار التقييم لنفس الفصل | `MISSING_IN_CODE` (`ThesisWorkspacePage.tsx:128`, `FacultyDashboardPage.tsx:138`) | `MISSING_IN_CODE` (`server/routes/theses.routes.ts:227-260` + `server/db/index.ts:163-172` بلا `UNIQUE(thesis_id, semester)`) | **`P1` `AUD-SM-004`** (يسمح بالتقييم بالمرحلة 1، وبلا مشرف، وأثناء التجميد نموذج 6، ويكرر التقييم لنفس الفصل بلا قيد!) |
| 6 | **رفع نسخ الرسالة (`POST /api/theses/:id/versions`)** | مالك الرسالة أو المشرف + غير مغلقة (`status !== 'completed'`) | `MISSING_IN_CODE` (`MasarVersionsCommentsPanel.tsx:188`) | `MISSING_IN_CODE` (`server/routes/theses.routes.ts:300-351`) | **`P1` `AUD-SM-005`** (يسمح برفع نسخ لرسالة مغلقة أو مسحوبة أو مجمدة) |
| 7 | **تجميد / استئناف القيد — نموذج 6 (`POST /api/theses/:id/freeze`)** | منسق فقط + حد أقصى فصلين (`frozenSemesters < 2`) + رسالة غير مكتملة/مسحوبة | `MISSING_IN_CODE` (`ThesisWorkspacePage.tsx:106-111` لا يتحقق من `status === 'completed'`) | **فحص حد الفصلين سليم** (`supervision.service.ts:384-390` -> `409 FREEZE_LIMIT_REACHED`)، **لكن `MISSING_IN_CODE` لمنع تجميد رسالة مكتملة أو مسحوبة** | **`P1` `AUD-SM-006`** |
| 8 | **تشكيل لجنة المناقشة — نموذج 17 (`POST /api/committees`)** | منسق فقط + اكتمال التحكيم السري نموذج 23 + عدم تضارب المصالح (المشرف ≠ الممتحن الداخلي ≠ رئيس اللجنة) + عدم تكرار اللجنة لنفس الرسالة | `MISSING_IN_CODE` (`CommitteesForm17Page.tsx:41` يعرض كل الرسائل حتى بالمرحلة 1 وبلا مشرف!) | `server/routes/scheduling.routes.ts:46-171` + `validation.ts:382`: يتحقق **فقط** من `chairId === internalExaminerId`! **`MISSING_IN_CODE`** لـ `supervisorId === internalExaminerId` و`supervisorId === chairId` وشرط اجتياز نموذج 23 وشرط وجود مشرف (`CommitteesForm17Page.tsx:64` يسقط إلى `vals.chairId` إذا لم يكن للرسالة مشرف!) | **`P1` `AUD-SM-007`** (تضارب مصالح صريح + إمكانية تشكيل لجنة لرسالة بالمرحلة 1 بلا مشرف ولا تحكيم سري!) |
| 9 | **إصدار / التحقق من التحكيم السري — نموذج 23** | مرحلة 2 مكتملة -> إصدار رابط 30 يوماً -> إيداع لمرة واحدة فقط | `BlindReviewPortalPage.tsx:91,113` يخفي الفورم بعد الإيداع | `server/routes/external.routes.ts:73-145`: يتحقق من انتهاء الـ 30 يوماً (`410`)، **لكن `MISSING_IN_CODE`** لمنع الكتابة فوق التقرير إذا كان `tokenRow.status === 'submitted'`، **ولا يوجد Endpoint أصلاً لإنشاء رابط نموذج 23 لرسالة جديدة!** | **`P1` `AUD-SM-009`** |
| 10 | **رد الممتحن الخارجي — نموذج 19 (`POST/PUT /api/external/examiner/:token`)** | رابط غير منتهٍ + قبل تثبيت جلسة المناقشة النهائية | `MasarExaminerForm19Card.tsx:100-154` يسمح بالتعديل دائماً | `server/routes/external.routes.ts:148-273`: `MISSING_IN_CODE` لفحص انتهاء الصلاحية `expiresAt` أو قفل التعديل بعد تثبيت `defenseSessions.status === 'confirmed'` | **`P1` `AUD-SM-010`** |
| 11 | **جدولة جلسة المناقشة (`POST /api/defense-sessions` و`POST /api/scheduling/run`)** | لجنة نموذج 17 معتمدة (`form17Status === 'approved'`) + اكتمال التحكيم السري نموذج 23 + عدم وجود جلسة مؤكدة مسبقة لنفس الرسالة + عدم تعارض القاعة/الأعضاء | `MasarManualSessionModal.tsx:35-44` يعرض كل اللجان بما فيها `draft` | `server/services/scheduling.service.ts:46-163`: **فحص تعارض القاعة والأعضاء ذرّي وسليم (`409 SCHEDULE_CONFLICT`)**؛ لكن **`MISSING_IN_CODE`** لفحص `committee.form17Status === 'approved'`، و`committee.thesisId === params.thesisId`، وشرط اجتياز نموذج 23، ومنع جدولة أكثر من جلسة مؤكدة لنفس الرسالة! | **`P1` `AUD-SM-011`** |
| 12 | **تغيير حالة الرسالة وإغلاقها — نموذج 25 (`PATCH /api/theses/:id/status`)** | منع الانتقال إلى `completed` قبل استيفاء `revisionChecklist` بالكامل + رفع النسخة النهائية + وجود جلسة مناقشة | `MISSING_IN_CODE` (لا يوجد زر إغلاق مرتبط بـ `/status` في الواجهة) | `server/services/supervision.service.ts:272-335`: **`MISSING_IN_CODE`** لأي شرط مسبق قبل `status === 'completed'` (يسمح بإغلاق رسالة بالمرحلة 1 بلا مشرف ولا مناقشة ولا تعديلات!) | **`P1` `AUD-SM-012`** |
| 13 | **تأشير قائمة التعديلات النهائية (النماذج 21/22/25) (`PATCH /api/theses/:id/checklist/:itemId`)** | المشرف أو المنسق فقط + في مرحلة ما بعد المناقشة (أو حسب نوع البند) | `StudentDefensePage.tsx:117-122` يسمح للطالب نفسه بالتأشير على بنود الاعتماد! | `server/routes/theses.routes.ts:477-503`: `MISSING_IN_CODE` لحراسة الدور وحراسة المرحلة | **`P1` `AUD-SM-013`** |

---

## القسم 6: جرد الترتيب الحتمي (`ORDER BY` & Sorting Audit)

> من أصل **15 استعلام قائمة** في الخادم، **4 فقط** تحتوي على `.orderBy(...)` (`notifications`, `auditLogs`, `thesisVersions`, `thesisComments`) و**1** يرتب في الذاكرة (`matchRecommendations`)، بينما **10 استعلامات قوائم وجداول تفتقر كلياً لـ `.orderBy()` (`MISSING_IN_CODE`)**!

| # | الشاشة / الجدول / القائمة | استعلام Drizzle (`File:Line`) | جملة `orderBy` الحالية | ترتيب الفرونت إند | الترتيب المنطقي المطلوب | ID |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | منضدة الرسائل (`ThesesWorkbenchPage`) + `Select` الرسائل في `SmartMatchingLab`, `Committees`, `Form19`, `FormsCenter` | `server/services/dto.service.ts:139` (`listThesisDTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (`ThesesWorkbenchPage.tsx:41`) | `desc(theses.createdAt)` (الأحدث أولاً) | `P2` (`AUD-INC-005` / `AUD-ORD-001`) |
| 2 | سجل تقييمات نموذج 10 داخل الرسالة | `server/services/dto.service.ts:140` (`form10Reports`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (يأخذ آخر عنصر بالـ array في `ThesisWorkspacePage.tsx:71`) | `asc(form10Reports.createdAt)` أو `desc` حتمي مع اتساق الواجهة | `P2` (`AUD-ORD-002`) |
| 3 | دليل أعضاء هيئة التدريس (`FacultyDirectoryPage`) + `MasarSupervisorCombobox` | `server/services/dto.service.ts:85-86` (`listFacultyDTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (`FacultyDirectoryPage.tsx:67-80`) | المتاحون أولاً (`totalLoad ASC`) ثم أبجدياً (`fullName ASC`) | `P2` (`AUD-ORD-003`) |
| 4 | قائمة الطلاب (`GET /api/students`) | `server/services/dto.service.ts:123` (`listStudentDTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` | `desc(users.createdAt)` أو أبجدياً (`fullName ASC`) | `P2` (`AUD-ORD-004`) |
| 5 | قائمة لجان المناقشة (`CommitteesForm17Page`) + `MasarManualSessionModal` | `server/services/dto.service.ts:261` (`listCommitteeDTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (`CommitteesForm17Page.tsx:116`) | `desc(committees.createdAt)` (الأحدث أولاً) | `P2` (`AUD-ORD-005`) |
| 6 | جدول مواعيد المناقشة (`SchedulingStudioPage`) | `server/services/dto.service.ts:382` (`listScheduleSlotDTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (`SchedulingStudioPage.tsx:41-53`) | `asc(defenseSessions.date), asc(defenseSessions.startTime)` (الأقرب زمنياً أولاً) | `P2` (`AUD-ORD-006`) |
| 7 | قائمة تفضيلات نموذج 19 (`FacultyDatePickerForm19Page`) | `server/services/dto.service.ts:401` (`listForm19DTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (`FacultyDatePickerForm19Page.tsx:107`) | `desc(form19Availability.submittedAt)` (الأحدث أولاً) | `P2` (`AUD-ORD-007`) |
| 8 | جدول القاعات (`UsersRoomsImportPage`) + `Select` القاعات | `server/services/dto.service.ts:377` (`listRoomDTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (`UsersRoomsImportPage.tsx:122`) | المتاحة أولاً ثم `asc(rooms.code)` | `P2` (`AUD-ORD-008`) |
| 9 | قائمة التحكيم السري (`GET /api/blind-reviews`) | `server/services/dto.service.ts:202` (`listBlindReviewDTOs`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` | `asc(externalTokens.expiresAt)` (الأقرب لانتهاء مهلة 30 يوماً أولاً) | `P2` (`AUD-ORD-009`) |
| 10 | جدول المستندات الشخصية (`/profile?tab=documents`) | `server/services/dto.service.ts:532` (`listUserDocumentsDTO`) | **`MISSING_IN_CODE`** | `MISSING_IN_CODE` (`MasarProfileWidgets.tsx:478`) | `desc(userDocuments.uploadedAt)` (الأحدث رفعاً أولاً) | `P2` (`AUD-ORD-010`) |
| 11 | توصيات المطابقة الذكية (`SmartMatchingLabPage`) | `server/services/dto.service.ts:421-425` | `MISSING_IN_CODE` في SQL، لكن مرتب بالذاكرة `.sort((a,b) => a.algorithmRank - b.algorithmRank)` (L441) | `.sort((a,b) => a.assignmentRank - b.assignmentRank)` (`SmartMatchingLabPage.tsx:71`) | `asc(matchRecommendations.algorithmRank)` في SQL أيضاً | OK (محمي في الذاكرة) |
| 12 | الإشعارات (`MasarNotificationsPopover`) | `server/services/dto.service.ts:549` | `.orderBy(desc(notifications.createdAt))` | يحافظ على الترتيب | الأحدث أولاً (مطابق) | OK |
| 13 | سجل التدقيق (`ReportsAuditLogPage`) | `server/services/dto.service.ts:569` | `.orderBy(desc(auditLogs.createdAt))` | يحافظ على الترتيب | الأحدث أولاً (مطابق) | OK |
| 14 | سجل نسخ الرسالة (`MasarVersionsCommentsPanel`) | `server/routes/theses.routes.ts:295` | `.orderBy(asc(thesisVersions.versionNumber))` | يحافظ على الترتيب | `v1..vN` تصاعدي (أو الأحدث أولاً في العرض) | OK |
| 15 | الملاحظات العلمية (`MasarVersionsCommentsPanel`) | `server/routes/theses.routes.ts:363` | `.orderBy(desc(thesisComments.createdAt))` | يحافظ على الترتيب | الأحدث أولاً (مطابق) | OK |

---

## القسم 7: فهرس التسليم لموجات الإصلاح الجراحي (Fix Waves Handoff Index)

| الموجة | الأولوية | المعرّفات المشمولة | الملفات المستهدفة للإصلاح لاحقاً |
| :--- | :---: | :--- | :--- |
| **Wave 1: إغلاق الثغرات الأمنية (`P0`) وحوادث RBAC/IDOR + عطل المطابقة** | **`P0`** | `AUD-INC-001`, `AUD-INC-003`, `AUD-RBAC-001`..`AUD-RBAC-014` | `server/auth.ts`, `server/routes/theses.routes.ts`, `server/routes/profile.routes.ts`, `server/routes/faculty.routes.ts`, `server/routes/external.routes.ts`, `server/routes/scheduling.routes.ts`, `server/routes/admin.routes.ts`, `src/router.tsx`, `src/hooks/queries/queryKeys.ts`, `src/hooks/queries/useMasarQueries.ts`, `src/pages/supervision/ThesesWorkbenchPage.tsx`, `src/pages/supervision/ThesisWorkspacePage.tsx`, `src/pages/faculty/FacultyProfilePage.tsx`, `src/pages/admin/OfficialFormsCenterPage.tsx`, `src/stores/useUiStore.ts` |
| **Wave 2: آلة الحالات والشروط المسبقة (`P1`)** | **`P1`** | `AUD-INC-004`, `AUD-SM-001`..`AUD-SM-013` | `server/db/schema.ts`, `server/db/index.ts`, `server/services/supervision.service.ts`, `server/services/matching.service.ts`, `server/services/scheduling.service.ts`, `server/routes/theses.routes.ts`, `server/routes/scheduling.routes.ts`, `server/routes/external.routes.ts`, `src/pages/supervision/ThesisWorkspacePage.tsx`, `src/pages/supervision/SmartMatchingLabPage.tsx`, `src/pages/scheduling/CommitteesForm17Page.tsx`, `src/pages/scheduling/StudentDefensePage.tsx`, `src/components/masar/MasarVersionsCommentsPanel.tsx`, `src/components/masar/MasarManualSessionModal.tsx` |
| **Wave 3: النماذج + `ChamferedTagInput` + منع `Enter` + النجوم `*` + `ORDER BY` (`P2`)** | **`P2`** | `AUD-INC-002`, `AUD-INC-005`, `AUD-FORM-001`..`AUD-FORM-012`, `AUD-ORD-001`..`AUD-ORD-010` | `src/domain/validation.ts`, `src/components/masar/MasarInputs.tsx`, `src/components/masar/MasarPickers.tsx`, `src/components/masar/MasarProfileWidgets.tsx`, `src/components/masar/MasarExaminerForm19Card.tsx`, `src/pages/supervision/StudentAdvisorExplorerPage.tsx`, `src/pages/faculty/FacultyProfilePage.tsx`, `src/pages/scheduling/CommitteesForm17Page.tsx`, `src/pages/scheduling/FacultyDatePickerForm19Page.tsx`, `src/pages/external/BlindReviewPortalPage.tsx`, `server/services/dto.service.ts` |
| **Wave 4: التناسق البصري والترويسة وملصقات الواجهة (`P3`)** | **`P3`** | `AUD-UI-001`..`AUD-UI-006` (قصّ الترويسة مع `sticky top-0`, نص `(PDF / CSV)` وزر `اختيار ملف CSV` في `MasarDropzone compact`, أيقونة `⇕` في `MasarShell`, إرسال ملف تقرير نموذج 23) | `src/components/masar/MasarShell.tsx`, `src/components/masar/MasarPrimitives.tsx`, `src/components/masar/MasarInputs.tsx`, `src/components/masar/MasarVersionsCommentsPanel.tsx`, `src/styles/globals.css` |
