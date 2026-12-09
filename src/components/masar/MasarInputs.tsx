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
  required?: boolean;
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
  required,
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
          {required && (
            <span className="ms-1 font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div
        className={cn(
          'p-px masar-chamfer-sm transition-colors duration-[120ms]',
          error
            ? 'bg-[#B91C1C]'
            : 'bg-[#D4D8DF] focus-within:bg-[#003B8E]',
          disabled && 'opacity-60'
        )}
      >
        <div
          className={cn(
            'flex min-h-[42px] items-center gap-2 px-3.5 py-2 masar-chamfer-sm',
            disabled || readOnly ? 'bg-[#F8FAFC]' : 'bg-[#FFFFFF]'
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
            required={required}
            aria-required={required || undefined}
            aria-invalid={Boolean(error)}
            className={cn(
              'w-full bg-transparent text-body-md text-[#1B2430] placeholder:text-[#64748B] focus:outline-none disabled:cursor-not-allowed',
              className
            )}
            {...rest}
          />
          {trailingAction && <span className="shrink-0">{trailingAction}</span>}
        </div>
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
  required?: boolean;
}

export function MasarTextarea({
  id,
  label,
  hint,
  error,
  disabled,
  readOnly,
  required,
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
          {required && (
            <span className="ms-1 font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div
        className={cn(
          'p-px masar-chamfer-sm transition-colors duration-[120ms]',
          error
            ? 'bg-[#B91C1C]'
            : 'bg-[#D4D8DF] focus-within:bg-[#003B8E]',
          disabled && 'opacity-60'
        )}
      >
        <div
          className={cn(
            'masar-chamfer-sm px-3.5 py-2.5',
            disabled || readOnly ? 'bg-[#F8FAFC]' : 'bg-[#FFFFFF]'
          )}
        >
          <textarea
            id={textareaId}
            rows={rows}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            aria-required={required || undefined}
            aria-invalid={Boolean(error)}
            className={cn(
              'block w-full resize-y bg-transparent text-body-md text-[#1B2430] placeholder:text-[#64748B] focus:outline-none disabled:cursor-not-allowed',
              className
            )}
            {...rest}
          />
        </div>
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
  required?: boolean;
  suffix?: string;
  className?: string;
}

/**
 * Custom numeric input using text inputMode="numeric" + chamfered frame
 * to guarantee zero browser number spinners and 16px bold tabular numbers.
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
  required = false,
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
          {required && (
            <span className="ms-1 font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div
        className={cn(
          'p-px masar-chamfer-sm transition-colors duration-[120ms]',
          error
            ? 'bg-[#B91C1C]'
            : 'bg-[#D4D8DF] focus-within:bg-[#003B8E]',
          disabled && 'opacity-60'
        )}
      >
        <div
          className={cn(
            'flex h-11 items-center px-1.5 masar-chamfer-sm',
            disabled ? 'bg-[#F8FAFC]' : 'bg-[#FFFFFF]'
          )}
        >
          <button
            type="button"
            disabled={disabled || value <= min}
            onClick={() => onChange(clamp(value - step))}
            aria-label="إنقاص القيمة"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-[#F1F5F9] text-lg font-bold text-[#1B2430] transition-colors hover:bg-[#E2E8F0] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-4 w-4" strokeWidth={2} />
          </button>

          <div className="flex flex-1 items-center justify-center gap-1.5 px-2">
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              disabled={disabled}
              required={required}
              aria-required={required || undefined}
              aria-invalid={Boolean(error)}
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
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-[#F1F5F9] text-lg font-bold text-[#1B2430] transition-colors hover:bg-[#E2E8F0] hover:text-[#003B8E] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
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
  required?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Custom Radix Popover chamfered select dropdown — zero native browser select.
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
  required = false,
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
                'flex w-full items-center justify-between gap-2 text-start text-[#1B2430] masar-chamfer-sm transition-colors duration-[120ms] focus:outline-none',
                disabled ? 'bg-[#F8FAFC] cursor-not-allowed' : 'bg-[#FFFFFF]',
                size === 'sm' ? 'min-h-[38px] px-3 text-label-md' : 'min-h-[42px] px-3.5 text-body-md'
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
          </div>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[200px] popover-shadow focus:outline-none"
          >
            <div className="bg-[#D4D8DF] p-px masar-chamfer-md">
              <div className="max-h-64 overflow-y-auto bg-[#FFFFFF] p-1.5 masar-chamfer-md">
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
                            'flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-body-sm masar-chamfer-sm transition-colors duration-[120ms]',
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
  allowedTypes?: string[];
  maxSizeMB?: number;
  helperText?: string;
  error?: string;
  required?: boolean;
  selectedFileName?: string | null;
  selectedFileSize?: string;
  onFileSelect: (file: File) => void;
  onClear?: () => void;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Chamfered double-wrapper drag-and-drop file uploader with pure white surface.
 */
export function MasarDropzone({
  label,
  accept = '.pdf,.csv',
  allowedTypes,
  maxSizeMB = 20,
  helperText,
  error,
  required = false,
  selectedFileName,
  selectedFileSize,
  onFileSelect,
  onClear,
  disabled = false,
  compact = false,
  className,
}: MasarDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const effectiveAccept = allowedTypes && allowedTypes.length > 0 ? allowedTypes.join(',') : accept;
  const normalizedAccepts = effectiveAccept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const hasPdf = normalizedAccepts.some((t) => t.includes('pdf'));
  const hasCsv = normalizedAccepts.some((t) => t.includes('csv'));
  const typeLabel = hasPdf && !hasCsv ? 'PDF' : hasCsv && !hasPdf ? 'CSV' : 'PDF أو CSV';
  const resolvedHelper =
    helperText ??
    `اسحب الملف وأفلته هنا أو انقر للاختيار (${typeLabel} · بحد أقصى ${maxSizeMB} ميجابايت)`;
  const buttonLabel = `اختيار ملف ${typeLabel}`;
  const displayError = error ?? localError;

  const validateAndSelect = (file: File) => {
    setLocalError(null);
    if (file.size > maxSizeMB * 1024 * 1024) {
      setLocalError(`حجم الملف يتجاوز الحد الأقصى المسموح (${maxSizeMB} ميجابايت).`);
      return;
    }
    if (normalizedAccepts.length > 0) {
      const ext = file.name.includes('.') ? `.${file.name.split('.').pop()?.toLowerCase()}` : '';
      const mime = file.type.toLowerCase();
      const matches = normalizedAccepts.some(
        (rule) => rule === ext || (mime && rule === mime) || (rule.endsWith('/*') && mime.startsWith(rule.slice(0, -1)))
      );
      if (!matches) {
        setLocalError(`صيغة الملف غير مدعومة. الصيغ المسموحة: ${typeLabel}.`);
        return;
      }
    }
    onFileSelect(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0];
    if (file) {
      validateAndSelect(file);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndSelect(file);
    }
    e.target.value = '';
  };

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <span className="block text-label-md font-medium text-on-surface">
          {label}
          {required && (
            <span className="ms-1 font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
          )}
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
          'p-px masar-chamfer-md transition-colors duration-[120ms]',
          displayError
            ? 'bg-[#B91C1C]'
            : dragging
              ? 'bg-[#003B8E]'
              : 'bg-[#D4D8DF] hover:bg-[#003B8E]/60',
          disabled && 'opacity-55 cursor-not-allowed'
        )}
      >
        <div
          className={cn(
            'bg-[#FFFFFF] masar-chamfer-md',
            compact ? 'p-3' : 'p-4'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept={effectiveAccept}
            disabled={disabled}
            aria-invalid={Boolean(displayError) || undefined}
            onChange={handleChange}
            className="hidden"
          />

          <div
            className={cn(
              'border border-dashed transition-colors duration-[120ms]',
              dragging ? 'border-[#003B8E] bg-[#EEF4FF]/40' : 'border-[#CBD5E1] bg-[#FFFFFF]',
              compact
                ? 'flex min-h-[72px] flex-wrap items-center justify-between gap-3 px-4 py-2.5'
                : 'flex flex-col items-center justify-center gap-2 px-4 py-5 text-center'
            )}
          >
            {selectedFileName ? (
              <div className="flex w-full items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[#003B8E]" strokeWidth={1.6} />
                  <div className="min-w-0 text-start">
                    <p className="truncate text-body-sm font-medium text-[#1B2430]">
                      {selectedFileName}
                    </p>
                    {selectedFileSize && (
                      <p className="font-mono text-mono-sm text-[#54647B] tabular-nums">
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
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] text-[#54647B] hover:bg-[#F3F5F8] hover:text-[#991B1B]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                )}
              </div>
            ) : compact ? (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-[#EEF4FF] text-[#003B8E]">
                    <Upload className="h-4 w-4" strokeWidth={1.6} />
                  </div>
                  <p className="text-body-sm text-[#1B2430]">{resolvedHelper}</p>
                </div>
                <span className="inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm shrink-0">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => inputRef.current?.click()}
                    className="bg-[#FFFFFF] px-3.5 py-2 text-label-md font-medium text-[#003B8E] masar-chamfer-sm hover:bg-[#F3F5F8] disabled:cursor-not-allowed"
                  >
                    {buttonLabel}
                  </button>
                </span>
              </>
            ) : (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-[3px] bg-[#EEF4FF] text-[#003B8E]">
                  <Upload className="h-5 w-5" strokeWidth={1.6} />
                </div>
                <p className="text-body-sm text-[#1B2430]">{resolvedHelper}</p>
                <span className="mt-1 inline-flex bg-[#D4D8DF] p-px masar-chamfer-sm">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => inputRef.current?.click()}
                    className="bg-[#FFFFFF] px-3.5 py-2 text-label-md font-medium text-[#003B8E] masar-chamfer-sm hover:bg-[#F3F5F8] disabled:cursor-not-allowed"
                  >
                    {buttonLabel}
                  </button>
                </span>
              </>
            )}
          </div>
        </div>
      </div>
      {displayError && (
        <p role="alert" className="text-label-sm font-medium text-status-full-cap">
          {displayError}
        </p>
      )}
    </div>
  );
}
