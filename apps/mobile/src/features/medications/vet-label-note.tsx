import { VET_LABEL_PROMPT } from '@doseberry/shared';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The "follow your vet's label" reminder (PRD §8, §18). Doseberry never gives dosing advice. */
export function VetLabelNote() {
  const theme = useTheme();
  return (
    <View
      style={[styles.note, { backgroundColor: theme.warningSoft }]}
      accessible
      accessibilityRole="text">
      <Icon name="info" size={20} color="warning" />
      <ThemedText type="label" style={styles.text}>
        {VET_LABEL_PROMPT}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    gap: Spacing.two + 2,
    padding: Spacing.three - 2,
    borderRadius: Radius.md,
    alignItems: 'flex-start',
  },
  text: { flex: 1 },
});
