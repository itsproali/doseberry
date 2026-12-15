import { Link } from 'expo-router';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function PetsScreen() {
  return (
    <Screen title="Pets" subtitle="Pet profiles and their medications.">
      {/* TODO: list pets from GET /v1/pets */}
      <Link href={{ pathname: '/pet/[petId]', params: { petId: 'example' } }}>
        <ThemedText type="label" themeColor="primary">Open an example pet</ThemedText>
      </Link>
    </Screen>
  );
}
