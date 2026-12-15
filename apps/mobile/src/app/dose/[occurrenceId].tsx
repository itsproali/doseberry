import { useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function DoseScreen() {
  const { occurrenceId } = useLocalSearchParams<{ occurrenceId: string }>();
  // M6: show current status; record Given/Skip with an idempotency key. Never log silently.
  return (
    <Screen underHeader>
      <EmptyState art="doseLog" title="Dose not found" body={`No dose matches ${occurrenceId}.`} />
    </Screen>
  );
}
