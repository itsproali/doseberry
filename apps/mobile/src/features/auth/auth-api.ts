import type {
  AuthResponse,
  ForgotPasswordInput,
  LoginInput,
  OAuthSignInInput,
  RegisterInput,
  ResetPasswordInput,
} from '@doseberry/shared';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { apiRequest } from '@/lib/api-client';

const device = {
  platform: Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web',
  model: Device.modelName ?? undefined,
} as const;

type Credentials = Pick<LoginInput, 'email' | 'password'>;

export function register(credentials: Credentials): Promise<AuthResponse> {
  const body: RegisterInput = { ...credentials, device };
  return apiRequest('/auth/register', { method: 'POST', body });
}

export function login(credentials: Credentials): Promise<AuthResponse> {
  const body: LoginInput = { ...credentials, device };
  return apiRequest('/auth/login', { method: 'POST', body });
}

/** Sign in with Apple/Google. Creates the account on first use. */
export function oauthSignIn(
  credential: Omit<OAuthSignInInput, 'device'>,
): Promise<AuthResponse & { created?: boolean }> {
  const body: OAuthSignInInput = { ...credential, device };
  return apiRequest('/auth/oauth', { method: 'POST', body });
}

export function refresh(refreshToken: string, signal?: AbortSignal): Promise<AuthResponse> {
  return apiRequest('/auth/refresh', { method: 'POST', body: { refreshToken }, signal });
}

export function logout(refreshToken: string): Promise<void> {
  return apiRequest('/auth/logout', { method: 'POST', body: { refreshToken } });
}

/** Emails a reset code if the account exists; answers the same either way. */
export function forgotPassword(body: ForgotPasswordInput): Promise<void> {
  return apiRequest('/auth/password/forgot', { method: 'POST', body });
}

export function resetPassword(body: ResetPasswordInput): Promise<AuthResponse> {
  return apiRequest('/auth/password/reset', { method: 'POST', body });
}
