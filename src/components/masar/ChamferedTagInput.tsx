import * as React from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ChamferedTagInputProps {
  id?: string;
  label?: string;
  required?: boolean;
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  helperText?: string;
  error?: string;
  minTags?: number;
  maxTags?: number;
  disabled?: boolean;
  className?: string;
}

function normalizeArabicTag(raw: string): string {
  return raw
    .trim()
    .replace(/\u0640/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function ChamferedTagInput({
  id,
  label,
  required = false,
  value,
  onChange,
  placeholder = 'اكتب الكلمة المفتاحية ثم اضغط Enter أو + إضافة',
  helperText,
  error,
  minTags,
  maxTags,
  disabled = false,
  className,
}: ChamferedTagInputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const [draft, setDraft] = React.useState('');

  const addTag = React.useCallback(
    (rawInput: string) => {
      if (disabled) return;
      const parts = rawInput
        .split(/[,،\n]+/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length === 0) return;

      const existingNorms = new Set(value.map(normalizeArabicTag));
      const next = [...value];

      for (const part of parts) {
        if (maxTags !== undefined && next.length >= maxTags) break;
        const norm = normalizeArabicTag(part);
        if (!norm || existingNorms.has(norm)) continue;
        existingNorms.add(norm);
        next.push(part);
      }

      if (next.length !== value.length) {
        onChange(next);
      }
      setDraft('');
    },
    [disabled, maxTags, onChange, value]
  );

  const removeTag = React.useCallback(
    (idx: number) => {
      if (disabled) return;
      onChange(value.filter((_, i) => i !== idx));
    },
    [disabled, onChange, value]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
      e.preventDefault();
      e.stopPropagation();
      if (draft.trim()) {
        addTag(draft);
      }
      return;
    }
    if (e.key === 'Backspace' && draft === '' && value.length > 0) {
      e.preventDefault();
      removeTag(value.length - 1);
    }
  };

  const atMax = maxTags !== undefined && value.length >= maxTags;

  return (
    <div className={cn('space-y-1.5', className)} data-tag-input="true">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
            className="block text-[12px] font-semibold tracking-wide text-on-surface"
          >
            {label}
            {required && (
              <span className="ms-1 font-bold text-[#B91C1C]" aria-hidden="true">
                *
              </span>
            )}
          </label>
          {(minTags !== undefined || maxTags !== undefined) && (
            <span className="text-[11px] font-medium tabular-nums text-on-surface-muted">
              {maxTags !== undefined
                ? `${value.length} / ${maxTags}`
                : `${value.length} (الحد الأدنى ${minTags})`}
            </span>
          )}
        </div>
      )}

      <div
        className={cn(
          'rounded-[4px] border bg-surface p-2 transition-colors',
          error
            ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]/30'
            : 'border-divider focus-within:border-navy-primary focus-within:ring-1 focus-within:ring-navy-primary/25',
          disabled && 'cursor-not-allowed opacity-60'
        )}
      >
        {value.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {value.map((tag, idx) => (
              <span
                key={`${tag}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-divider bg-surface-muted px-2 py-0.5 text-[12px] font-semibold text-on-surface"
              >
                <span>{tag}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => removeTag(idx)}
                    aria-label={`إزالة ${tag}`}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-[2px] text-on-surface-muted hover:bg-surface hover:text-[#B91C1C]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            id={inputId}
            type="text"
            value={draft}
            disabled={disabled || atMax}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={atMax ? 'تم الوصول للحد الأقصى للكلمات المفتاحية' : placeholder}
            aria-required={required || undefined}
            aria-invalid={Boolean(error) || undefined}
            data-tag-input="true"
            className="min-w-0 flex-1 bg-transparent px-1 py-1 text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none disabled:cursor-not-allowed"
          />
          <button
            type="button"
            disabled={disabled || atMax || draft.trim().length === 0}
            onClick={() => addTag(draft)}
            className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-divider bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-navy-primary transition-colors hover:border-navy-primary hover:bg-navy-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة</span>
          </button>
        </div>
      </div>

      {error ? (
        <p className="text-[11px] font-medium text-[#B91C1C]">{error}</p>
      ) : helperText ? (
        <p className="text-[11px] text-on-surface-muted">{helperText}</p>
      ) : null}
    </div>
  );
}
