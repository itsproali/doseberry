import { AUTH_ERROR_CODES } from '@doseberry/shared';

import { ApiError } from '@/lib/api-client';

/** Turns an auth failure into a message a person can act on. */
export function authErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case AUTH_ERROR_CODES.INVALID_CREDENTIALS:
        return 'Email or password is incorrect.';
      case AUTH_ERROR_CODES.EMAIL_TAKEN:
        return 'An account with this email already exists. Sign in instead.';
      case 'RATE_LIMITED':
        return 'Too many attempts. Wait a few minutes and try again.';
      case 'VALIDATION_FAILED':
        return 'Check the highlighted fields.';
      default:
        return 'Something went wrong on our side. Please try again.';
    }
  }
  // fetch rejects with a TypeError when the server can't be reached.
  return "Can't reach Doseberry. Check your connection and try again.";
}
