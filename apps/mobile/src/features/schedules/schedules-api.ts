import type { CreateScheduleInput, Schedule, UpdateScheduleInput } from '@doseberry/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { analytics } from '@/lib/telemetry/analytics';
import { doseKeys } from '@/features/doses/doses-api';
import { medicationKeys } from '@/features/medications/medications-api';

export const scheduleKeys = {
  detail: (id: string) => ['schedules', 'detail', id] as const,
};

export function useSchedule(id: string | undefined) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  return useQuery({
    queryKey: scheduleKeys.detail(id ?? ''),
    queryFn: () => authRequest<Schedule>(`/schedules/${id}`),
    enabled: !!id,
    // Schedules travel inside their medication, so it's usually cached already.
    initialData: () =>
      client
        .getQueriesData<unknown>({ queryKey: medicationKeys.all })
        .flatMap(([, data]) => (Array.isArray(data) ? data : data ? [data] : []))
        .flatMap((m: { schedules?: Schedule[] }) => m.schedules ?? [])
        .find((s) => s.id === id),
  });
}

/**
 * Schedules are shown inside medications, and decide which doses are due (and so which
 * reminders this phone schedules): refresh both after a change.
 */
function useRefreshMedications() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: medicationKeys.all }),
      client.invalidateQueries({ queryKey: doseKeys.all }),
    ]);
}

export function useCreateSchedule(medicationId: string) {
  const { authRequest } = useSession();
  const refresh = useRefreshMedications();
  return useMutation({
    mutationFn: (input: CreateScheduleInput) =>
      authRequest<Schedule>(`/medications/${medicationId}/schedules`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (schedule) => {
      analytics.track('schedule_created', {
        recurrence: schedule.recurrence.kind,
        times_per_day: schedule.times.length,
      });
      return refresh();
    },
  });
}

/** Saves a new version; the old id stops being active, so the result has a new id. */
export function useUpdateSchedule(id: string) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  const refresh = useRefreshMedications();
  return useMutation({
    mutationFn: (input: UpdateScheduleInput) =>
      authRequest<Schedule>(`/schedules/${id}`, { method: 'PATCH', body: input }),
    onSuccess: (schedule) => {
      client.setQueryData(scheduleKeys.detail(schedule.id), schedule);
      void client.invalidateQueries({ queryKey: scheduleKeys.detail(id) });
      return refresh();
    },
  });
}

export function useDeleteSchedule(id: string) {
  const { authRequest } = useSession();
  const client = useQueryClient();
  const refresh = useRefreshMedications();
  return useMutation({
    mutationFn: () => authRequest<void>(`/schedules/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      client.removeQueries({ queryKey: scheduleKeys.detail(id) });
      return refresh();
    },
  });
}
