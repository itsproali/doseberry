import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { usePetHistory } from '@/features/doses/doses-api';
import { HistoryList } from '@/features/doses/history-list';
import { usePet } from '@/features/pets/pets-api';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/form-errors';
import { useTrackOnFocus } from '@/lib/telemetry/use-track-on-focus';

/** One pet's dose timeline. */
export default function PetHistoryScreen() {
  useTrackOnFocus('history_viewed', { scope: 'pet' });
  const theme = useTheme();
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const { data: pet } = usePet(petId);
  const history = usePetHistory(petId);
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <>
      <Stack.Screen options={{ title: pet ? `${pet.name}’s doses` : 'Doses' }} />
      <Screen underHeader>
        {history.isPending ? (
          <ActivityIndicator color={theme.primary} style={styles.loading} />
        ) : history.error && items.length === 0 ? (
          <FormError message={errorMessage(history.error)} />
        ) : items.length === 0 ? (
          <EmptyState
            art="doseLog"
            title="No doses yet"
            body="Given and skipped doses show here."
          />
        ) : (
          <>
            <HistoryList items={items} showPet={false} />
            {history.hasNextPage ? (
              <Button
                variant="ghost"
                title="Show older"
                loading={history.isFetchingNextPage}
                onPress={() => void history.fetchNextPage()}
              />
            ) : null}
          </>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({ loading: { marginTop: Spacing.six } });
