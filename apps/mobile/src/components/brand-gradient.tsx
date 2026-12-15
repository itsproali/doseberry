import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

type BrandGradientProps = {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** Draw the soft decorative orbs. */
  orbs?: boolean;
};

/** Berry → violet gradient surface with glowing orbs; children render on top. */
export function BrandGradient({ style, children, orbs = true }: BrandGradientProps) {
  return (
    <View style={[styles.wrap, style]}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FF5C8D" />
            <Stop offset="0.55" stopColor="#E02F6B" />
            <Stop offset="1" stopColor="#7B34E8" />
          </LinearGradient>
        </Defs>
        <Rect width="100" height="100" fill="url(#bg)" />
      </Svg>
      {orbs ? (
        <Svg
          style={StyleSheet.absoluteFill}
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice">
          <Defs>
            <RadialGradient id="orb" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.35" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="12" cy="8" r="38" fill="url(#orb)" />
          <Circle cx="96" cy="90" r="26" fill="url(#orb)" />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { overflow: 'hidden' } });
