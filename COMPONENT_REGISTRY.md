# MASAR Component Registry (`@/components/masar`)

All UI components implement **Style A — Madar × ZU Editorial** (strict Arabic RTL, logical properties only, Unified Hybrid Chamfer + 3px micro-radius, Lucide icons `strokeWidth={1.6}`, zero native `<select>` / `<input type="date|time">` / number spinners).

Import everything from the barrel:
```ts
import {
  MasarCard,
  MasarButton,
  MasarBadge,
  MasarPageHeader,
  MasarStatCard,
  MasarInput,
  MasarTextarea,
  MasarNumericInput,
  MasarSelect,
  MasarDropzone,
  MasarSupervisorCombobox,
  MasarDatePicker,
  MasarTimeRange,
  MasarQuotaBar,
  MasarDataTable,
  MasarFloatingBulkBar,
  MasarDrawer,
  MasarForm10Evaluator,
  MasarBlindCountdown,
  MasarExplainableMatchCard,
  MasarAsyncJobBanner,
  MasarThesisStepper,
  MasarChecklist,
  MasarAppShell,
  PublicPortalLayout,
} from '@/components/masar';
```

Utilities from `@/lib/utils`:
- `cn(...inputs)`: `clsx` + `tailwind-merge`
- `buildWhatsAppUrl(phone, message?)`: Normalizes Libyan numbers to `https://wa.me/218...`
- `formatArabicDate(iso)`: Formats ISO date string into formal Arabic (`14 ديسمبر 2026`)
- `getArabicMonogram(fullName)`: Extracts 1-character Arabic initial monogram (strips `أ.د.`, `د.`, `أ.`, `م.`)

---

## 1. Primitives (`MasarPrimitives.tsx`)
| Component | Key Props | Purpose |
|---|---|---|
| `MasarCard` | `chamfer?: 'lg' \| 'md'`, `padded?: boolean`, `interactive?: boolean`, `borderClassName?`, `innerClassName?` | Double-wrapper `bg-border p-px` chamfered card with crisp 1px border |
| `MasarButton` | `variant?: 'primary' \| 'secondary' \| 'ghost' \| 'destructive' \| 'whatsapp'`, `size?: 'sm' \| 'md' \| 'lg'`, `leadingIcon?`, `trailingIcon?`, `fullWidth?` | Chamfered button with 44px mobile touch target |
| `MasarBadge` | `tone?: 'available' \| 'near-cap' \| 'full-cap' \| 'info' \| 'frozen' \| 'neutral'` | Minimal status dot + high-contrast label |
| `MasarPageHeader` | `title`, `subtitle?`, `eyebrow?`, `actions?` | Amiri `headline-lg` page header with action slot |
| `MasarStatCard` | `label`, `value`, `hint?`, `icon?`, `tone?: 'default' \| 'primary' \| 'available' \| 'near-cap' \| 'full-cap'` | Daylight metric card with `IBM Plex Mono` `tabular-nums` |

## 2. Inputs (`MasarInputs.tsx`)
| Component | Key Props | Purpose |
|---|---|---|
| `MasarInput` | `type?: 'text' \| 'email' \| 'password' \| 'search' \| 'tel' \| 'url'`, `label?`, `hint?`, `error?`, `leadingIcon?`, `trailingAction?` | Warm stone `#E6E4DC` / `#DFDDD4` input with focus & error halos |
| `MasarTextarea` | `label?`, `hint?`, `error?`, `rows?` | Chamfered multiline text field |
| `MasarNumericInput` | `value`, `onChange`, `min?`, `max?`, `step?`, `suffix?`, `label?`, `error?` | Spinner-free numeric stepper (`inputMode="numeric"` + `+/-` buttons) |
| `MasarSelect` | `value`, `onChange`, `options: SelectOption[]`, `placeholder?`, `size?: 'sm' \| 'md'`, `label?`, `error?` | Radix Popover custom select (zero native `<select>`) |
| `MasarDropzone` | `accept?`, `helperText?`, `selectedFileName?`, `selectedFileSize?`, `onFileSelect`, `onClear?`, `label?` | Chamfered drag-and-drop uploader for PDF/CSV |

## 3. Pickers (`MasarPickers.tsx`)
| Component | Key Props | Purpose |
|---|---|---|
| `MasarSupervisorCombobox` | `supervisors: SupervisorOption[]`, `value: string \| null`, `onChange`, `label?`, `placeholder?`, `error?` | Radix Popover + `cmdk` searchable combobox with live `MasarQuotaBar`; auto-locks `total >= 7` with `"مكتمل السقف الوطني 7/7"` |
| `MasarDatePicker` | `value: string \| null`, `onChange: (isoDate: string) => void`, `label?`, `placeholder?`, `error?` | Saturday-start (`weekStartsOn={6}`) Arabic RTL calendar via `react-day-picker` v9 |
| `MasarTimeRange` | `startTime`, `endTime`, `onStartTimeChange`, `onEndTimeChange`, `slots?`, `label?`, `error?` | Custom start/end time selector built on `MasarSelect` |

## 4. Data Display (`MasarDataDisplay.tsx`)
| Component | Key Props | Purpose |
|---|---|---|
| `MasarQuotaBar` | `localCount`, `externalCount`, `maxQuota?: number`, `compact?`, `showLegend?` | 7-slot bar: solid `bg-primary` (ZU) + `.slot-external-hatched` (external) + `X/7` mono counter |
| `MasarDataTable<T>` | `columns: TableColumn<T>[]`, `data: T[]`, `getRowId`, `selectedIds?`, `onSelectionChange?`, `onRowClick?`, `activeRowId?`, `page`, `pageSize`, `totalCount`, `onPageChange`, `onPageSizeChange?` | 52px rows, Radix Checkbox selection, `عرض X–Y من Z`, Prev/Next, `10\|20\|50` page size |
| `MasarFloatingBulkBar` | `selectedCount`, `onClear`, `actions` | Floating chamfered action bar shown when `selectedCount > 0` |
| `MasarDrawer` | `open`, `onOpenChange`, `title`, `subtitle?`, `footer?`, `children` | Desktop 440px end-side inspector drawer; Mobile 390px `vaul` chamfered bottom sheet |

## 5. Academic Widgets (`MasarAcademicWidgets.tsx`)
| Component | Key Props | Purpose |
|---|---|---|
| `MasarForm10Evaluator` | `value: Form10Decision \| null`, `onChange`, `monthLabel?`, `disabled?` | 6-button quick Form 10 monthly progress evaluator |
| `MasarBlindCountdown` | `remainingDays`, `totalDays?`, `dueDateLabel?`, `anonymityCode?` | Form 23 30-day blind review SLA countdown + anonymity shield |
| `MasarExplainableMatchCard` | `candidate: MatchCandidate`, `onAssign?`, `isAssigning?`, `assigned?` | TF-IDF/Embeddings score, Hungarian rank, shared keywords, 7/7 bar, 1-click assign |
| `MasarAsyncJobBanner` | `job: AsyncJobState`, `onRetry?` | Live polling status bar (`queued → running → completed`) with `#38BDF8` pulse |
| `MasarThesisStepper` | `stages: StepperStage[]`, `isFrozen?`, `freezeNote?` | 6-stage thesis progression bar with Form 6 freeze banner |
| `MasarChecklist` | `title?`, `items: ChecklistItem[]`, `onToggle`, `disabled?` | Interactive Radix Checkbox revision/requirement checklist |

## 6. Shells (`MasarShell.tsx`)
| Component | Key Props | Purpose |
|---|---|---|
| `MasarAppShell` | `navItems: NavItem[]`, `activePath`, `demoRole: DemoRoleKey`, `onDemoRoleChange`, `onResetDemoData?`, `userDisplayName?`, `userSubtitle?`, `topBarActions?`, `children` | Desktop 232px right-side sidebar with Royal Bracket + `#38BDF8` glow, Demo Role Switcher, Reset button, Mobile 56px top bar & 4-item Bottom Nav with 3px beam + 18% cyan radial halo |
| `PublicPortalLayout` | `portalBadge`, `portalSubtitle?`, `headerRight?`, `children` | Isolated Zero-Login portal layout with ZU crest and zero admin sidebar |
