import type { AccountExport, AuthUser, DeleteAccountInput, MeResponse } from '@doseberry/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { useSession } from '@/features/auth/session-provider';
import { analytics } from '@/lib/telemetry/analytics';

export const meKey = ['me'] as const;

/** The account, its households, and whether the server can send email. */
export function useMe() {
  const { authRequest, status } = useSession();
  return useQuery({
    queryKey: meKey,
    queryFn: () => authRequest<MeResponse>('/me'),
    enabled: status === 'signedIn',
    staleTime: 5 * 60_000,
  });
}

export function useSendVerification() {
  const { authRequest } = useSession();
  return useMutation({
    mutationFn: () => authRequest<void>('/auth/verify-email/send', { method: 'POST' }),
  });
}

export function useVerifyEmail() {
  const { authRequest, updateUser } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      authRequest<AuthUser>('/auth/verify-email', { method: 'POST', body: { code } }),
    onSuccess: (user) => {
      updateUser(user);
      analytics.track('email_verified');
      return client.invalidateQueries({ queryKey: meKey });
    },
  });
}

/**
 * Downloads the core data export and opens the share sheet, so it can be saved to Files or
 * Drive or sent anywhere. The file lives in the cache and is replaced on the next export.
 */
export function useExportData() {
  const { authRequest } = useSession();
  return useMutation({
    mutationFn: async () => {
      const data = await authRequest<AccountExport>('/me/export');
      const file = new File(Paths.cache, `doseberry-export-${data.exportedAt.slice(0, 10)}.json`);
      file.create({ overwrite: true });
      file.write(JSON.stringify(data, null, 2));
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn’t available');
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: 'Your Doseberry data',
      });
      analytics.track('data_exported');
    },
  });
}

/** Deletes the account, then signs out, which wipes this phone's cache, queue and reminders. */
export function useDeleteAccount() {
  const { authRequest, signOut } = useSession();
  return useMutation({
    mutationFn: async (body: DeleteAccountInput) => {
      await authRequest<void>('/me', { method: 'DELETE', body });
      analytics.track('account_deletion_requested');
      await analytics.flush();
    },
    onSuccess: () => signOut(),
  });
}
