import { ACCOUNT_ERROR_CODES, AUTH_ERROR_CODES } from '@doseberry/shared';

import { ApiError } from '@/lib/api-client';

import { ProviderSignInError } from './social-sign-in';

/** Turns an auth failure into a message a person can act on. */
export function authErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case AUTH_ERROR_CODES.INVALID_CREDENTIALS:
        return 'Email or password is incorrect.';
      case AUTH_ERROR_CODES.EMAIL_TAKEN:
        return 'An account with this email already exists. Sign in instead.';
      case AUTH_ERROR_CODES.OAUTH_INVALID:
        return 'Sign-in didn’t work. Try again.';
      case AUTH_ERROR_CODES.OAUTH_EMAIL_REQUIRED:
        return 'Share your email to create an account.';
      case AUTH_ERROR_CODES.OAUTH_UNAVAILABLE:
        return 'This sign-in option isn’t available yet.';
      case ACCOUNT_ERROR_CODES.CODE_INVALID:
        return 'That code is wrong or has expired.';
      case ACCOUNT_ERROR_CODES.CODE_COOLDOWN:
        return 'A code was just sent. Wait a minute.';
      case ACCOUNT_ERROR_CODES.EMAIL_UNAVAILABLE:
        return 'Email isn’t available yet. Try again later.';
      case ACCOUNT_ERROR_CODES.PASSWORD_INCORRECT:
        return 'Password is incorrect.';
      case 'RATE_LIMITED':
        return 'Too many attempts. Wait a few minutes and try again.';
      case 'VALIDATION_FAILED':
        return 'Check the highlighted fields.';
      default:
        return 'Something went wrong on our side. Please try again.';
    }
  }
  if (err instanceof ProviderSignInError) return 'Sign-in didn’t work. Try again.';
  // fetch rejects with a TypeError when the server can't be reached.
  return "Can't reach Doseberry. Check your connection and try again.";
}
