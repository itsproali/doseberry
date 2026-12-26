import { Platform } from 'react-native';
import { FadeInDown } from 'react-native-reanimated';

/**
 * Content rising into place as a screen mounts. iOS only: on Android the native push already
 * slides the screen in, and a second, staggered fade after it made every navigation feel slow.
 */
export function enterUp(delay = 0, duration = 400) {
  if (Platform.OS === 'android') return undefined;
  return delay ? FadeInDown.delay(delay).duration(duration) : FadeInDown.duration(duration);
}
