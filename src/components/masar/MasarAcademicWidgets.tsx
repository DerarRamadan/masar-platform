import * as Checkbox from '@radix-ui/react-checkbox';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  Lock,
  PauseCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { cn, getArabicMonogram } from '@/lib/utils';
import { MasarQuotaBar } from './MasarDataDisplay';
import { MasarBadge, MasarButton, MasarCard, MasarInlineTags } from './MasarPrimitives';
import type {
  AsyncJobState,
  ChecklistItem,
  Form10Decision,
  MatchCandidate,
  StepperStage,
} from './types';

export interface MasarForm10EvaluatorProps {
  value: Form10Decision | null;
  onChange: (decision: Form10Decision) => void;
  disabled?: boolean;
  monthLabel?: string;
  className?: string;
}

const FORM10_OPTIONS: ReadonlyArray<{
  value: Form10Decision;
  label: string;
  code: string;
  tone: 'available' | 'info' | 'near-cap' | 'full-cap';
}> = [
  { value: 'excellent', label: 'ممتاز', code: 'A', tone: 'available' },
  { value: 'very_good', label: 'جيد جداً', code: 'B+', tone: 'available' },
  { value: 'good', label: 'جيد', code: 'B', tone: 'info' },
  { value: 'acceptable', label: 'مقبول', code: 'C', tone: 'info' },
  {
    value: 'delayed_warning',
    label: 'متأخر — إنذار أول',
    code: 'W1',
    tone: 'near-cap',
  },
  {
    value: 'stalled_freeze',
    label: 'متوقف — توصية تجميد',
    code: 'F6',
    tone: 'full-cap',
  },
];

/**
 * 6-button quick Form 10 monthly progress evaluator inside chamfered cards.
 */
export function MasarForm10Evaluator({
  value,
  onChange,
  disabled = false,
  monthLabel,
  className,
}: MasarForm10EvaluatorProps) {
  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-title-sm text-on-surface">
          التقييم الفصلي (نموذج 10)
        </span>
        {monthLabel && (
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {monthLabel}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FORM10_OPTIONS.map((opt) => {
          const selected = value === opt.value;
          const activeBorder =
            opt.tone === 'full-cap'
              ? 'bg-status-full-cap'
              : opt.tone === 'near-cap'
                ? 'bg-status-near-cap'
                : opt.tone === 'available'
                  ? 'bg-status-available'
                  : 'bg-primary';
          const activeBg =
            opt.tone === 'full-cap'
              ? 'bg-status-full-cap-bg text-status-full-cap'
              : opt.tone === 'near-cap'
                ? 'bg-[#FFFFFF] text-status-near-cap'
                : opt.tone === 'available'
                  ? 'bg-[#FFFFFF] text-status-available'
                  : 'bg-active-bg text-primary';

          return (
            <div
              key={opt.value}
              className={cn(
                'p-px masar-chamfer-sm transition-colors duration-[120ms]',
                selected ? activeBorder : 'bg-[#D4D8DF] hover:bg-primary/50',
                disabled && 'opacity-55'
              )}
            >
              <button
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => onChange(opt.value)}
                className={cn(
                  'flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-start text-body-sm font-medium masar-chamfer-sm transition-colors duration-[120ms]',
                  selected
                    ? activeBg
                    : 'bg-[#FFFFFF] text-on-surface hover:bg-surface-hover',
                  disabled && 'cursor-not-allowed'
                )}
              >
                <span className="leading-snug">{opt.label}</span>
                <span
                  className={cn(
                    'shrink-0 font-mono text-mono-sm tabular-nums',
                    selected ? 'font-semibold' : 'text-on-surface-muted'
                  )}
                >
                  {opt.code}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface MasarBlindCountdownProps {
  remainingDays: number;
  totalDays?: number;
  dueDateLabel?: string;
  anonymityCode?: string;
  className?: string;
}

/**
 * Form 23 30-day blind review SLA countdown with strict anonymity shield.
 */
export function MasarBlindCountdown({
  remainingDays,
  totalDays = 30,
  dueDateLabel,
  anonymityCode,
  className,
}: MasarBlindCountdownProps) {
  const clamped = Math.max(0, remainingDays);
  const elapsedPercent = Math.min(
    100,
    Math.max(0, Math.round(((totalDays - clamped) / totalDays) * 100))
  );
  const isUrgent = clamped <= 5;
  const isWarning = !isUrgent && clamped <= 10;

  return (
    <MasarCard
      chamfer="md"
      borderClassName={
        isUrgent ? 'bg-status-full-cap/60' : isWarning ? 'bg-status-near-cap/50' : 'bg-[#D4D8DF]'
      }
      className={className}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] bg-active-bg text-primary">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.6} />
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-title-sm text-on-surface">
                التحكيم السري المجهول (نموذج 23)
              </span>
              <MasarBadge tone="info">هوية محجوبة كلياً</MasarBadge>
            </div>
            <p className="text-body-sm text-on-surface-muted">
              تم حجب اسم الطالب والمشرف تلقائياً لضمان نزاهة التحكيم الأكاديمي.
              {anonymityCode && (
                <span className="ms-1.5 font-mono text-mono-sm text-on-surface tabular-nums">
                  ({anonymityCode})
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="shrink-0 bg-[#D4D8DF] p-px masar-chamfer-sm">
          <div className="flex items-center gap-2 bg-surface-subtle px-3.5 py-2 masar-chamfer-sm">
            <Clock
              className={cn(
                'h-4 w-4 shrink-0',
                isUrgent
                  ? 'text-status-full-cap'
                  : isWarning
                    ? 'text-status-near-cap'
                    : 'text-primary'
              )}
              strokeWidth={1.6}
            />
            <div className="text-start">
              <p className="text-label-sm text-on-surface-muted">المهلة المتبقية</p>
              <p
                className={cn(
                  'font-mono text-title-md font-semibold tabular-nums',
                  isUrgent
                    ? 'text-status-full-cap'
                    : isWarning
                      ? 'text-status-near-cap'
                      : 'text-on-surface'
                )}
              >
                {clamped} / {totalDays} يوم
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <div className="h-2 w-full overflow-hidden rounded-[3px] bg-surface-subtle">
          <div
            className={cn(
              'h-full transition-all duration-[200ms]',
              isUrgent
                ? 'bg-status-full-cap'
                : isWarning
                  ? 'bg-status-near-cap'
                  : 'bg-primary'
            )}
            style={{ width: `${elapsedPercent}%` }}
          />
        </div>
        {dueDateLabel && (
          <p className="text-label-sm text-on-surface-muted tabular-nums">
            الموعد النهائي لتسليم تقرير التحكيم: {dueDateLabel}
          </p>
        )}
      </div>
    </MasarCard>
  );
}

export interface MasarExplainableMatchCardProps {
  candidate: MatchCandidate;
  onAssign?: (facultyId: string) => void;
  isAssigning?: boolean;
  assigned?: boolean;
  className?: string;
}

/**
 * Explainable AI Smart Matching card (TF-IDF/Embeddings score + Hungarian/Gale-Shapley rank + 7/7 quota).
 */
export function MasarExplainableMatchCard({
  candidate,
  onAssign,
  isAssigning = false,
  assigned = false,
  className,
}: MasarExplainableMatchCardProps) {
  const totalQuota = candidate.localActiveCount + candidate.externalActiveCount;
  const isAtCap = totalQuota >= 7;
  const scorePct = Math.round(
    candidate.similarityScore <= 1
      ? candidate.similarityScore * 100
      : candidate.similarityScore
  );

  return (
    <MasarCard
      chamfer="md"
      borderClassName={assigned ? 'bg-primary' : 'bg-[#D4D8DF]'}
      className={className}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] bg-primary/10 font-title text-base font-bold text-primary">
              {getArabicMonogram(candidate.facultyName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-title-sm text-on-surface">
                {candidate.facultyName}
              </p>
              <p className="truncate text-label-md text-on-surface-muted">
                {candidate.academicRank} · {candidate.specialization}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="inline-flex items-center gap-1 rounded-[3px] bg-active-bg px-2 py-0.5 font-mono text-mono-md font-semibold text-primary tabular-nums">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{scorePct}%</span>
            </span>
            <span className="font-mono text-label-sm text-on-surface-muted tabular-nums">
              {candidate.algorithmLabel ?? 'Hungarian'} #{candidate.assignmentRank}
            </span>
          </div>
        </div>

        {candidate.rationale && (
          <p className="text-body-sm text-on-surface-muted">{candidate.rationale}</p>
        )}

        {candidate.sharedKeywords.length > 0 && (
          <MasarInlineTags items={candidate.sharedKeywords} />
        )}

        <div className="flex flex-col gap-3 border-t border-divider pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-[200px]">
            <MasarQuotaBar
              localCount={candidate.localActiveCount}
              externalCount={candidate.externalActiveCount}
              compact
            />
          </div>

          {onAssign && (
            <MasarButton
              variant={assigned ? 'secondary' : 'primary'}
              size="sm"
              disabled={isAtCap || isAssigning || assigned}
              onClick={() => onAssign(candidate.facultyId)}
              leadingIcon={
                isAtCap ? (
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
                ) : assigned ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                ) : undefined
              }
            >
              {isAtCap
                ? 'مكتمل السقف 7/7'
                : assigned
                  ? 'تم الإسناد'
                  : isAssigning
                    ? 'جاري الإسناد...'
                    : 'إسناد الإشراف'}
            </MasarButton>
          )}
        </div>
      </div>
    </MasarCard>
  );
}

export interface MasarAsyncJobBannerProps {
  job: AsyncJobState;
  onRetry?: () => void;
  className?: string;
}

/**
 * Live status bar for OR-Tools scheduling & AI Smart Matching (`queued -> running -> completed`).
 * Uses #38BDF8 subtle pulse strictly while queued or running.
 */
export function MasarAsyncJobBanner({
  job,
  onRetry,
  className,
}: MasarAsyncJobBannerProps) {
  if (job.status === 'idle') return null;

  const isActive = job.status === 'queued' || job.status === 'running';
  const isCompleted = job.status === 'completed';
  const isFailed = job.status === 'failed';

  const statusText =
    job.status === 'queued'
      ? 'في قائمة الانتظار (queued)'
      : job.status === 'running'
        ? 'قيد المعالجة التحليلية (running)'
        : isCompleted
          ? 'اكتملت المعالجة بنجاح (completed)'
          : 'تعذر إكمال المعالجة (failed)';

  return (
    <div
      className={cn(
        'p-px masar-chamfer-md',
        isFailed
          ? 'bg-status-full-cap/50'
          : isCompleted
            ? 'bg-status-available/45'
            : 'bg-primary/45',
        className
      )}
    >
      <div className="flex flex-col gap-2.5 bg-[#FFFFFF] px-4 py-3 masar-chamfer-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px]',
              isActive && 'bg-active-bg text-primary masar-polling-pulse',
              isCompleted && 'bg-surface-subtle text-status-available',
              isFailed && 'bg-status-full-cap-bg text-status-full-cap'
            )}
          >
            {isCompleted ? (
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
            ) : isFailed ? (
              <AlertTriangle className="h-4 w-4" strokeWidth={1.6} />
            ) : (
              <Cpu className="h-4 w-4" strokeWidth={1.6} />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-title-sm text-on-surface">{job.label}</p>
              {job.algorithm && (
                <span className="font-mono text-label-sm text-on-surface-muted">
                  [{job.algorithm}]
                </span>
              )}
            </div>
            <p className="text-body-sm text-on-surface-muted">
              {statusText}
              {job.detail ? ` — ${job.detail}` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {typeof job.progressPercent === 'number' && (
            <div className="flex items-center gap-2">
              <div className="h-2 w-24 overflow-hidden rounded-[3px] bg-surface-subtle">
                <div
                  className={cn(
                    'h-full transition-all duration-[200ms]',
                    isFailed
                      ? 'bg-status-full-cap'
                      : isCompleted
                        ? 'bg-status-available'
                        : 'bg-primary'
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, job.progressPercent))}%` }}
                />
              </div>
              <span className="font-mono text-mono-sm font-semibold text-on-surface tabular-nums">
                {job.progressPercent}%
              </span>
            </div>
          )}
          {isFailed && onRetry && (
            <MasarButton variant="secondary" size="sm" onClick={onRetry}>
              إعادة المحاولة
            </MasarButton>
          )}
        </div>
      </div>
    </div>
  );
}

export interface MasarThesisStepperProps {
  stages: StepperStage[];
  isFrozen?: boolean;
  freezeNote?: string;
  className?: string;
}

/**
 * 4-stage locked academic progression bar in one horizontal row with Form 6 freeze indicator.
 */
export function MasarThesisStepper({
  stages,
  isFrozen = false,
  freezeNote,
  className,
}: MasarThesisStepperProps) {
  return (
    <MasarCard chamfer="md" className={className}>
      {isFrozen && (
        <div className="mb-4 bg-status-near-cap/40 p-px masar-chamfer-sm">
          <div className="flex items-center gap-2 bg-surface-subtle px-3 py-2 text-body-sm text-on-surface masar-chamfer-sm">
            <PauseCircle className="h-4 w-4 shrink-0 text-status-near-cap" strokeWidth={1.6} />
            <span className="font-medium">
              إيقاف قيد — عداد التأخير مجمّد (نموذج 6)
            </span>
            {freezeNote && (
              <span className="text-on-surface-muted">({freezeNote})</span>
            )}
          </div>
        </div>
      )}

      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stages.map((stage, idx) => {
          const isCompleted = stage.status === 'completed';
          const isCurrent = stage.status === 'current';
          const isStageFrozen = stage.status === 'frozen';

          return (
            <li
              key={stage.key}
              className={cn(
                'p-px masar-chamfer-sm transition-colors duration-[120ms]',
                isCurrent && 'bg-primary',
                isCompleted && 'bg-status-available/45',
                isStageFrozen && 'bg-status-near-cap/55',
                stage.status === 'upcoming' && 'bg-[#D4D8DF]'
              )}
            >
              <div
                className={cn(
                  'flex h-full flex-col gap-1.5 p-3 masar-chamfer-sm',
                  isCurrent && 'bg-active-bg',
                  isCompleted && 'bg-[#FFFFFF]',
                  isStageFrozen && 'bg-surface-subtle',
                  stage.status === 'upcoming' && 'bg-surface-subtle/60'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-[3px] font-mono text-mono-sm font-semibold tabular-nums',
                      isCompleted && 'bg-status-available text-on-primary',
                      isCurrent && 'bg-primary text-on-primary',
                      isStageFrozen && 'bg-status-near-cap text-on-primary',
                      stage.status === 'upcoming' &&
                        'border border-border bg-[#FFFFFF] text-on-surface-muted'
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  {stage.formCode && (
                    <span className="font-mono text-label-sm text-on-surface-muted">
                      {stage.formCode}
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    'text-label-md font-semibold',
                    isCurrent ? 'text-primary' : 'text-on-surface'
                  )}
                >
                  {stage.label}
                </p>
                {stage.dateLabel && (
                  <p className="font-mono text-label-sm text-on-surface-muted tabular-nums">
                    {stage.dateLabel}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </MasarCard>
  );
}

export interface MasarChecklistProps {
  title?: string;
  items: ChecklistItem[];
  onToggle: (itemId: string) => void;
  disabled?: boolean;
  className?: string;
}

export function MasarChecklist({
  title,
  items,
  onToggle,
  disabled = false,
  className,
}: MasarChecklistProps) {
  const completedCount = items.filter((i) => i.checked).length;

  return (
    <MasarCard chamfer="md" className={className}>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-divider pb-2.5">
          <h3 className="text-title-sm text-on-surface">{title}</h3>
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {completedCount}/{items.length}
          </span>
        </div>
      )}

      <ul className="divide-y divide-divider">
        {items.map((item) => (
          <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
            <label
              className={cn(
                'flex items-start gap-3',
                disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              )}
            >
              <Checkbox.Root
                checked={item.checked}
                disabled={disabled}
                onCheckedChange={() => onToggle(item.id)}
                className="mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[3px] border border-input-border bg-[#FFFFFF] text-on-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary"
              >
                <Checkbox.Indicator>
                  <Check className="h-3 w-3" strokeWidth={2.2} />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'text-body-sm font-medium',
                    item.checked
                      ? 'text-on-surface-muted line-through'
                      : 'text-on-surface'
                  )}
                >
                  {item.label}
                  {item.required && !item.checked && (
                    <span className="ms-1 text-status-full-cap">*</span>
                  )}
                  {item.autoUpdated && (
                    <span className="ms-2 inline-flex items-center rounded-[3px] bg-status-available-bg px-1.5 py-0.5 text-[11px] font-medium text-status-available no-underline">
                      مُحدّث تلقائيًا
                    </span>
                  )}
                </p>
                {item.description && (
                  <p className="mt-0.5 text-label-sm text-on-surface-muted">
                    {item.description}
                  </p>
                )}
              </div>
            </label>
          </li>
        ))}
      </ul>
    </MasarCard>
  );
}
