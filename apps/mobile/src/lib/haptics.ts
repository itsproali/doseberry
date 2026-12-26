import * as Haptics from 'expo-haptics';

/** Feel for dose actions. Fire and forget: a phone without haptics just stays still. */
export const haptics = {
  given: () =>
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  skipped: () => void Haptics.selectionAsync().catch(() => {}),
  undone: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
};
