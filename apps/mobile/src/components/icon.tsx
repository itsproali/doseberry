import { type AndroidSymbol, type SFSymbol, SymbolView } from 'expo-symbols';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * App icons: SF Symbols on iOS, Material Symbols on Android/web.
 * Add new icons here so both platforms always have a name.
 */
const ICONS = {
  add: { ios: 'plus', android: 'add' },
  check: { ios: 'checkmark', android: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  skip: { ios: 'forward.end', android: 'skip_next' },
  clock: { ios: 'clock', android: 'schedule' },
  alert: { ios: 'exclamationmark.circle', android: 'error' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  pets: { ios: 'pawprint.fill', android: 'pets' },
  pill: { ios: 'pills.fill', android: 'medication' },
  today: { ios: 'checklist', android: 'today' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
  people: { ios: 'person.2.fill', android: 'group' },
  mail: { ios: 'envelope', android: 'mail' },
  lock: { ios: 'lock', android: 'lock' },
  visibility: { ios: 'eye', android: 'visibility' },
  visibilityOff: { ios: 'eye.slash', android: 'visibility_off' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  bell: { ios: 'bell', android: 'notifications' },
  sparkle: { ios: 'sparkles', android: 'auto_awesome' },
  cake: { ios: 'birthday.cake', android: 'cake' },
  close: { ios: 'xmark', android: 'close' },
  edit: { ios: 'pencil', android: 'edit' },
  archive: { ios: 'archivebox', android: 'archive' },
  notes: { ios: 'note.text', android: 'notes' },
  home: { ios: 'house.fill', android: 'home' },
  star: { ios: 'star.fill', android: 'star' },
  personAdd: { ios: 'person.badge.plus', android: 'person_add' },
  info: { ios: 'info.circle', android: 'info' },
  event: { ios: 'calendar', android: 'event' },
  eventEnd: { ios: 'calendar.badge.checkmark', android: 'event_available' },
  globe: { ios: 'globe', android: 'public' },
  repeat: { ios: 'repeat', android: 'repeat' },
  remove: { ios: 'minus', android: 'remove' },
  delete: { ios: 'trash', android: 'delete' },
  instructions: { ios: 'list.clipboard', android: 'assignment' },
  strength: { ios: 'scalemass', android: 'scale' },
  cloudOff: { ios: 'icloud.slash', android: 'cloud_off' },
  cloudUpload: { ios: 'icloud.and.arrow.up', android: 'cloud_upload' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  link: { ios: 'link', android: 'link' },
  personRemove: { ios: 'person.badge.minus', android: 'person_remove' },
  sync: { ios: 'arrow.triangle.2.circlepath', android: 'sync' },
  swap: { ios: 'arrow.left.arrow.right', android: 'swap_horiz' },
  settings: { ios: 'gearshape', android: 'settings' },
  download: { ios: 'square.and.arrow.down', android: 'download' },
  privacy: { ios: 'hand.raised', android: 'privacy_tip' },
  verified: { ios: 'checkmark.seal.fill', android: 'verified' },
  key: { ios: 'key', android: 'key' },
  insights: { ios: 'chart.bar', android: 'insights' },
  help: { ios: 'questionmark.circle', android: 'help' },
  document: { ios: 'doc.text', android: 'description' },
} as const satisfies Record<string, { ios: SFSymbol; android: AndroidSymbol }>;

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName;
  size?: number;
  color?: ThemeColor;
  tintColor?: string;
};

export function Icon({ name, size = 22, color = 'text', tintColor }: IconProps) {
  const theme = useTheme();
  const { ios, android } = ICONS[name];
  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={size}
      tintColor={tintColor ?? theme[color]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
