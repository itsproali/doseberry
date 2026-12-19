/**
 * Doseberry design tokens. Colours mirror brand/README.md.
 * Light = Paper ground, dark = Night ground; the berry accent glows on dark.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: '#FFF6FA',
    surface: '#FFFFFF',
    surfaceMuted: '#F7EEF3',
    surfaceSelected: '#F0E3EA',
    surfaceRaised: '#FFFFFF',
    border: '#EFE2E9',
    borderStrong: '#D9C8D2',

    text: '#120E1A',
    textSecondary: '#6E6478',
    textTertiary: '#968CA0',

    primary: '#D6295F',
    primaryPressed: '#B81F50',
    onPrimary: '#FFFFFF',
    primarySoft: '#FFE3EC',
    onPrimarySoft: '#A0164A',
    accent: '#8E3CF5',

    success: '#0B8F67',
    successSoft: '#DAF6EC',
    warning: '#A45F00',
    warningSoft: '#FFF0D2',
    danger: '#CF2443',
    dangerSoft: '#FFE2E6',

    scrim: 'rgba(18, 14, 26, 0.4)',
  },
  dark: {
    background: '#0A0710',
    surface: '#150F1F',
    surfaceMuted: '#1D1629',
    surfaceSelected: '#2A2138',
    surfaceRaised: '#2C2240',
    border: '#261E33',
    borderStrong: '#3A2F4D',

    text: '#F6F1F8',
    textSecondary: '#A99FB4',
    textTertiary: '#776D85',

    primary: '#FF6A95',
    primaryPressed: '#FF8BAD',
    onPrimary: '#1A0710',
    primarySoft: '#3A1426',
    onPrimarySoft: '#FFB3C9',
    accent: '#B38CFF',

    success: '#3DDBA4',
    successSoft: '#0F3328',
    warning: '#FFBF5C',
    warningSoft: '#3A2A0E',
    danger: '#FF6B7F',
    dangerSoft: '#3F1520',

    scrim: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof ThemeColors;

/**
 * Sora (display) is embedded by the expo-font config plugin as one family with
 * several weights; pick a face with fontWeight. Body text uses the system font.
 */
export const Fonts = {
  display: 'Sora',
  body: Platform.select({ ios: 'System', default: undefined }),
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

/** CSS gradients for `backgroundImage` (New Architecture, iOS and Android). */
export const Gradients = {
  brand: 'linear-gradient(135deg, #FF6A95 0%, #E02F6B 50%, #7B34E8 100%)',
  success: 'linear-gradient(135deg, #5CEBB8 0%, #12B886 100%)',
} as const;

/** `boxShadow` glows. Android draws outset shadows on 9+. */
export const Glows = {
  primary: '0px 10px 24px -8px rgba(224, 47, 107, 0.65)',
  success: '0px 8px 20px -8px rgba(18, 184, 134, 0.7)',
  soft: '0px 12px 32px -14px rgba(80, 30, 70, 0.28)',
} as const;

/** Minimum touch target (Material: 48dp). */
export const TouchTarget = 48;

export const MaxContentWidth = 720;
