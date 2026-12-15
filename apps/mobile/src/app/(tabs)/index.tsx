import { Link } from 'expo-router';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

export default function TodayScreen() {
  return (
    <Screen title="Today" subtitle="Doses due today across your household.">
      {/* TODO: due/overdue occurrences; overdue is inferred, never shown as user-confirmed. */}
      <Link href={{ pathname: '/dose/[occurrenceId]', params: { occurrenceId: 'example' } }}>
        <ThemedText type="label" themeColor="primary">Open an example dose</ThemedText>
      </Link>
    </Screen>
  );
}
