import { BlurTargetView, BlurView } from 'expo-blur';
import {
  type ComponentRef,
  type PropsWithChildren,
  type ReactElement,
  type ReactNode,
  useRef,
} from 'react';
import { type RefreshControlProps, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTabBarInset } from '@/components/tab-bar-inset';
import { useHeaderInset } from '@/hooks/use-header-inset';
import { useTheme } from '@/hooks/use-theme';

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
  const headerInset = useHeaderInset();
  const tabBarInset = useTabBarInset();
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const blurTarget = useRef<ComponentRef<typeof View> | null>(null);
  // Android: content scrolls under the transparent header, which gets a soft blur (iOS has
  // its own Liquid Glass header, so headerInset is 0 there).
  const headerBlur = underHeader && headerInset > 0;
  // At the top the header stays clear over the glow; the blur fades in only once content
  // scrolls under it.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const blurStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, Spacing.four], [0, 1], 'clamp'),
  }));
  return (
    <ThemedView style={styles.fill}>
      <BlurTargetView ref={blurTarget} style={styles.fill}>
        <AmbientGlow />
        <SafeAreaView
          edges={underHeader ? ['left', 'right'] : ['top', 'left', 'right']}
          style={styles.fill}>
          <Animated.ScrollView
            onScroll={headerBlur ? onScroll : undefined}
            scrollEventThrottle={16}
            // iOS 26 headers are see-through (Liquid Glass): start content below them.
            contentInsetAdjustmentBehavior={underHeader ? 'automatic' : 'never'}
            refreshControl={refreshControl}
            contentContainerStyle={[
              styles.content,
              {
                paddingTop: styles.content.paddingTop + (headerBlur ? headerInset : 0),
                // End above a floating tab bar, or above the gesture bar.
                paddingBottom: tabBarInset
                  ? tabBarInset + Spacing.two
                  : Spacing.six + insets.bottom,
              },
            ]}
            scrollIndicatorInsets={headerBlur ? { top: headerInset } : undefined}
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
          </Animated.ScrollView>
        </SafeAreaView>
      </BlurTargetView>
      {headerBlur ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.headerBlur,
            { height: headerInset, borderBottomColor: theme.border },
            blurStyle,
          ]}>
          <BlurView
            blurTarget={blurTarget}
            // RenderNode blur (Android 12+); older phones get the tint only. A low intensity
            // keeps the library's grey tint faint, a low reduction factor keeps the blur strong.
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={30}
            blurReductionFactor={1}
            tint={dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
          />
          {/* Tint with the app's own ground colour rather than a neutral grey. */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: `${theme.background}E0` }]} />
        </Animated.View>
      ) : null}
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
  headerBlur: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { flex: 1 },
});
