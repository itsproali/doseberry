import { BlurTargetView, BlurView } from 'expo-blur';
import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { type ComponentRef, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { TabBarInsetContext } from '@/components/tab-bar-inset';
import { ThemedText } from '@/components/themed-text';
import { Glows, Gradients, Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

const BAR_HEIGHT = 64;
const BAR_GAP = Spacing.three;

/**
 * Android: a floating, frosted pill tab bar instead of the stock Material bottom bar. The
 * selected tab grows into a brand-gradient pill with its label; the rest are icons. Screens
 * scroll under it (TabBarInsetContext gives them the space to end above it). iOS keeps
 * NativeTabs (_layout.tsx) for its Liquid Glass bar.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const blurTarget = useRef<ComponentRef<typeof View> | null>(null);
  const bottom = insets.bottom + Spacing.two;

  return (
    <TabBarInsetContext value={BAR_HEIGHT + bottom + BAR_GAP}>
      <Tabs style={styles.fill}>
        <BlurTargetView ref={blurTarget} style={styles.fill}>
          <TabSlot />
        </BlurTargetView>
        <TabList
          style={[
            styles.bar,
            {
              bottom,
              borderColor: theme.border,
              boxShadow: dark ? '0px 12px 32px -10px rgba(0,0,0,0.7)' : Glows.soft,
            },
          ]}>
          <BlurView
            blurTarget={blurTarget}
            // Same recipe as the header blur (Screen): strong blur, faint library tint, then
            // the app's own ground colour on top.
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={30}
            blurReductionFactor={1}
            tint={dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: `${theme.surface}E6` }]}
          />
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="today" label="Today" />
          </TabTrigger>
          <TabTrigger name="pets" href="/pets" asChild>
            <TabButton icon="pets" label="Pets" />
          </TabTrigger>
          <TabTrigger name="history" href="/history" asChild>
            <TabButton icon="history" label="History" />
          </TabTrigger>
          <TabTrigger name="household" href="/household" asChild>
            <TabButton icon="people" label="Household" />
          </TabTrigger>
        </TabList>
      </Tabs>
    </TabBarInsetContext>
  );
}

// expo-router types the slot's ref as a ref to the View component itself; the bar doesn't
// need it, so it's left out.
type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & {
  icon: IconName;
  label: string;
};

function TabButton({ icon, label, isFocused, ...props }: TabButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      android_ripple={{ color: theme.surfaceSelected, borderless: true, radius: 28 }}
      style={[styles.item, isFocused && styles.itemFocused]}>
      <Animated.View
        layout={LinearTransition.springify().damping(18).stiffness(180)}
        style={[styles.pill, isFocused && styles.pillFocused]}>
        <Icon name={icon} size={22} tintColor={isFocused ? '#FFFFFF' : theme.textSecondary} />
        {isFocused ? (
          <Animated.View entering={FadeIn.duration(180)}>
            <ThemedText type="label" style={styles.label} numberOfLines={1}>
              {label}
            </ThemedText>
          </Animated.View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    height: BAR_HEIGHT,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
  },
  item: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  // The selected tab takes more room for its label.
  itemFocused: { flex: 1.8 },
  pill: {
    height: 46,
    minWidth: 46,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two - 2,
    paddingHorizontal: Spacing.three,
  },
  pillFocused: { backgroundImage: Gradients.brand, boxShadow: Glows.primary },
  label: { color: '#FFFFFF', fontWeight: 600 },
});
