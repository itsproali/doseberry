import { Linking, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { HORIZON_DAYS } from '@/features/reminders/notifications';
import { useReminders } from '@/features/reminders/reminders-provider';
import { useTheme } from '@/hooks/use-theme';

export default function RemindersScreen() {
  const theme = useTheme();
  const {
    permission,
    request,
    generic,
    setGeneric,
    scheduledCount,
    syncError,
    rebuild,
    onTime,
    requestExactTimes,
  } = useReminders();
  const on = permission?.state === 'granted';
  const blocked = permission?.state === 'denied';

  return (
    <Screen underHeader>
      <Card>
        <View style={styles.row}>
          <Icon name="bell" size={22} color={on ? 'success' : 'textSecondary'} />
          <View style={styles.fill}>
            <ThemedText type="headline">
              {on ? 'On for this phone' : 'Off for this phone'}
            </ThemedText>
            {on ? (
              <ThemedText type="label" themeColor={syncError ? 'warning' : 'textSecondary'}>
                {syncError
                  ? 'Some reminders didn’t get set on this phone'
                  : `${scheduledCount ?? 0} in the next ${HORIZON_DAYS} days`}
              </ThemedText>
            ) : null}
          </View>
          {on ? null : (
            <Button
              size="sm"
              title={blocked ? 'Settings' : 'Turn on'}
              onPress={() => (blocked ? void Linking.openSettings() : void request())}
            />
          )}
        </View>
        {on && syncError ? (
          <Button
            variant="tonal"
            size="sm"
            icon="sync"
            title="Rebuild reminders"
            onPress={rebuild}
            style={styles.fix}
          />
        ) : null}
      </Card>

      {on && onTime === false ? (
        <Card>
          <View style={styles.row}>
            <Icon name="alert" size={22} color="warning" />
            <View style={styles.fill}>
              <ThemedText type="bodyStrong">Reminders may come late</ThemedText>
              <ThemedText type="label" themeColor="textSecondary">
                Allow “Alarms & reminders” so they arrive on the minute
              </ThemedText>
            </View>
            <Button
              size="sm"
              title="Allow"
              // Some phones have no such page; the app's settings are the next best place.
              onPress={() => void requestExactTimes().catch(() => Linking.openSettings())}
            />
          </View>
        </Card>
      ) : null}

      <Card>
        <View style={styles.row}>
          <Icon name="lock" size={22} color="textSecondary" />
          <View style={styles.fill}>
            <ThemedText type="bodyStrong">Hide names</ThemedText>
            <ThemedText type="label" themeColor="textSecondary">
              Shows “A pet medication is due”
            </ThemedText>
          </View>
          <Switch
            accessibilityLabel="Hide pet and medication names in reminders"
            value={generic}
            onValueChange={setGeneric}
            trackColor={{ true: theme.primary, false: theme.borderStrong }}
            thumbColor={theme.surface}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: Spacing.half },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 4 },
  fix: { marginTop: Spacing.three - 4, alignSelf: 'flex-start' },
});
