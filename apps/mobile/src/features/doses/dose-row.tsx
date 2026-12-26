import type { DoseItem, DoseStatus } from '@doseberry/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { RoundButton } from '@/components/round-button';
import { StatusPill } from '@/components/status-pill';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { PetAvatar } from '@/features/pets/pet-avatar';
import { dismissDose, type QueuedDose, useQueuedFor } from '@/features/sync/dose-queue';

import { noteDoseForReview } from '@/features/review/review-prompt';
import { haptics } from '@/lib/haptics';

import { effectiveStatus, useSubmitDose } from './doses-api';
import { describeActor, describeDoseTime } from './format';

/** Words for statuses that need action, shown in the subtitle so colour is never the only cue. */
const ATTENTION = { due: 'Due now', overdue: 'Overdue' } as const;

/**
 * A dose on Today: who, what, when, and one big tap for Given (Skip beside it). With `onMarked`
 * the report is held for the Undo window and handed back, so the screen can offer Undo.
 */
export function DoseRow({
  dose,
  now,
  onMarked,
}: {
  dose: DoseItem;
  now: Date;
  onMarked?: (entry: QueuedDose) => void;
}) {
  const { user } = useSession();
  const submit = useSubmitDose();
  const queued = useQueuedFor(dose.key);
  const pending = queued?.state === 'pending';
  const status = effectiveStatus(dose, queued, now);
  const time = describeDoseTime(dose);

  const mark = (s: DoseStatus) => {
    if (s === 'GIVEN') haptics.given();
    else haptics.skipped();
    void submit(
      {
        kind: 'record',
        body: { scheduleId: dose.scheduleId, scheduledForUtc: dose.scheduledForUtc, status: s },
      },
      dose,
      !!onMarked,
    ).then((entry) => onMarked?.(entry));
    void noteDoseForReview(s);
  };

  const by = dose.event && !pending ? describeActor(dose.event.recordedBy, user?.id) : null;
  const canMark = !dose.event && !pending;
  const attention = canMark && (status === 'due' || status === 'overdue') ? status : null;

  return (
    <Card
      onPress={() =>
        router.push({ pathname: '/dose/[occurrenceId]', params: { occurrenceId: dose.key } })
      }
      accessibilityLabel={`${dose.medicationName} for ${dose.petName} at ${time}`}>
      <View style={styles.row}>
        <PetAvatar species={dose.petSpecies} size={44} />
        <View style={styles.text}>
          <ThemedText type="headline" numberOfLines={1}>
            {dose.medicationName}
          </ThemedText>
          <ThemedText type="label" themeColor="textSecondary" numberOfLines={1}>
            {[dose.petName, time, by].filter(Boolean).join(' · ')}
          </ThemedText>
          {attention ? (
            <ThemedText
              type="caption"
              themeColor={attention === 'overdue' ? 'danger' : 'warning'}
              style={styles.attention}>
              {ATTENTION[attention]}
            </ThemedText>
          ) : null}
        </View>
        {canMark ? (
          <View style={styles.actions}>
            <RoundButton
              icon="skip"
              variant="quiet"
              size={40}
              accessibilityLabel={`Skip ${dose.medicationName} for ${dose.petName}`}
              onPress={() => mark('SKIPPED')}
            />
            <RoundButton
              icon="check"
              accessibilityLabel={`Mark ${dose.medicationName} for ${dose.petName} given`}
              onPress={() => mark('GIVEN')}
            />
          </View>
        ) : (
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <StatusPill status={status} pending={pending} />
          </Animated.View>
        )}
      </View>
      {queued?.state === 'failed' ? (
        <View style={styles.row}>
          <Icon name="alert" size={16} color="danger" />
          <ThemedText
            type="caption"
            themeColor="danger"
            style={styles.text}
            accessibilityRole="alert">
            {queued.error}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            hitSlop={10}
            onPress={() => void dismissDose(queued.id)}>
            <Icon name="close" size={18} color="textSecondary" />
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 4 },
  text: { flex: 1, gap: Spacing.half },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  attention: { fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6 },
});
