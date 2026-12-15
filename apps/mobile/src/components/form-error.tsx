import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** An error for the whole form (not one field), announced to screen readers. */
export function FormError({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: theme.dangerSoft }]} accessibilityRole="alert">
      <Icon name="alert" size={18} color="danger" />
      <ThemedText type="label" themeColor="danger" style={styles.text}>
        {message}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three - 4,
    borderRadius: Radius.md,
  },
  text: { flex: 1 },
});
