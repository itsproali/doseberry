import type { OAuthCredential, OAuthSignInInput } from '@doseberry/shared';
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { config } from '@/lib/config';

/**
 * Sign in with Apple (iOS) and Google: the provider's own sheet, then its ID token goes to the
 * API, which checks it. Each returns null when the person cancels.
 */
type Credential = Omit<OAuthSignInInput, 'device'>;

/** Apple's or Google's own sheet failed (no account on the phone, no Play services…). */
export class ProviderSignInError extends Error {}

export const googleAvailable =
  Platform.OS !== 'web' &&
  !!config.googleWebClientId &&
  (Platform.OS !== 'ios' || !!config.googleIosClientId);

let googleConfigured = false;
function configureGoogle() {
  if (googleConfigured) return;
  GoogleSignin.configure({
    webClientId: config.googleWebClientId,
    iosClientId: config.googleIosClientId,
  });
  googleConfigured = true;
}

/** Sign in with Apple exists on iOS 13+ only. */
export function useAppleAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    void AppleAuthentication.isAvailableAsync().then(setAvailable, () => setAvailable(false));
  }, []);
  return available;
}

const isCancel = (err: unknown) =>
  !!err && typeof err === 'object' && 'code' in err && err.code === 'ERR_REQUEST_CANCELED';

export async function signInWithApple(): Promise<Credential | null> {
  // Apple puts SHA-256(nonce) in the token; the API hashes the raw nonce to match it.
  const nonce = `${randomUUID()}${randomUUID()}`.replace(/-/g, '');
  const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const res = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
    if (!res.identityToken) throw new ProviderSignInError('Apple returned no token');
    return {
      provider: 'apple',
      idToken: res.identityToken,
      nonce,
      authorizationCode: res.authorizationCode ?? undefined,
    };
  } catch (err) {
    if (isCancel(err)) return null;
    throw err instanceof ProviderSignInError ? err : new ProviderSignInError(String(err));
  }
}

export async function signInWithGoogle(): Promise<Credential | null> {
  configureGoogle();
  try {
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) return null;
    if (!res.data.idToken) throw new ProviderSignInError('Google returned no token');
    return { provider: 'google', idToken: res.data.idToken };
  } catch (err) {
    // A second tap while the sheet is open, or a cancel reported as an error.
    if (
      isErrorWithCode(err) &&
      (err.code === statusCodes.IN_PROGRESS || err.code === statusCodes.SIGN_IN_CANCELLED)
    ) {
      return null;
    }
    throw err instanceof ProviderSignInError ? err : new ProviderSignInError(String(err));
  }
}

/** A fresh sign-in with the given provider, to confirm something like account deletion. */
export async function confirmWithProvider(
  provider: OAuthCredential['provider'],
): Promise<OAuthCredential | null> {
  const credential = provider === 'apple' ? await signInWithApple() : await signInWithGoogle();
  return credential && { provider, idToken: credential.idToken, nonce: credential.nonce };
}

/** Forgets the Google account on this phone, so the next sign-in offers the account picker. */
export function forgetGoogleAccount() {
  if (!googleAvailable) return;
  configureGoogle();
  GoogleSignin.signOut().catch(() => {});
}
