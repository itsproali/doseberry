import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import type { ArtName } from '@/components/illustrations/art';
import { Illustration } from '@/components/illustrations/illustration';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { enterUp } from '@/lib/motion';

type EmptyStateProps = {
  art: ArtName;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ art, title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <Animated.View entering={enterUp(0, 500)} style={styles.container}>
      <Illustration name={art} width={280} />
      <View style={styles.text}>
        <ThemedText type="title" style={styles.center}>
          {title}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={[styles.center, styles.body]}>
          {body}
        </ThemedText>
      </View>
      {actionLabel && onAction ? (
        <Button title={actionLabel} icon="add" onPress={onAction} style={styles.action} />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.three },
  text: { gap: Spacing.two, alignItems: 'center' },
  center: { textAlign: 'center' },
  body: { maxWidth: 320 },
  action: { alignSelf: 'center', minWidth: 200 },
});
