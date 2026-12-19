import type { PropsWithChildren, ReactElement, ReactNode } from 'react';
import { type RefreshControlProps, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

type ScreenProps = PropsWithChildren<{
  title?: string;
  subtitle?: string;
  /** Shown above the title, e.g. a date or the logo. */
  eyebrow?: ReactNode;
  /** Shown to the right of the title, e.g. an add button. */
  action?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Set on screens under a navigation header, which already covers the top inset. */
  underHeader?: boolean;
}>;

/** Scrollable, edge-to-edge screen with a large title header. */
export function Screen({
  title,
  subtitle,
  eyebrow,
  action,
  refreshControl,
  underHeader,
  children,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={styles.fill}>
      <AmbientGlow />
      <SafeAreaView
        edges={underHeader ? ['left', 'right'] : ['top', 'left', 'right']}
        style={styles.fill}>
        <ScrollView
          // iOS 26 headers are see-through (Liquid Glass): start content below them.
          contentInsetAdjustmentBehavior={underHeader ? 'automatic' : 'never'}
          refreshControl={refreshControl}
          contentContainerStyle={[styles.content, { paddingBottom: Spacing.six + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive">
          {title || eyebrow ? (
            <View style={styles.header}>
              {eyebrow}
              <View style={styles.titleRow}>
                {title ? (
                  <ThemedText type="display" style={styles.title}>
                    {title}
                  </ThemedText>
                ) : null}
                {action}
              </View>
              {subtitle ? <ThemedText themeColor="textSecondary">{subtitle}</ThemedText> : null}
            </View>
          ) : null}
          {children}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

/** Soft berry, violet and cyan light across the whole screen, fading smoothly to the ground. */
function AmbientGlow() {
  const dark = useColorScheme() === 'dark';
  const a = dark ? 1 : 0.7;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundImage: `radial-gradient(circle at 95% 0%, rgba(255,106,149,${0.26 * a}) 0%, rgba(255,106,149,0) 55%)`,
          },
        ]}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundImage: `radial-gradient(circle at 0% 8%, rgba(142,60,245,${0.24 * a}) 0%, rgba(142,60,245,0) 50%)`,
          },
        ]}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundImage: `radial-gradient(circle at 50% 100%, rgba(63,200,255,${0.1 * a}) 0%, rgba(63,200,255,0) 60%)`,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.four - 4,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: { gap: Spacing.one, marginBottom: Spacing.two },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { flex: 1 },
});
