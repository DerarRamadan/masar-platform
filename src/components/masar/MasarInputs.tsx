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
          'p-px masar-chamfer-sm transition-colors duration-[120ms]',
          error
            ? 'bg-status-full-cap error-halo'
            : 'bg-input-border focus-within:bg-primary focus-within:focus-halo',
          disabled && 'opacity-55'
        )}
      >
        <div
          className={cn(
            'flex min-h-[42px] items-center gap-2 bg-input-bg px-3 masar-chamfer-sm transition-colors duration-[120ms] focus-within:bg-input-bg-focus',
            readOnly && 'bg-surface-subtle'
          )}
        >
          {leadingIcon && (
            <span className="shrink-0 text-on-surface-muted">{leadingIcon}</span>
          )}
          <input
            id={inputId}
            type={type}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={Boolean(error)}
            className={cn(
              'w-full bg-transparent py-2 text-body-md text-on-surface placeholder:text-placeholder focus:outline-none disabled:cursor-not-allowed',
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
      <div
        className={cn(
          'p-px masar-chamfer-sm transition-colors duration-[120ms]',
          error
            ? 'bg-status-full-cap error-halo'
            : 'bg-input-border focus-within:bg-primary focus-within:focus-halo',
          disabled && 'opacity-55'
        )}
      >
        <textarea
          id={textareaId}
          rows={rows}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={Boolean(error)}
          className={cn(
            'block w-full resize-y bg-input-bg px-3 py-2.5 text-body-md text-on-surface placeholder:text-placeholder masar-chamfer-sm transition-colors duration-[120ms] focus:bg-input-bg-focus focus:outline-none disabled:cursor-not-allowed',
            readOnly && 'bg-surface-subtle',
            className
          )}
          {...rest}
        />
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
          'p-px masar-chamfer-sm transition-colors duration-[120ms]',
          error
            ? 'bg-status-full-cap error-halo'
            : 'bg-input-border focus-within:bg-primary focus-within:focus-halo',
          disabled && 'opacity-55'
        )}
      >
        <div className="flex min-h-[42px] items-center bg-input-bg px-1.5 masar-chamfer-sm">
          <button
            type="button"
            disabled={disabled || value <= min}
            onClick={() => onChange(clamp(value - step))}
            aria-label="إنقاص القيمة"
            className="flex h-8 w-8 shrink-0 items-center justify-center bg-surface text-on-surface masar-chamfer-xs transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>

          <div className="flex flex-1 items-center justify-center gap-1.5 px-2">
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              disabled={disabled}
              value={String(value)}
              onChange={handleTextChange}
              className="w-16 bg-transparent text-center font-mono text-mono-md font-semibold text-on-surface tabular-nums focus:outline-none"
            />
            {suffix && (
              <span className="text-label-sm text-on-surface-muted">{suffix}</span>
            )}
          </div>

          <button
            type="button"
            disabled={disabled || value >= max}
            onClick={() => onChange(clamp(value + step))}
            aria-label="زيادة القيمة"
            className="flex h-8 w-8 shrink-0 items-center justify-center bg-surface text-on-surface masar-chamfer-xs transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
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
                'flex w-full items-center justify-between gap-2 bg-input-bg text-start text-on-surface masar-chamfer-sm transition-colors duration-[120ms] focus:outline-none',
                open && 'bg-input-bg-focus',
                size === 'sm' ? 'min-h-[36px] px-2.5 text-label-md' : 'min-h-[42px] px-3 text-body-md',
                disabled && 'cursor-not-allowed'
              )}
            >
              <span
                className={cn(
                  'truncate',
                  !selectedOption && 'text-placeholder'
                )}
              >
                {selectedOption ? selectedOption.label : placeholder}
              </span>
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
            className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[180px] bg-border p-px masar-chamfer-md popover-shadow"
          >
            <div className="max-h-64 overflow-y-auto bg-surface p-1.5 masar-chamfer-md">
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
          'p-px masar-chamfer-md transition-colors duration-[120ms]',
          dragging ? 'bg-primary' : 'bg-input-border hover:bg-primary/50',
          disabled && 'opacity-55'
        )}
      >
        <div
          className={cn(
            'flex flex-col items-center justify-center gap-2 bg-input-bg/70 px-4 py-6 text-center masar-chamfer-md transition-colors duration-[120ms]',
            dragging && 'bg-active-bg'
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
              <div className="flex h-10 w-10 items-center justify-center bg-surface text-primary masar-chamfer-sm">
                <Upload className="h-5 w-5" strokeWidth={1.6} />
              </div>
              <p className="text-body-sm text-on-surface">{helperText}</p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="mt-1 bg-surface px-3.5 py-1.5 text-label-md font-medium text-primary border border-input-border masar-chamfer-xs hover:bg-surface-hover disabled:cursor-not-allowed"
              >
                اختيار ملف من الجهاز
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
