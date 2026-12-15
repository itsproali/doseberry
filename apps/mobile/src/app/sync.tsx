import { useNetworkState } from 'expo-network';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { StatusPill } from '@/components/status-pill';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatInstant } from '@/features/doses/format';
import { dismissDose, retryDose, useDoseQueue } from '@/features/sync/dose-queue';

/** Reports saved on this phone: waiting to send, or refused by the server. */
export default function SyncScreen() {
  const queue = useDoseQueue();
  const offline = useNetworkState().isConnected === false;

  if (queue.length === 0) {
    return (
      <Screen underHeader>
        <EmptyState
          art="doseLog"
          title="All synced"
          body={offline ? 'You’re offline.' : 'Nothing waiting.'}
        />
      </Screen>
    );
  }

  return (
    <Screen underHeader>
      {offline ? (
        <View style={styles.row}>
          <Icon name="cloudOff" size={18} color="textSecondary" />
          <ThemedText type="label" themeColor="textSecondary">
            Offline · sends when you reconnect
          </ThemedText>
        </View>
      ) : null}
      {queue.map((entry) => (
        <Card key={entry.id}>
          <ThemedText type="bodyStrong">{entry.label}</ThemedText>
          <View style={styles.row}>
            <StatusPill
              status={entry.status === 'GIVEN' ? 'given' : 'skipped'}
              pending={entry.state === 'pending'}
            />
            <ThemedText type="caption" themeColor="textSecondary" style={styles.fill}>
              {entry.request.kind === 'correct' ? 'Correction · ' : ''}
              {formatInstant(entry.queuedAt)}
            </ThemedText>
            {entry.state === 'failed' ? (
              <>
                <IconButton label="Retry" icon="sync" onPress={() => void retryDose(entry.id)} />
                <IconButton
                  label="Discard"
                  icon="delete"
                  onPress={() => void dismissDose(entry.id)}
                />
              </>
            ) : null}
          </View>
          {entry.error ? (
            <ThemedText type="label" themeColor="danger">
              {entry.error}
            </ThemedText>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

function IconButton(props: { label: string; icon: 'sync' | 'delete'; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      hitSlop={10}
      onPress={props.onPress}>
      <Icon name={props.icon} size={20} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 4 },
});
