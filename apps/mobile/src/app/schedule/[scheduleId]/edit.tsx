import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { useMedication } from '@/features/medications/medications-api';
import { ScheduleForm } from '@/features/schedules/schedule-form';
import { useSchedule, useUpdateSchedule } from '@/features/schedules/schedules-api';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/form-errors';

export default function EditScheduleScreen() {
  const theme = useTheme();
  const { scheduleId } = useLocalSearchParams<{ scheduleId: string }>();
  const schedule = useSchedule(scheduleId);
  const medication = useMedication(schedule.data?.medicationId);
  const updateSchedule = useUpdateSchedule(scheduleId);

  if (schedule.isPending || (schedule.data && medication.isPending)) {
    return (
      <Screen underHeader>
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      </Screen>
    );
  }
  if (!schedule.data || !medication.data || !schedule.data.active) {
    return (
      <Screen underHeader>
        <EmptyState
          art="doseLog"
          title="Schedule not found"
          body={
            schedule.data && !schedule.data.active
              ? 'This schedule was replaced or turned off.'
              : errorMessage(schedule.error ?? medication.error)
          }
        />
      </Screen>
    );
  }

  return (
    <ScheduleForm
      medication={medication.data}
      initial={schedule.data}
      submitLabel="Save changes"
      onSubmit={async (values) => {
        // A cleared end date must be sent as null, or the PATCH keeps the old one.
        await updateSchedule.mutateAsync({ ...values, endDate: values.endDate ?? null });
        router.back();
      }}
    />
  );
}

const styles = StyleSheet.create({ loading: { marginTop: Spacing.six } });
