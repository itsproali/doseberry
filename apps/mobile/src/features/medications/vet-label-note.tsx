import { VET_LABEL_PROMPT } from '@doseberry/shared';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** The "follow your vet's label" reminder (PRD §8, §18). Doseberry never gives dosing advice. */
export function VetLabelNote() {
  return (
    <View style={styles.note} accessible accessibilityRole="text">
      <Icon name="info" size={16} color="warning" />
      <ThemedText type="caption" themeColor="textSecondary" style={styles.text}>
        {VET_LABEL_PROMPT}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
    alignItems: 'center',
  },
  text: { flex: 1 },
});
