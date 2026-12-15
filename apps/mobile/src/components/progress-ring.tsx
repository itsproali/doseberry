import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type ProgressRingProps = {
  done: number;
  total: number;
  size?: number;
  stroke?: number;
  /** Ring colours on a brand gradient: white track and fill. */
  onBrand?: boolean;
};

/** Animated "done of total" ring with the count in the middle. */
export function ProgressRing({ done, total, size = 112, stroke = 10, onBrand }: ProgressRingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = useSharedValue(0);
  const target = total === 0 ? 0 : Math.min(done / total, 1);

  useEffect(() => {
    progress.value = withTiming(target, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [progress, target]);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.value) }));

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={`${done} of ${total} doses done`}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={onBrand ? '#FFFFFF' : '#5CEBB8'} />
            <Stop offset="1" stopColor={onBrand ? '#FFE3EC' : '#12B886'} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={onBrand ? 'rgba(255,255,255,0.22)' : 'rgba(18,184,134,0.15)'}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          animatedProps={animatedProps}
          fill="none"
        />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={styles.center}>
          <ThemedText type="number" style={onBrand && styles.white}>
            {done}
          </ThemedText>
          <ThemedText type="caption" style={[styles.of, onBrand && styles.whiteSoft]}>
            of {total}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  of: { marginTop: -4 },
  white: { color: '#FFFFFF' },
  whiteSoft: { color: 'rgba(255,255,255,0.8)' },
});
