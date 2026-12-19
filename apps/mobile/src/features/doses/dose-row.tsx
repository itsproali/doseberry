import type { DoseItem, DoseStatus } from '@doseberry/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { StatusPill } from '@/components/status-pill';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { PetAvatar } from '@/features/pets/pet-avatar';
import { dismissDose, useQueuedFor } from '@/features/sync/dose-queue';

import { noteDoseForReview } from '@/features/review/review-prompt';

import { effectiveStatus, useSubmitDose } from './doses-api';
import { describeActor, describeDoseTime } from './format';

/** A dose on Today: who, what, when, its status, and one-tap Given / Skip. */
export function DoseRow({ dose, now }: { dose: DoseItem; now: Date }) {
  const { user } = useSession();
  const submit = useSubmitDose();
  const queued = useQueuedFor(dose.key);
  const pending = queued?.state === 'pending';
  const status = effectiveStatus(dose, queued, now);
  const time = describeDoseTime(dose);

  const mark = (s: DoseStatus) => {
    void submit(
      {
        kind: 'record',
        body: { scheduleId: dose.scheduleId, scheduledForUtc: dose.scheduledForUtc, status: s },
      },
      dose,
    );
    void noteDoseForReview(s);
  };

  const by = dose.event && !pending ? describeActor(dose.event.recordedBy, user?.id) : null;
  const canMark = !dose.event && !pending;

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
        </View>
        <StatusPill status={status} pending={pending} />
      </View>

      {canMark ? (
        <View style={styles.actions}>
          <Button
            size="sm"
            icon="check"
            title="Given"
            accessibilityLabel={`Mark ${dose.medicationName} for ${dose.petName} given`}
            onPress={() => mark('GIVEN')}
            style={styles.fill}
          />
          <Button
            size="sm"
            variant="outline"
            icon="skip"
            title="Skip"
            accessibilityLabel={`Mark ${dose.medicationName} for ${dose.petName} skipped`}
            onPress={() => mark('SKIPPED')}
            style={styles.fill}
          />
        </View>
      ) : null}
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
  actions: { flexDirection: 'row', gap: Spacing.two },
  fill: { flex: 1 },
});
