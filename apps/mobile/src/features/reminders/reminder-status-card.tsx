import { router } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListItem } from '@/components/list-item';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useReminders } from './reminders-provider';

/**
 * This phone's reminder state, always visible on Today (PRD §16 acceptance 3–4). Off: one
 * row with the button inline; the permission prompt follows the tap, in context.
 */
export function ReminderStatusCard() {
  const theme = useTheme();
  const { permission, request, syncError, scheduledCount } = useReminders();
  if (!permission) return null;

  const on = permission.state === 'granted';
  const blocked = permission.state === 'denied';
  const tone = on ? (syncError ? 'warning' : 'success') : 'primary';

  return (
    <Card>
      <ListItem
        title={on ? (syncError ? 'Reminders out of date' : 'Reminders on') : 'Reminders off'}
        subtitle={on && !syncError && scheduledCount ? `${scheduledCount} upcoming` : undefined}
        onPress={() => router.push('/reminders')}
        leading={
          <View style={[styles.icon, { backgroundColor: theme[`${tone}Soft` as const] }]}>
            <Icon name={on && syncError ? 'alert' : 'bell'} size={22} color={tone} />
          </View>
        }
        trailing={
          on ? undefined : (
            <Button
              size="sm"
              title={blocked ? 'Settings' : 'Turn on'}
              onPress={() => (blocked ? void Linking.openSettings() : void request())}
            />
          )
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
