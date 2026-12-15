import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextVariant =
  'display' | 'title' | 'headline' | 'body' | 'bodyStrong' | 'label' | 'caption' | 'number';

export type ThemedTextProps = TextProps & {
  type?: TextVariant;
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'body', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const isHeading = type === 'display' || type === 'title' || type === 'headline';

  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  display: {
    fontFamily: Fonts.display,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: 700,
    letterSpacing: -0.8,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: 600,
    letterSpacing: -0.5,
  },
  headline: {
    fontFamily: Fonts.display,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 600,
    letterSpacing: -0.2,
  },
  body: { fontFamily: Fonts.body, fontSize: 16, lineHeight: 24, fontWeight: 400 },
  bodyStrong: { fontFamily: Fonts.body, fontSize: 16, lineHeight: 24, fontWeight: 600 },
  label: { fontFamily: Fonts.body, fontSize: 14, lineHeight: 20, fontWeight: 500 },
  caption: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 16, fontWeight: 500 },
  number: {
    fontFamily: Fonts.display,
    fontSize: 40,
    lineHeight: 46,
    fontWeight: 600,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
});
