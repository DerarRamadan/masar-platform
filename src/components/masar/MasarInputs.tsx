import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, FileText, Minus, Plus, Upload, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SelectOption } from './types';

export interface MasarInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: ReactNode;
  trailingAction?: ReactNode;
  containerClassName?: string;
}

export function MasarInput({
  id,
  type = 'text',
  label,
  hint,
  error,
  leadingIcon,
  trailingAction,
  disabled,
  readOnly,
  className,
  containerClassName,
  ...rest
}: MasarInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className={cn('w-full space-y-1.5', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-label-md font-medium text-on-surface"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          'flex min-h-[42px] items-center gap-2 rounded-lg border px-3 transition-colors duration-[120ms]',
          disabled || readOnly ? 'bg-[#F8FAFC]' : 'bg-white',
          error
            ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/15'
            : 'border-[#CBD5E1] focus-within:border-[#003B8E] focus-within:ring-2 focus-within:ring-[#003B8E]/15',
          disabled && 'opacity-60'
        )}
      >
        {leadingIcon && (
          <span className="shrink-0 text-[#64748B]">{leadingIcon}</span>
        )}
        <input
          id={inputId}
          type={type}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={Boolean(error)}
          className={cn(
            'w-full bg-transparent py-2 text-body-md text-[#1B2430] placeholder:text-[#64748B] focus:outline-none disabled:cursor-not-allowed',
            className
          )}
          {...rest}
        />
        {trailingAction && <span className="shrink-0">{trailingAction}</span>}
      </div>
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

export interface MasarTextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function MasarTextarea({
  id,
  label,
  hint,
  error,
  disabled,
  readOnly,
  rows = 4,
  className,
  containerClassName,
  ...rest
}: MasarTextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;

  return (
    <div className={cn('w-full space-y-1.5', containerClassName)}>
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-label-md font-medium text-on-surface"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={Boolean(error)}
        className={cn(
          'block w-full resize-y rounded-lg border px-3 py-2.5 text-body-md text-[#1B2430] placeholder:text-[#64748B] transition-colors duration-[120ms] focus:outline-none disabled:cursor-not-allowed',
          disabled || readOnly ? 'bg-[#F8FAFC]' : 'bg-white',
          error
            ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/15'
            : 'border-[#CBD5E1] focus:border-[#003B8E] focus:ring-2 focus:ring-[#003B8E]/15',
          disabled && 'opacity-60',
          className
        )}
        {...rest}
      />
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

export interface MasarNumericInputProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  suffix?: string;
  className?: string;
}

/**
 * Custom numeric input using text inputMode="numeric" + chamfered +/- buttons
 * to guarantee zero browser number spinners.
 */
export function MasarNumericInput({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  disabled = false,
  suffix,
  className,
}: MasarNumericInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  const clamp = (next: number): number => Math.min(max, Math.max(min, next));

  const handleTextChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^\d-]/g, '');
    if (raw === '' || raw === '-') {
      onChange(min);
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      onChange(clamp(parsed));
    }
  };

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-label-md font-medium text-on-surface"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          'flex h-11 items-center rounded-lg border px-1.5 transition-colors duration-[120ms]',
          disabled ? 'bg-[#F8FAFC] opacity-60' : 'bg-white',
          error
            ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/15'
            : 'border-[#CBD5E1] focus-within:border-[#003B8E] focus-within:ring-2 focus-within:ring-[#003B8E]/15'
        )}
      >
        <button
          type="button"
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - step))}
          aria-label="إنقاص القيمة"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F1F5F9] text-lg font-bold text-[#1B2430] transition-colors hover:bg-[#E2E8F0] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="h-4 w-4" strokeWidth={2} />
        </button>

        <div className="flex flex-1 items-center justify-center gap-1.5 px-2">
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            disabled={disabled}
            value={String(value)}
            onChange={handleTextChange}
            className="w-16 bg-transparent text-center font-mono text-base font-bold text-[#1B2430] tabular-nums focus:outline-none"
          />
          {suffix && (
            <span className="text-xs font-medium text-[#64748B]">{suffix}</span>
          )}
        </div>

        <button
          type="button"
          disabled={disabled || value >= max}
          onClick={() => onChange(clamp(value + step))}
          aria-label="زيادة القيمة"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F1F5F9] text-lg font-bold text-[#1B2430] transition-colors hover:bg-[#E2E8F0] hover:text-[#003B8E] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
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

export interface MasarSelectProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Custom Radix Popover select dropdown — no native browser select.
 */
export function MasarSelect({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  options,
  placeholder = 'اختر خياراً...',
  disabled = false,
  size = 'md',
  className,
}: MasarSelectProps) {
  const [open, setOpen] = useState(false);
  const autoId = useId();
  const triggerId = id ?? autoId;

  const selectedOption = options.find((opt) => opt.value === value);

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
        <Popover.Trigger asChild>
          <button
            id={triggerId}
            type="button"
            disabled={disabled}
            aria-expanded={open}
            className={cn(
              'flex w-full items-center justify-between gap-2 rounded-lg border text-start text-[#1B2430] transition-colors duration-[120ms] focus:outline-none',
              disabled ? 'bg-[#F8FAFC] opacity-60 cursor-not-allowed' : 'bg-white',
              error
                ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/15'
                : open
                  ? 'border-[#003B8E] ring-2 ring-[#003B8E]/15'
                  : 'border-[#CBD5E1] hover:border-[#003B8E]/60',
              size === 'sm' ? 'min-h-[36px] px-2.5 text-label-md' : 'min-h-[42px] px-3 text-body-md'
            )}
          >
            <span
              className={cn(
                'truncate',
                !selectedOption && 'text-[#64748B]'
              )}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-[120ms]',
                open && 'rotate-180'
              )}
              strokeWidth={1.6}
            />
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[180px] rounded-xl border border-[#DDE2EA] bg-white p-1.5 shadow-xl"
          >
            <div className="max-h-64 overflow-y-auto">
              {options.length === 0 ? (
                <p className="px-3 py-2 text-body-sm text-on-surface-muted">
                  لا توجد خيارات متاحة
                </p>
              ) : (
                <div role="listbox" className="space-y-0.5">
                  {options.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onClick={() => {
                          if (!opt.disabled) {
                            onChange(opt.value);
                            setOpen(false);
                          }
                        }}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 px-2.5 py-2 text-start text-body-sm masar-chamfer-xs transition-colors duration-[120ms]',
                          isSelected
                            ? 'bg-active-bg font-medium text-primary'
                            : 'text-on-surface hover:bg-surface-hover',
                          opt.disabled && 'cursor-not-allowed opacity-45'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="truncate">{opt.label}</div>
                          {opt.description && (
                            <div className="truncate text-label-sm text-on-surface-muted">
                              {opt.description}
                            </div>
                          )}
                        </div>
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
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

export interface MasarDropzoneProps {
  label?: string;
  accept?: string;
  helperText?: string;
  selectedFileName?: string | null;
  selectedFileSize?: string;
  onFileSelect: (file: File) => void;
  onClear?: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Chamfered drag-and-drop file uploader for PDF proposals, confidential blind reviews, and CSV imports.
 */
export function MasarDropzone({
  label,
  accept = '.pdf,.csv',
  helperText = 'اسحب الملف وأفلته هنا أو انقر للاختيار (PDF / CSV)',
  selectedFileName,
  selectedFileSize,
  onFileSelect,
  onClear,
  disabled = false,
  className,
}: MasarDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0];
    if (file) {
      onFileSelect(file);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
    e.target.value = '';
  };

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <span className="block text-label-md font-medium text-on-surface">
          {label}
        </span>
      )}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed px-4 py-6 text-center transition-colors duration-[120ms]',
          dragging
            ? 'border-[#003B8E] bg-[#EEF4FF]'
            : 'border-[#CBD5E1] bg-white hover:border-[#003B8E] hover:bg-[#F8FAFC]',
          disabled && 'opacity-55 cursor-not-allowed'
        )}
      >
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            disabled={disabled}
            onChange={handleChange}
            className="hidden"
          />

          {selectedFileName ? (
            <div className="flex w-full max-w-md items-center justify-between gap-3 bg-surface px-3 py-2.5 border border-border masar-chamfer-sm">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                <div className="min-w-0 text-start">
                  <p className="truncate text-body-sm font-medium text-on-surface">
                    {selectedFileName}
                  </p>
                  {selectedFileSize && (
                    <p className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {selectedFileSize}
                    </p>
                  )}
                </div>
              </div>
              {onClear && !disabled && (
                <button
                  type="button"
                  onClick={onClear}
                  aria-label="إزالة الملف"
                  className="flex h-7 w-7 shrink-0 items-center justify-center text-on-surface-muted hover:bg-surface-hover hover:text-status-full-cap masar-chamfer-xs"
                >
                  <X className="h-4 w-4" strokeWidth={1.6} />
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EEF4FF] text-[#003B8E]">
                <Upload className="h-5 w-5" strokeWidth={1.6} />
              </div>
              <p className="text-body-sm text-[#1B2430]">{helperText}</p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="mt-1 rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-1.5 text-label-md font-medium text-[#003B8E] hover:bg-[#F3F5F8] disabled:cursor-not-allowed"
              >
                اختيار ملف من الجهاز
              </button>
            </>
          )}
      </div>
    </div>
  );
}
