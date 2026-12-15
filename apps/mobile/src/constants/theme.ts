/**
 * Doseberry design tokens. Colours mirror brand/README.md.
 * Light = Paper ground, dark = Night ground; the berry accent glows on dark.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: '#FFF7FA',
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
    background: '#0F0B16',
    surface: '#1A1424',
    surfaceMuted: '#221B2E',
    surfaceSelected: '#2C2339',
    surfaceRaised: '#352A47',
    border: '#2A2236',
    borderStrong: '#3D3250',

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
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/** Minimum touch target (Material: 48dp). */
export const TouchTarget = 48;

export const MaxContentWidth = 720;
