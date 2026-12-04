# منصة مسار (MASAR) — جامعة الزاوية
**Smart Postgraduate Thesis Management Platform**
جامعة الزاوية — كلية تقنية المعلومات — قسم هندسة البرمجيات

## Quick Start (npm or Bun)
```bash
npm install && npm run dev
# Or with Bun:
bun install && bun run dev
```

## Run Deep Offline Static Audit
```bash
node scripts/verify-masar.mjs
```

## 22 Live Routes & 5-Role Demo Switcher
Use the sidebar Role Switcher (or `/login`) to explore all 22 routes:
- **منسق القسم (`coordinator`)** → `/dashboard/coordinator`, `/supervision/*`, `/faculty/*`, `/scheduling/*`, `/admin/forms-center`, `/admin/users-rooms`, `/admin/reports-audit`, `/admin/settings`
- **عضو هيئة تدريس (`faculty`)** → `/dashboard/faculty`, `/faculty/profile`, `/scheduling/availability`, `/supervision/theses`
- **طالب دراسات عليا (`student`)** → `/dashboard/student` (4-stage lifecycle), `/supervision/student-advisors` (Form 13 ranked 1-2-3 proposal + auto-saved draft), `/scheduling/student-defense`
- **بوابة المقيم السري (`blind_reviewer`)** → `/external/blind-review/blind-tok-2026-01` (Zero-Login `PublicPortalLayout`)
- **بوابة الممتحن الخارجي (`external_examiner`)** → `/external/examiner/exam-tok-2026-01` (Zero-Login `PublicPortalLayout`)

All state persists in `localStorage` (`masar_zawia_demo_v1`) with an **«إعادة ضبط بيانات الديمو»** reset button. Swapping to real `SQLite + Drizzle ORM` requires changing only one line in `src/repositories/index.ts`.
