import {
  type CreateInvitationInput,
  type CreatedInvitation,
  type HouseholdSummary,
  type Invitation,
  type InvitationPreview,
  inviteWebUrl,
} from '@doseberry/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { Share } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { apiRequest } from '@/lib/api-client';
import { config } from '@/lib/config';
import { analytics } from '@/lib/telemetry/analytics';

import { householdKeys } from './households-api';

export const invitationKeys = {
  list: (householdId: string) => ['invitations', householdId] as const,
  preview: (token: string) => ['invitations', 'preview', token] as const,
};

export function useInvitations(householdId: string | undefined, enabled: boolean) {
  const { authRequest } = useSession();
  return useQuery({
    queryKey: invitationKeys.list(householdId ?? ''),
    queryFn: () => authRequest<Invitation[]>(`/households/${householdId}/invitations`),
    enabled: enabled && !!householdId,
  });
}

/**
 * Creates a single-use link. With an email, the server emails it; otherwise the share sheet
 * opens. The token is never shown again.
 */
export function useCreateInvitation(household: HouseholdSummary | undefined) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateInvitationInput = {}) => {
      if (!household) throw new Error('No household');
      const invite = await authRequest<CreatedInvitation>(
        `/households/${household.id}/invitations`,
        { method: 'POST', body: input },
      );
      analytics.track('caregiver_invite_sent', { channel: input?.email ? 'email' : 'link' });
      if (!invite.emailed) {
        await Share.share({
          message: `Join “${household.name}” on Doseberry to help with our pets’ medication: ${inviteWebUrl(invite.token, config.webUrl)}`,
        });
      }
      return invite;
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: invitationKeys.list(household?.id ?? '') }),
  });
}

export function useRevokeInvitation(householdId: string) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => authRequest<void>(`/invitations/${id}`, { method: 'DELETE' }),
    onSettled: () => client.invalidateQueries({ queryKey: invitationKeys.list(householdId) }),
  });
}

/** Owner removes a caregiver, or a caregiver removes themselves (leave). */
export function useRemoveMember(householdId: string) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      authRequest<void>(`/households/${householdId}/members/${userId}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: householdKeys.all }),
  });
}

/** What an invite is for. Works signed out, so the invitee knows what they're joining. */
export function useInvitePreview(token: string | undefined) {
  return useQuery({
    queryKey: invitationKeys.preview(token ?? ''),
    queryFn: () =>
      apiRequest<InvitationPreview>('/invitations/preview', { method: 'POST', body: { token } }),
    enabled: !!token,
    retry: false,
  });
}

export function useAcceptInvite() {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      authRequest<HouseholdSummary>('/invitations/accept', { method: 'POST', body: { token } }),
    onSuccess: () => {
      analytics.track('caregiver_invite_accepted');
      return client.invalidateQueries({ queryKey: householdKeys.all });
    },
  });
}

/** An invite opened while signed out, picked up again after signing in. */
const PENDING_KEY = 'doseberry.pendingInvite';
export const pendingInvite = {
  save: (token: string) => SecureStore.setItemAsync(PENDING_KEY, token).catch(() => {}),
  take: async () => {
    const token = await SecureStore.getItemAsync(PENDING_KEY).catch(() => null);
    if (token) await SecureStore.deleteItemAsync(PENDING_KEY).catch(() => {});
    return token;
  },
};
