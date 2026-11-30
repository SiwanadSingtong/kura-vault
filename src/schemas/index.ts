import type { z } from 'zod';

export type FieldErrors = Record<string, string>;

export type SchemaValidationResult<T> =
  | { ok: true; data: T; fieldErrors: FieldErrors }
  | { ok: false; fieldErrors: FieldErrors; firstError: string };

/**
 * Shared Zod validation helper returning clean field-level Thai errors.
 */
export function validateWithSchema<T>(
  schema: z.ZodType<T>,
  input: unknown
): SchemaValidationResult<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data, fieldErrors: {} };
  }

  const fieldErrors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : '_form';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  const firstError =
    parsed.error.issues[0]?.message || 'กรุณาตรวจสอบข้อมูลที่กรอกให้ถูกต้อง';

  return { ok: false, fieldErrors, firstError };
}

export * from './asset.schema';
export * from './auth.schema';
export * from './card.schema';
export * from './ledger.schema';
export * from './library.schema';
export * from './password.schema';
export * from './subscription.schema';
