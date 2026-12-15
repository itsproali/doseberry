import {
  DEFAULT_HOUSEHOLD_NAME,
  type HouseholdDetail,
  type HouseholdSummary,
  type UpdateHouseholdInput,
} from '@doseberry/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';

export const householdKeys = {
  all: ['households'] as const,
  detail: (id: string) => ['households', id] as const,
};

export function useHouseholds(enabled = true) {
  const { authRequest } = useSession();
  return useQuery({
    queryKey: householdKeys.all,
    enabled,
    queryFn: async () => {
      const list = await authRequest<HouseholdSummary[]>('/households');
      // Accounts made before households existed get one on first use.
      if (list.length > 0) return list;
      const created = await authRequest<HouseholdSummary>('/households', {
        method: 'POST',
        body: { name: DEFAULT_HOUSEHOLD_NAME },
      });
      return [created];
    },
  });
}

export function useHouseholdDetail(id: string | undefined) {
  const { authRequest } = useSession();
  return useQuery({
    queryKey: householdKeys.detail(id ?? ''),
    queryFn: () => authRequest<HouseholdDetail>(`/households/${id}`),
    enabled: !!id,
  });
}

export function useRenameHousehold(id: string) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateHouseholdInput) =>
      authRequest<HouseholdSummary>(`/households/${id}`, { method: 'PATCH', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: householdKeys.all }),
  });
}
