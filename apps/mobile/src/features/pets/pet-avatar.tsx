import type { Species } from '@doseberry/shared';
import { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { petAvatar } from '@/components/illustrations/art';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Illustrated species avatar (photos come later, PRD §6). */
export function PetAvatar({ species, size = 56 }: { species: Species; size?: number }) {
  const tone = useColorScheme() === 'dark' ? 'dark' : 'light';
  const xml = useMemo(() => petAvatar(species, tone), [species, tone]);
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}
