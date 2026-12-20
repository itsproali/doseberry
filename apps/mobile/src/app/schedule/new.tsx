import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { useActiveHousehold } from '@/features/households/active-household';
import { useMedication } from '@/features/medications/medications-api';
import { ScheduleForm } from '@/features/schedules/schedule-form';
import { useReminders } from '@/features/reminders/reminders-provider';
import { useCreateSchedule } from '@/features/schedules/schedules-api';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/form-errors';

export default function NewScheduleScreen() {
  const theme = useTheme();
  const { medicationId } = useLocalSearchParams<{ medicationId: string }>();
  const { data: medication, isPending, error } = useMedication(medicationId);
  const { isOwner } = useActiveHousehold();
  const createSchedule = useCreateSchedule(medicationId);
  const { askOnce } = useReminders();

  if (isPending) {
    return (
      <Screen underHeader>
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      </Screen>
    );
  }
  if (!medication || !isOwner) {
    return (
      <Screen underHeader>
        <EmptyState
          art="doseLog"
          title={medication ? 'Only the owner can set times' : 'Medication not found'}
          body={medication ? 'Ask the household owner to set the schedule.' : errorMessage(error)}
        />
      </Screen>
    );
  }

  return (
    <ScheduleForm
      medication={medication}
      submitLabel="Save schedule"
      onSubmit={async (values) => {
        await createSchedule.mutateAsync(values);
        router.back();
        // Last first-run step: the permission prompt, right after the first reminder exists.
        askOnce();
      }}
    />
  );
}

const styles = StyleSheet.create({ loading: { marginTop: Spacing.six } });
