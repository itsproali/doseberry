import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';

export default function DoseScreen() {
  const { occurrenceId } = useLocalSearchParams<{ occurrenceId: string }>();
  // TODO: show current status; record Given/Skip with an idempotency key. Never log silently.
  return <Screen title="Dose" subtitle={`occurrence: ${occurrenceId}`} />;
}
