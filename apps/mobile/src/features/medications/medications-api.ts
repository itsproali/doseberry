import type { CreateMedicationInput, Medication, UpdateMedicationInput } from '@doseberry/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { analytics } from '@/lib/telemetry/analytics';
import { doseKeys } from '@/features/doses/doses-api';

export const medicationKeys = {
  all: ['medications'] as const,
  list: (petId: string) => ['medications', 'list', petId] as const,
  detail: (id: string) => ['medications', 'detail', id] as const,
};

export function useMedications(petId: string | undefined) {
  const { authRequest } = useSession();
  return useQuery({
    queryKey: medicationKeys.list(petId ?? ''),
    queryFn: () => authRequest<Medication[]>(`/pets/${petId}/medications`),
    enabled: !!petId,
  });
}

export function useMedication(id: string | undefined) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useQuery({
    queryKey: medicationKeys.detail(id ?? ''),
    queryFn: () => authRequest<Medication>(`/medications/${id}`),
    enabled: !!id,
    // Show the row from a pet's list instantly while the detail loads.
    initialData: () =>
      client
        .getQueriesData<Medication[]>({ queryKey: ['medications', 'list'] })
        .flatMap(([, list]) => list ?? [])
        .find((m) => m.id === id),
  });
}

/** Caches the fresh medication and refreshes its pet's list. */
export function useStoreMedication() {
  const client = useQueryClient();
  return (medication: Medication) => {
    client.setQueryData(medicationKeys.detail(medication.id), medication);
    // Names and date ranges show on doses and reminders.
    void client.invalidateQueries({ queryKey: doseKeys.all });
    return client.invalidateQueries({ queryKey: medicationKeys.list(medication.petId) });
  };
}

export function useCreateMedication(petId: string) {
  const { authRequest } = useSession();
  const store = useStoreMedication();
  return useMutation({
    mutationFn: (input: CreateMedicationInput) =>
      authRequest<Medication>(`/pets/${petId}/medications`, { method: 'POST', body: input }),
    onSuccess: (medication) => {
      analytics.track('medication_created');
      return store(medication);
    },
  });
}

export function useUpdateMedication(id: string) {
  const { authRequest } = useSession();
  const store = useStoreMedication();
  return useMutation({
    mutationFn: (input: UpdateMedicationInput) =>
      authRequest<Medication>(`/medications/${id}`, { method: 'PATCH', body: input }),
    onSuccess: store,
  });
}

export function useArchiveMedication(medication: Medication | undefined) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!medication) return;
      await authRequest<void>(`/medications/${medication.id}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      if (!medication) return;
      client.removeQueries({ queryKey: medicationKeys.detail(medication.id) });
      void client.invalidateQueries({ queryKey: doseKeys.all });
      return client.invalidateQueries({ queryKey: medicationKeys.list(medication.petId) });
    },
  });
}
