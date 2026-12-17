import type { PropsWithChildren, ReactElement, ReactNode } from 'react';
import { type RefreshControlProps, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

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

/** Soft berry and violet light behind the header, for depth. */
function AmbientGlow() {
  const dark = useColorScheme() === 'dark';
  return (
    <Svg style={styles.glow} viewBox="0 0 400 320" pointerEvents="none">
      <Defs>
        <RadialGradient id="g1" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FF6A95" stopOpacity={dark ? 0.28 : 0.22} />
          <Stop offset="1" stopColor="#FF6A95" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="g2" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#8E3CF5" stopOpacity={dark ? 0.25 : 0.12} />
          <Stop offset="1" stopColor="#8E3CF5" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="360" cy="20" r="190" fill="url(#g1)" />
      <Circle cx="60" cy="-20" r="150" fill="url(#g2)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 },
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
