import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    fieldErrors?: Record<string, string>;
  };
}

export class MasarApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message);
    this.name = 'MasarApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function extractArabicErrorMessage(err: unknown, fallback = 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً.'): string {
  if (err instanceof MasarApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Maps server-side Arabic `fieldErrors` directly onto React Hook Form fields
 * and surfaces any global conflict/business error (409 / 410 / 403 / 401).
 */
export function applyApiErrorsToForm<TFieldValues extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<TFieldValues>,
  setGlobalError?: (msg: string | null) => void,
  fieldAliasMap?: Record<string, FieldPath<TFieldValues>>
): string {
  const message = extractArabicErrorMessage(err);
  if (err instanceof MasarApiError) {
    const entries = Object.entries(err.fieldErrors);
    for (const [key, fieldMsg] of entries) {
      if (key === '_form') continue;
      const mapped = fieldAliasMap?.[key] ?? (key as FieldPath<TFieldValues>);
      setError(mapped, { type: 'server', message: fieldMsg });
    }
  }
  setGlobalError?.(message);
  return message;
}
