import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MARK = require('../../assets/images/logo-mark.png');

type LogoProps = { size?: number; showWordmark?: boolean };

/** Brand mark, optionally with the "Doseberry" wordmark (same Sora face as brand/). */
export function Logo({ size = 40, showWordmark = true }: LogoProps) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="Doseberry">
      <Image source={MARK} style={{ width: size, height: size }} contentFit="contain" />
      {showWordmark ? (
        <Text style={[styles.word, { color: theme.text, fontSize: size * 0.62 }]}>Doseberry</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { fontFamily: Fonts.display, fontWeight: 600, letterSpacing: -0.6 },
});
