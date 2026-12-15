import { describeMedicationDose, type Medication } from '@doseberry/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { describeOccurrence, describeSchedule, soonestDose } from '@/features/schedules/format';
import { useTheme } from '@/hooks/use-theme';

/** A medication in a pet's list: what it is, when it's given, and the next dose. */
export function MedicationCard({ medication }: { medication: Medication }) {
  const theme = useTheme();
  const dose = describeMedicationDose(medication);
  const next = soonestDose(medication.schedules);
  const hasSchedule = medication.schedules.length > 0;

  return (
    <Card
      onPress={() =>
        router.push({
          pathname: '/medication/[medicationId]',
          params: { medicationId: medication.id },
        })
      }
      accessibilityLabel={`${medication.name}${dose ? `, ${dose}` : ''}${
        next ? `, next dose ${describeOccurrence(next.occurrence, next.timeZone)}` : ''
      }`}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
          <Icon name="pill" size={22} color="primary" />
        </View>
        <View style={styles.text}>
          <ThemedText type="headline" numberOfLines={1}>
            {medication.name}
          </ThemedText>
          {dose ? (
            <ThemedText type="label" themeColor="textSecondary">
              {dose}
            </ThemedText>
          ) : null}
        </View>
        <Icon name="chevronRight" size={20} color="textTertiary" />
      </View>

      {medication.schedules.map((s) => (
        <View key={s.id} style={styles.line}>
          <Icon name="repeat" size={16} color="textSecondary" />
          <ThemedText type="label" themeColor="textSecondary" style={styles.text}>
            {describeSchedule(s)}
          </ThemedText>
        </View>
      ))}

      {next ? (
        <View style={[styles.next, { backgroundColor: theme.surfaceMuted }]}>
          <Icon name="bell" size={16} color="primary" />
          <ThemedText type="label">
            Next: {describeOccurrence(next.occurrence, next.timeZone)}
          </ThemedText>
        </View>
      ) : (
        <View style={[styles.next, { backgroundColor: theme.warningSoft }]}>
          <Icon name="clock" size={16} color="warning" />
          <ThemedText type="label" themeColor="warning">
            {hasSchedule ? 'No upcoming doses' : 'No reminder times yet'}
          </ThemedText>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 4 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: Spacing.half },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  next: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one + 2,
    borderRadius: Radius.pill,
  },
});
