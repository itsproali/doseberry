import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';

export default function PetScreen() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  // TODO: pet profile, medications and schedules.
  return <Screen title="Pet" subtitle={`id: ${petId}`} />;
}
