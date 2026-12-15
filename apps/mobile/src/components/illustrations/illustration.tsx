import { useEffect, useMemo } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { ART, type ArtName, type ArtTone } from '@/components/illustrations/art';
import { useColorScheme } from '@/hooks/use-color-scheme';

const RATIO: Record<ArtName, number> = {
  petPals: 220 / 320,
  petTrio: 200 / 320,
  doseLog: 200 / 320,
  careCircle: 200 / 320,
};

type IllustrationProps = {
  name: ArtName;
  width?: number;
  /** Force a tone; defaults to the colour scheme. Use 'onBrand' on gradient backgrounds. */
  tone?: ArtTone;
  /** Gentle bobbing motion; off when the user prefers reduced motion. */
  float?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Illustration({ name, width = 260, tone, float = true, style }: IllustrationProps) {
  const scheme = useColorScheme();
  const resolved: ArtTone = tone ?? (scheme === 'dark' ? 'dark' : 'light');
  const xml = useMemo(() => ART[name](resolved), [name, resolved]);
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (!float || reduceMotion) return;
    t.value = withRepeat(
      withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [float, reduceMotion, t]);

  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * t.value }] }));

  return (
    <Animated.View
      style={[{ width, height: width * RATIO[name] }, animated, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <SvgXml xml={xml} width="100%" height="100%" />
    </Animated.View>
  );
}
