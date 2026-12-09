# UX_UPGRADE_PLAN.md — MASAR Production UX & Accessibility Upgrade

## 1. Executive Summary
Upgrade `masar-platform` (University of Zawia — Faculty of IT, Software Engineering Department) from a demo-oriented interface into an authentic, production-ready university postgraduate platform while strictly preserving the locked **Masar Double-Wrapper 1px Chamfered Design System** (`#D4D8DF` outer border + `#FFFFFF` inner surface, `masar-chamfer-lg/md/sm` + `3px` micro-radius, `#003B8E` primary, `#38BDF8` active navigation indicator only, `#C5BA73` crest & external quota hatching).

---

## 2. Audit of Current Gaps

| Area | Current State | Target Production State | Rule |
| :--- | :--- | :--- | :--- |
| App Shell Chrome | Desktop Sidebar & Mobile Top Bar contain `تبديل الدور التجريبي` and `إعادة ضبط بيانات الديمو` | Zero demo/dev controls in logged-in Desktop Sidebar or Mobile Top Bar; quick sign-in moved strictly to `/login` footer («حسابات العرض السريع للجنة المناقشة») and reset placed discreetly in `/admin/settings` | R1 |
| User Account UX | Static non-interactive footer card in Desktop Sidebar; missing `/profile` route & no logout | Interactive `MasarUserMenu` (Desktop Radix Popover / Mobile Vaul Bottom Sheet) with avatar, name, role, academic email, 44px menu rows, inline display preferences, logout + unified `/profile` page | R2 |
| Mobile Navigation (`390px`) | 4-item bottom nav leaving 7+ Coordinator routes unreachable on mobile | 5-item bottom nav (`القائمة` rightmost + 4 role primary tabs); tapping `القائمة` opens a `masar-chamfer-top-lg` Vaul Bottom Sheet listing all routes, font switcher, profile, and logout | R3 |
| Font-Size Accessibility | No global text scaling; Tailwind typography tokens locked in fixed `px` | Persistent 3-tier `MasarFontSizeControl` (`100%` / `112.5%` / `125%` → `16px` / `18px` / `20px` root) + `rem`-based Tailwind tokens + per-user `localStorage` (`masar_font_scale_<userId>`) + zero overflow at `125%` | R4 |
| Notifications & Quick Search | Top bar empty on desktop; no live notifications or `Ctrl+K` palette | Desktop Top Utility Bar (`48px` `#FFFFFF`) with Breadcrumb, `Ctrl+K` `MasarCommandPalette` (`cmdk`), `MasarFontSizeControl`, `MasarNotificationsPopover`, and `MasarUserMenu` | R5 |
| Auth / Profile / Settings | Dual-column demo launcher on `/login`; Faculty-only `/faculty/profile`; no maintenance reset on `/admin/settings` | Single-focus centered `/login` with discreet demo quick-login footer; unified `/profile` + `/faculty/profile` for all roles (info, password strength, files, preferences); maintenance card in `/admin/settings` | R6 |

---

## 3. Component & File Matrix

### Foundation & Typography
- `tailwind.config.ts`: Convert all 12 Masar `fontSize` tokens (`headline-lg` .. `mono-sm`) from `px` to exact `rem` units (`16px = 1rem`).
- `src/styles/tokens.css`: Hide `[data-top-utility-bar]` in `@media print`.

### Domain, Repository & Session Store
- `src/domain/schemas.ts`: Add `FontScaleSchema`, `UserPreferencesSchema`, `PersonalDocumentSchema`, `MasarNotificationSchema` and defaulted fields in `MasarDatabaseStateSchema`.
- `src/mocks/zawiaSeed.ts`: Seed University of Zawia notifications (Form 23 overdue alert, Form 10 reminder, Form 17 scheduling, new proposal) + personal documents + default preferences.
- `src/repositories/types.ts` & `src/repositories/mock.repository.ts`: Implement `getUserProfile`, `updateUserProfile`, `changeUserPassword`, `listUserDocuments`, `addUserDocument`, `removeUserDocument`, `getUserPreferences`, `updateUserPreferences`, `listNotifications`, `markNotificationRead`, `markAllNotificationsRead`.
- `src/hooks/queries/queryKeys.ts` & `src/hooks/queries/useMasarQueries.ts`: Add TanStack Query v5 queries and mutations for profile, password, documents, preferences, and notifications.
- `src/stores/useUiStore.ts`: Persist active session (`masar_session_v1`), active font scale (`masar_font_scale_<userId>`), command palette state, and mobile `القائمة` sheet state.

### Masar UI Components (`src/components/masar/*`)
- `src/components/masar/MasarAccountChrome.tsx`: `MasarFontSizeControl`, `MasarUserMenu`, `MasarNotificationsPopover`, `MasarCommandPalette`, `MasarMobileMenuSheet`.
- `src/components/masar/MasarProfileWidgets.tsx`: `MasarProfileOverviewCard`, `MasarPersonalInfoForm`, `MasarPasswordSecurityCard`, `MasarPersonalDocumentsCard`, `MasarDisplayPreferencesCard`.
- `src/components/masar/MasarShell.tsx`, `types.ts`, `index.ts`: Remove all demo role switchers/reset buttons; add Desktop Top Utility Bar, clickable sidebar user card, Mobile top utility actions (`أ+`, bell, avatar), and 5-tab Mobile Bottom Nav with rightmost `القائمة`.

### Pages & Routing (`<= 150` lines/page, 0 raw HTML form/table tags)
- `src/router.tsx`: Mount `/profile` alongside `/faculty/profile`; feed live user profile, breadcrumbs, notifications, and command-palette entities into `MasarAppShell`; enforce font-scale DOM sync & logout.
- `src/pages/auth/LoginPage.tsx`: Single-focus institutional login card with bottom «حسابات العرض السريع للجنة المناقشة».
- `src/pages/auth/ResetPasswordPage.tsx`: Polished chamfered institutional reset flow.
- `src/pages/faculty/FacultySelfProfilePage.tsx`: Unified `/profile` + `/faculty/profile` view supporting Coordinator, Faculty, and Student accounts.
- `src/pages/admin/SystemSettingsPage.tsx`: Discreet bottom maintenance card for resetting demo state.

---

## 4. Verification Matrix
1. Static & Build Gates: `bun x tsc --noEmit`, `bun run build`, `node scripts/verify-masar.mjs`, `rg` raw-tag & RTL audit.
2. Live Playwright E2E (`1440×900` & `390×844`):
   - Assert zero `[data-role-switcher]` or demo switcher text in logged-in shell.
   - Verify `MasarUserMenu` open → `/profile` edit & reload persistence → `تسجيل الخروج` → `/login`.
   - Verify Mobile `390px` 5-tab bottom nav + rightmost `القائمة` Bottom Sheet navigation.
   - Verify Font Scaling at `100%`, `112.5%`, and `125%` across Desktop & Mobile (`scrollWidth <= innerWidth`, persistence after reload, zero console/page/HTTP errors).
   - Verify Notifications mark-all-read and `Ctrl+K` Command Palette faculty quota search.
   - Visual self-inspection of all captured screenshots.
