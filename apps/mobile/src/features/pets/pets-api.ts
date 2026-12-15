import type { CreatePetInput, Pet, UpdatePetInput } from '@doseberry/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { analytics } from '@/lib/telemetry/analytics';
import { doseKeys } from '@/features/doses/doses-api';

export const petKeys = {
  list: (householdId: string) => ['pets', 'list', householdId] as const,
  detail: (id: string) => ['pets', 'detail', id] as const,
};

export function usePets(householdId: string | undefined) {
  const { authRequest } = useSession();
  return useQuery({
    queryKey: petKeys.list(householdId ?? ''),
    queryFn: () => authRequest<Pet[]>(`/households/${householdId}/pets`),
    enabled: !!householdId,
  });
}

export function usePet(id: string | undefined) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useQuery({
    queryKey: petKeys.detail(id ?? ''),
    queryFn: () => authRequest<Pet>(`/pets/${id}`),
    enabled: !!id,
    // Show the row from the list instantly while the detail loads.
    initialData: () =>
      client
        .getQueriesData<Pet[]>({ queryKey: ['pets', 'list'] })
        .flatMap(([, pets]) => pets ?? [])
        .find((p) => p.id === id),
  });
}

function useInvalidatePets() {
  const client = useQueryClient();
  return (pet: Pet) => {
    client.setQueryData(petKeys.detail(pet.id), pet);
    void client.invalidateQueries({ queryKey: doseKeys.all });
    return client.invalidateQueries({ queryKey: petKeys.list(pet.householdId) });
  };
}

export function useCreatePet(householdId: string) {
  const { authRequest } = useSession();
  const invalidate = useInvalidatePets();
  return useMutation({
    mutationFn: (input: CreatePetInput) =>
      authRequest<Pet>(`/households/${householdId}/pets`, { method: 'POST', body: input }),
    onSuccess: (pet) => {
      analytics.track('pet_created', { species: pet.species });
      return invalidate(pet);
    },
  });
}

export function useUpdatePet(id: string) {
  const { authRequest } = useSession();
  const invalidate = useInvalidatePets();
  return useMutation({
    mutationFn: (input: UpdatePetInput) =>
      authRequest<Pet>(`/pets/${id}`, { method: 'PATCH', body: input }),
    onSuccess: invalidate,
  });
}

export function useArchivePet(pet: Pet | undefined) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!pet) return;
      await authRequest<void>(`/pets/${pet.id}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      if (!pet) return;
      client.removeQueries({ queryKey: petKeys.detail(pet.id) });
      void client.invalidateQueries({ queryKey: doseKeys.all });
      return client.invalidateQueries({ queryKey: petKeys.list(pet.householdId) });
    },
  });
}
