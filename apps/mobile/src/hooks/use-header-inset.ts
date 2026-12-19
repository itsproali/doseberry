import { use } from 'react';
import { Platform } from 'react-native';
import { HeaderHeightContext } from 'expo-router/react-navigation';

/**
 * Height of the transparent stack header the content must start below. Android headers are
 * transparent (so the screen's glow runs behind them) and don't push content down; iOS adjusts
 * scroll views itself. 0 on screens without a header, such as the tabs.
 */
export function useHeaderInset(): number {
  const height = use(HeaderHeightContext) ?? 0;
  return Platform.OS === 'android' ? height : 0;
}
