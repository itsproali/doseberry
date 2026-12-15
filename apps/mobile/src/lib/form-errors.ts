import { ApiError } from '@/lib/api-client';

type Issue = { path?: readonly PropertyKey[]; message?: string };

/** First message per top-level field, from a zod error or an API VALIDATION_FAILED response. */
export function fieldErrorsFrom(issues: readonly Issue[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = issue.path?.[0];
    if (typeof field === 'string' && !errors[field] && issue.message) errors[field] = issue.message;
  }
  return errors;
}

export function apiFieldErrors(err: unknown): Record<string, string> | null {
  if (err instanceof ApiError && err.code === 'VALIDATION_FAILED' && Array.isArray(err.details)) {
    return fieldErrorsFrom(err.details as Issue[]);
  }
  return null;
}

/** A sentence a person can act on, for errors that aren't about one field. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'FORBIDDEN') return 'Only the household owner can make this change.';
    if (err.code === 'NOT_FOUND') return 'This was removed or you no longer have access.';
    if (err.status >= 500) return 'Something went wrong on our side. Try again in a moment.';
    return err.message;
  }
  return 'Couldn’t reach Doseberry. Check your connection and try again.';
}
