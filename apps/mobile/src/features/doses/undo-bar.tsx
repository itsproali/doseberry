import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarInset } from '@/components/tab-bar-inset';
import { ThemedText } from '@/components/themed-text';
import { Colors, Glows, Radius, Spacing } from '@/constants/theme';
import { UNDO_MS } from '@/features/sync/dose-queue';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

export type Undo = { id: string; message: string; onUndo: () => void };

/**
 * "Marked given · Undo" at the bottom of Today, for as long as the report is held on the
 * phone. It closes a little before the hold ends, so an Undo tap never arrives too late.
 */
export function UndoBar({ undo, onClose }: { undo: Undo | null; onClose: () => void }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const tabBarInset = useTabBarInset();

  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(onClose, UNDO_MS - 400);
    return () => clearTimeout(id);
  }, [undo, onClose]);

  return (
    // Android: above the floating tab bar. iOS: the bottom safe area already ends above the
    // native tab bar.
    <SafeAreaView
      edges={tabBarInset ? [] : ['bottom']}
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: tabBarInset }]}>
      {undo ? (
        <Animated.View
          key={undo.id}
          entering={FadeInDown.duration(180)}
          exiting={FadeOutDown.duration(150)}
          accessibilityLiveRegion="polite"
          style={[styles.bar, { backgroundColor: theme.text }]}>
          <View style={styles.text}>
            <ThemedText type="bodyStrong" style={{ color: theme.background }} numberOfLines={1}>
              {undo.message}
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            hitSlop={12}
            onPress={() => {
              undo.onUndo();
              onClose();
            }}>
            <ThemedText
              type="bodyStrong"
              // The bar is the inverse of the screen, so it takes the other theme's accent.
              style={{ color: dark ? Colors.light.primary : Colors.dark.primary }}>
              Undo
            </ThemedText>
          </Pressable>
        </Animated.View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: Spacing.three },
  bar: {
    marginBottom: Spacing.two,
    minHeight: 52,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    boxShadow: Glows.soft,
  },
  text: { flex: 1 },
});
