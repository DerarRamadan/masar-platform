import { useId, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Command } from 'cmdk';
import { DayPicker, type ChevronProps } from 'react-day-picker';
import { ar } from 'date-fns/locale';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Search,
} from 'lucide-react';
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
  required?: boolean;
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
  required = false,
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
          {required && (
            <span className="ms-1 font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <div
            className={cn(
              'p-px masar-chamfer-sm transition-colors duration-[120ms]',
              error
                ? 'bg-[#B91C1C]'
                : open
                  ? 'bg-[#003B8E]'
                  : 'bg-[#D4D8DF] hover:bg-[#003B8E]/60',
              disabled && 'opacity-60'
            )}
          >
            <button
              id={triggerId}
              type="button"
              disabled={disabled}
              aria-expanded={open}
              aria-required={required || undefined}
              aria-invalid={Boolean(error)}
              className={cn(
                'flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-start masar-chamfer-sm transition-colors duration-[120ms] focus:outline-none',
                disabled ? 'bg-[#F8FAFC] cursor-not-allowed' : 'bg-[#FFFFFF]'
              )}
            >
              {selected ? (
                <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] bg-[#EEF4FF] font-title text-sm font-bold text-[#003B8E]">
                      {getArabicMonogram(selected.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-body-sm font-medium text-[#1B2430]">
                        {selected.name}
                      </p>
                      <p className="truncate text-label-sm text-[#54647B]">
                        {selected.academicRank} — {selected.specialization}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-mono-sm font-semibold text-[#003B8E] tabular-nums">
                    {selected.localActiveCount + selected.externalActiveCount}/
                    {selected.maxQuota ?? 7}
                  </span>
                </div>
              ) : (
                <span className="text-body-md text-[#64748B]">{placeholder}</span>
              )}
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-[120ms]',
                  open && 'rotate-180'
                )}
                strokeWidth={1.6}
              />
            </button>
          </div>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[300px] popover-shadow focus:outline-none"
          >
            <div className="bg-[#D4D8DF] p-px masar-chamfer-md">
              <Command className="bg-[#FFFFFF] masar-chamfer-md">
                <div className="flex items-center gap-2 border-b border-divider px-3.5 py-2.5">
                  <Search className="h-4 w-4 shrink-0 text-on-surface-muted" strokeWidth={1.6} />
                  <Command.Input
                    placeholder="ابحث بالاسم أو التخصص..."
                    className="w-full bg-transparent text-body-sm text-on-surface placeholder:text-placeholder focus:outline-none"
                  />
                </div>

                <Command.List className="max-h-72 overflow-y-auto p-2">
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
                            ? 'cursor-not-allowed bg-status-full-cap-bg/75 opacity-85'
                            : isSelected
                              ? 'cursor-pointer bg-active-bg'
                              : 'cursor-pointer hover:bg-surface-hover data-[selected=true]:bg-surface-hover'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={cn(
                                'flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] font-title text-sm font-bold',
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
                            <span className="inline-flex shrink-0 items-center gap-1 text-label-sm font-semibold text-status-full-cap">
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

export interface MasarDatePickerProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  value: string | null;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

function toIsoDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const ARABIC_SHORT_WEEKDAYS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] as const;

function RtlCalendarChevron({ orientation }: ChevronProps) {
  if (orientation === 'left') {
    return <ChevronRight className="h-4 w-4" strokeWidth={1.8} />;
  }
  return <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />;
}

/**
 * Saturday-start (weekStartsOn={6}) Arabic RTL date picker powered by Radix Popover + react-day-picker v9.
 * Pure white chamfered popover with RTL prev/next arrows and short weekday headers.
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
  required = false,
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
          {required && (
            <span className="ms-1 font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <div
            className={cn(
              'p-px masar-chamfer-sm transition-colors duration-[120ms]',
              error
                ? 'bg-[#B91C1C]'
                : open
                  ? 'bg-[#003B8E]'
                  : 'bg-[#D4D8DF] hover:bg-[#003B8E]/60',
              disabled && 'opacity-60'
            )}
          >
            <button
              id={triggerId}
              type="button"
              disabled={disabled}
              aria-expanded={open}
              aria-required={required || undefined}
              aria-invalid={Boolean(error)}
              className={cn(
                'flex min-h-[42px] w-full items-center justify-between gap-2 px-3.5 text-start text-body-md masar-chamfer-sm transition-colors duration-[120ms] focus:outline-none',
                disabled ? 'bg-[#F8FAFC] cursor-not-allowed' : 'bg-[#FFFFFF]'
              )}
            >
              <span
                className={cn(
                  'truncate',
                  isValidDate ? 'text-[#1B2430] tabular-nums' : 'text-[#64748B]'
                )}
              >
                {isValidDate ? formatArabicDate(selectedDate) : placeholder}
              </span>
              <CalendarIcon className="h-4 w-4 shrink-0 text-[#64748B]" strokeWidth={1.6} />
            </button>
          </div>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 w-[312px] popover-shadow focus:outline-none"
          >
            <div className="bg-[#D4D8DF] p-px masar-chamfer-md">
              <div className="bg-[#FFFFFF] p-4 masar-chamfer-md">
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
                  components={{ Chevron: RtlCalendarChevron }}
                  formatters={{
                    formatWeekdayName: (date) => ARABIC_SHORT_WEEKDAYS[date.getDay()] ?? '',
                  }}
                  classNames={{
                    root: 'relative w-full text-[#1B2430]',
                    months: 'relative flex flex-col',
                    month: 'space-y-3',
                    month_caption:
                      'flex h-9 items-center justify-center px-10 text-sm font-bold text-[#1B2430]',
                    nav: 'absolute inset-x-0 top-0 z-10 flex items-center justify-between',
                    button_previous:
                      'inline-flex h-9 w-9 items-center justify-center rounded-[3px] border border-[#D4D8DF] bg-[#FFFFFF] text-[#1B2430] hover:bg-[#F3F5F8] transition-colors',
                    button_next:
                      'inline-flex h-9 w-9 items-center justify-center rounded-[3px] border border-[#D4D8DF] bg-[#FFFFFF] text-[#1B2430] hover:bg-[#F3F5F8] transition-colors',
                    month_grid: 'w-full border-collapse',
                    weekdays: 'grid grid-cols-7 gap-1 mb-1',
                    weekday:
                      'text-center text-xs font-semibold text-[#54647B] py-1',
                    week: 'grid grid-cols-7 gap-1',
                    day: 'p-0 text-center',
                    day_button:
                      'inline-flex h-9 w-9 items-center justify-center rounded-[3px] font-mono text-sm font-medium tabular-nums text-[#1B2430] hover:bg-[#EEF4FF] transition-colors',
                    selected:
                      '[&>button]:bg-[#003B8E] [&>button]:text-white [&>button]:font-bold [&>button]:hover:bg-[#002559]',
                    today:
                      '[&>button]:border [&>button]:border-[#003B8E] [&>button]:text-[#003B8E] [&>button]:font-bold',
                    outside: '[&>button]:text-[#94A3B8] [&>button]:opacity-50',
                    disabled: '[&>button]:opacity-35 [&>button]:cursor-not-allowed',
                  }}
                />
              </div>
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
  required?: boolean;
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
  required = false,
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
          {required && (
            <span className="font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          )}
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
