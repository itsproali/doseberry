import { createContext, use } from 'react';

/**
 * Space a floating tab bar covers at the bottom of the screen (Android), so scroll content
 * can end above it. 0 where the tab bar takes its own space (NativeTabs on iOS) or off tabs.
 */
export const TabBarInsetContext = createContext(0);

export function useTabBarInset(): number {
  return use(TabBarInsetContext);
}
