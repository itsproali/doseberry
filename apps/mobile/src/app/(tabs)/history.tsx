import { ActivityIndicator, RefreshControl, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { useHouseholdHistory } from '@/features/doses/doses-api';
import { HistoryList } from '@/features/doses/history-list';
import { useActiveHousehold } from '@/features/households/active-household';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/form-errors';
import { useTrackOnFocus } from '@/lib/telemetry/use-track-on-focus';

export default function HistoryScreen() {
  useTrackOnFocus('history_viewed', { scope: 'household' });
  const theme = useTheme();
  const { household } = useActiveHousehold();
  const history = useHouseholdHistory(household?.id);
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Screen
      title="History"
      refreshControl={
        <RefreshControl
          refreshing={history.isRefetching && !history.isFetchingNextPage}
          onRefresh={() => void history.refetch()}
          colors={[theme.primary]}
          tintColor={theme.primary}
        />
      }>
      {history.isPending ? (
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      ) : history.error && items.length === 0 ? (
        <FormError message={errorMessage(history.error)} />
      ) : items.length === 0 ? (
        <EmptyState art="doseLog" title="No doses yet" body="Given and skipped doses show here." />
      ) : (
        <>
          <HistoryList items={items} />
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
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
});
