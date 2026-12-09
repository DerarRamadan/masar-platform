import type { ZodType } from 'zod';
import { formatZodErrorToArabic } from '../../src/domain/validation';

export class MasarHttpError extends Error {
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
    this.name = 'MasarHttpError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }

  toEnvelope() {
    return {
      error: {
        code: this.code,
        message: this.message,
        fieldErrors: this.fieldErrors,
      },
    };
  }
}

export function parseBodyOrThrow<T>(schema: ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodErrorToArabic(parsed.error);
    throw new MasarHttpError(400, formatted.code, formatted.message, formatted.fieldErrors);
  }
  return parsed.data;
}
