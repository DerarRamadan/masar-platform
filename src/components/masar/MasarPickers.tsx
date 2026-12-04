import { useId, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Command } from 'cmdk';
import { DayPicker } from 'react-day-picker';
import { ar } from 'date-fns/locale';
import { Calendar as CalendarIcon, Check, ChevronDown, Clock, Lock, Search } from 'lucide-react';
import { cn, formatArabicDate, getArabicMonogram } from '@/lib/utils';
import { MasarQuotaBar } from './MasarDataDisplay';
import { MasarSelect } from './MasarInputs';
import type { SelectOption, SupervisorOption } from './types';

export interface MasarSupervisorComboboxProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  supervisors: SupervisorOption[];
  value: string | null;
  onChange: (supervisorId: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Searchable Radix Popover + cmdk Supervisor Combobox displaying live 7/7 national quota bars.
 * Automatically locks any faculty member with `localActiveCount + externalActiveCount >= 7`.
 */
export function MasarSupervisorCombobox({
  id,
  label,
  hint,
  error,
  supervisors,
  value,
  onChange,
  placeholder = 'ابحث عن عضو هيئة تدريس...',
  disabled = false,
  className,
}: MasarSupervisorComboboxProps) {
  const [open, setOpen] = useState(false);
  const autoId = useId();
  const triggerId = id ?? autoId;

  const selected = supervisors.find((s) => s.id === value);

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={triggerId}
          className="block text-label-md font-medium text-on-surface"
        >
          {label}
        </label>
      )}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <div
          className={cn(
            'p-px masar-chamfer-sm transition-colors duration-[120ms]',
            error
              ? 'bg-status-full-cap error-halo'
              : open
                ? 'bg-primary focus-halo'
                : 'bg-input-border hover:bg-primary/50',
            disabled && 'opacity-55'
          )}
        >
          <Popover.Trigger asChild>
            <button
              id={triggerId}
              type="button"
              disabled={disabled}
              aria-expanded={open}
              className={cn(
                'flex min-h-[44px] w-full items-center justify-between gap-2 bg-input-bg px-3 py-2 text-start masar-chamfer-sm transition-colors duration-[120ms] focus:outline-none',
                open && 'bg-input-bg-focus',
                disabled && 'cursor-not-allowed'
              )}
            >
              {selected ? (
                <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-primary/10 font-headline text-sm font-bold text-primary masar-chamfer-xs">
                      {getArabicMonogram(selected.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-body-sm font-medium text-on-surface">
                        {selected.name}
                      </p>
                      <p className="truncate text-label-sm text-on-surface-muted">
                        {selected.academicRank} — {selected.specialization}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-mono-sm font-semibold text-primary tabular-nums">
                    {selected.localActiveCount + selected.externalActiveCount}/
                    {selected.maxQuota ?? 7}
                  </span>
                </div>
              ) : (
                <span className="text-body-md text-placeholder">{placeholder}</span>
              )}
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-on-surface-muted transition-transform duration-[120ms]',
                  open && 'rotate-180'
                )}
                strokeWidth={1.6}
              />
            </button>
          </Popover.Trigger>
        </div>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[300px] bg-border p-px masar-chamfer-md popover-shadow"
          >
            <Command className="bg-surface masar-chamfer-md">
              <div className="flex items-center gap-2 border-b border-divider px-3 py-2">
                <Search className="h-4 w-4 shrink-0 text-on-surface-muted" strokeWidth={1.6} />
                <Command.Input
                  placeholder="ابحث بالاسم أو التخصص..."
                  className="w-full bg-transparent text-body-sm text-on-surface placeholder:text-placeholder focus:outline-none"
                />
              </div>

              <Command.List className="max-h-72 overflow-y-auto p-1.5">
                <Command.Empty className="px-3 py-6 text-center text-body-sm text-on-surface-muted">
                  لم يتم العثور على مشرف مطابق.
                </Command.Empty>

                {supervisors.map((sup) => {
                  const maxQuota = sup.maxQuota ?? 7;
                  const total = sup.localActiveCount + sup.externalActiveCount;
                  const isLocked = total >= maxQuota;
                  const isSelected = sup.id === value;

                  return (
                    <Command.Item
                      key={sup.id}
                      value={`${sup.name} ${sup.specialization} ${sup.academicRank}`}
                      disabled={isLocked}
                      onSelect={() => {
                        if (!isLocked) {
                          onChange(sup.id);
                          setOpen(false);
                        }
                      }}
                      className={cn(
                        'mb-1 flex flex-col gap-1.5 px-2.5 py-2.5 masar-chamfer-sm transition-colors duration-[120ms]',
                        isLocked
                          ? 'cursor-not-allowed bg-status-full-cap-bg/70 opacity-85'
                          : isSelected
                            ? 'cursor-pointer bg-active-bg'
                            : 'cursor-pointer hover:bg-surface-hover data-[selected=true]:bg-surface-hover'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center font-headline text-sm font-bold masar-chamfer-xs',
                              isLocked
                                ? 'bg-status-full-cap/15 text-status-full-cap'
                                : 'bg-primary/10 text-primary'
                            )}
                          >
                            {getArabicMonogram(sup.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-body-sm font-medium text-on-surface">
                              {sup.name}
                            </p>
                            <p className="truncate text-label-sm text-on-surface-muted">
                              {sup.academicRank} · {sup.specialization}
                            </p>
                          </div>
                        </div>

                        {isLocked ? (
                          <span className="inline-flex shrink-0 items-center gap-1 bg-status-full-cap-bg px-2 py-0.5 text-label-sm font-medium text-status-full-cap border border-status-full-cap/25 masar-chamfer-xs">
                            <Lock className="h-3 w-3" strokeWidth={1.6} />
                            <span>مكتمل السقف الوطني 7/7</span>
                          </span>
                        ) : isSelected ? (
                          <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.8} />
                        ) : null}
                      </div>

                      <MasarQuotaBar
                        localCount={sup.localActiveCount}
                        externalCount={sup.externalActiveCount}
                        maxQuota={maxQuota}
                        compact
                      />
                    </Command.Item>
                  );
                })}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {error ? (
        <p role="alert" className="text-label-sm font-medium text-status-full-cap">
          {error}
        </p>
      ) : hint ? (
        <p className="text-label-sm text-on-surface-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export interface MasarDatePickerProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  value: string | null;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

function toIsoDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Saturday-start (weekStartsOn={6}) Arabic RTL date picker powered by Radix Popover + react-day-picker v9.
 * no native browser date input.
 */
export function MasarDatePicker({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  placeholder = 'اختر التاريخ...',
  disabled = false,
  className,
}: MasarDatePickerProps) {
  const [open, setOpen] = useState(false);
  const autoId = useId();
  const triggerId = id ?? autoId;

  const selectedDate = value ? new Date(`${value.slice(0, 10)}T00:00:00`) : undefined;
  const isValidDate = selectedDate && !Number.isNaN(selectedDate.getTime());

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={triggerId}
          className="block text-label-md font-medium text-on-surface"
        >
          {label}
        </label>
      )}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <div
          className={cn(
            'p-px masar-chamfer-sm transition-colors duration-[120ms]',
            error
              ? 'bg-status-full-cap error-halo'
              : open
                ? 'bg-primary focus-halo'
                : 'bg-input-border hover:bg-primary/50',
            disabled && 'opacity-55'
          )}
        >
          <Popover.Trigger asChild>
            <button
              id={triggerId}
              type="button"
              disabled={disabled}
              aria-expanded={open}
              className={cn(
                'flex min-h-[42px] w-full items-center justify-between gap-2 bg-input-bg px-3 text-start text-body-md masar-chamfer-sm transition-colors duration-[120ms] focus:outline-none',
                open && 'bg-input-bg-focus',
                disabled && 'cursor-not-allowed'
              )}
            >
              <span
                className={cn(
                  'truncate',
                  isValidDate ? 'text-on-surface tabular-nums' : 'text-placeholder'
                )}
              >
                {isValidDate ? formatArabicDate(selectedDate) : placeholder}
              </span>
              <CalendarIcon className="h-4 w-4 shrink-0 text-on-surface-muted" strokeWidth={1.6} />
            </button>
          </Popover.Trigger>
        </div>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 bg-border p-px masar-chamfer-md popover-shadow"
          >
            <div className="bg-surface p-3 masar-chamfer-md">
              <DayPicker
                mode="single"
                dir="rtl"
                locale={ar}
                weekStartsOn={6}
                selected={isValidDate ? selectedDate : undefined}
                onSelect={(day) => {
                  if (day) {
                    onChange(toIsoDateOnly(day));
                    setOpen(false);
                  }
                }}
                classNames={{
                  root: 'text-on-surface',
                  months: 'flex flex-col',
                  month: 'space-y-3',
                  month_caption:
                    'flex items-center justify-between px-1 text-title-sm font-semibold text-on-surface',
                  nav: 'flex items-center gap-1',
                  button_previous:
                    'inline-flex h-7 w-7 items-center justify-center bg-surface-subtle text-on-surface hover:bg-surface-hover masar-chamfer-xs',
                  button_next:
                    'inline-flex h-7 w-7 items-center justify-center bg-surface-subtle text-on-surface hover:bg-surface-hover masar-chamfer-xs',
                  month_grid: 'w-full border-collapse',
                  weekdays: 'grid grid-cols-7 gap-1 mb-1',
                  weekday:
                    'text-center text-label-sm font-medium text-on-surface-muted py-1',
                  week: 'grid grid-cols-7 gap-1',
                  day: 'p-0 text-center',
                  day_button:
                    'inline-flex h-8 w-8 items-center justify-center font-mono text-mono-sm tabular-nums text-on-surface hover:bg-surface-hover masar-chamfer-xs transition-colors',
                  selected:
                    '[&>button]:bg-primary [&>button]:text-on-primary [&>button]:hover:bg-primary-hover',
                  today:
                    '[&>button]:border [&>button]:border-primary [&>button]:font-semibold',
                  outside: '[&>button]:text-placeholder [&>button]:opacity-50',
                  disabled: '[&>button]:opacity-35 [&>button]:cursor-not-allowed',
                }}
              />
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {error ? (
        <p role="alert" className="text-label-sm font-medium text-status-full-cap">
          {error}
        </p>
      ) : hint ? (
        <p className="text-label-sm text-on-surface-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const DEFAULT_TIME_SLOTS: SelectOption[] = [
  { value: '08:30', label: '08:30 صباحاً' },
  { value: '09:00', label: '09:00 صباحاً' },
  { value: '09:30', label: '09:30 صباحاً' },
  { value: '10:00', label: '10:00 صباحاً' },
  { value: '10:30', label: '10:30 صباحاً' },
  { value: '11:00', label: '11:00 صباحاً' },
  { value: '11:30', label: '11:30 صباحاً' },
  { value: '12:00', label: '12:00 ظهراً' },
  { value: '12:30', label: '12:30 ظهراً' },
  { value: '13:00', label: '13:00 ظهراً' },
  { value: '13:30', label: '13:30 ظهراً' },
  { value: '14:00', label: '14:00 مساءً' },
  { value: '14:30', label: '14:30 مساءً' },
  { value: '15:00', label: '15:00 مساءً' },
  { value: '15:30', label: '15:30 مساءً' },
  { value: '16:00', label: '16:00 مساءً' },
];

export interface MasarTimeRangeProps {
  label?: string;
  startTime: string;
  endTime: string;
  onStartTimeChange: (time: string) => void;
  onEndTimeChange: (time: string) => void;
  slots?: SelectOption[];
  disabled?: boolean;
  error?: string;
  className?: string;
}

/**
 * Custom start/end time range selector built on MasarSelect — no native browser time input.
 */
export function MasarTimeRange({
  label,
  startTime,
  endTime,
  onStartTimeChange,
  onEndTimeChange,
  slots = DEFAULT_TIME_SLOTS,
  disabled = false,
  error,
  className,
}: MasarTimeRangeProps) {
  const endOptions = slots.map((slot) => ({
    ...slot,
    disabled: Boolean(startTime && slot.value <= startTime),
  }));

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <span className="flex items-center gap-1.5 text-label-md font-medium text-on-surface">
          <Clock className="h-3.5 w-3.5 text-on-surface-muted" strokeWidth={1.6} />
          <span>{label}</span>
        </span>
      )}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <MasarSelect
          value={startTime}
          onChange={(nextStart) => {
            onStartTimeChange(nextStart);
            if (endTime && endTime <= nextStart) {
              const nextValid = slots.find((s) => s.value > nextStart);
              if (nextValid) onEndTimeChange(nextValid.value);
            }
          }}
          options={slots}
          placeholder="وقت البداية"
          disabled={disabled}
        />
        <MasarSelect
          value={endTime}
          onChange={onEndTimeChange}
          options={endOptions}
          placeholder="وقت النهاية"
          disabled={disabled}
        />
      </div>
      {error && (
        <p role="alert" className="text-label-sm font-medium text-status-full-cap">
          {error}
        </p>
      )}
    </div>
  );
}
