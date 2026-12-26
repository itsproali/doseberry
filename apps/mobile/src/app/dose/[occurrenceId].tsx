import {
  DOSE_ERROR_CODES,
  type DoseEvent,
  type DoseStatus,
  describeMedicationDose,
  EARLY_LOG_LIMIT_HOURS,
  type MedicationForm,
} from '@doseberry/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { StatusPill } from '@/components/status-pill';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { effectiveStatus, useDose, useSubmitDose } from '@/features/doses/doses-api';
import { describeActor, formatInstant, useNow } from '@/features/doses/format';
import { PetAvatar } from '@/features/pets/pet-avatar';
import type { DoseAction } from '@/features/reminders/use-notification-responses';
import { describeOccurrence, describeTimeZone } from '@/features/schedules/format';
import { dismissDose, useQueuedFor } from '@/features/sync/dose-queue';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api-client';
import { errorMessage } from '@/lib/form-errors';
import { haptics } from '@/lib/haptics';
import { enterUp } from '@/lib/motion';

const LABEL: Record<DoseStatus, string> = { GIVEN: 'Given', SKIPPED: 'Skipped' };

/** "Given · You · 16 Dec, 8:04 PM" */
const describeEvent = (event: DoseEvent, myUserId: string | undefined) =>
  `${LABEL[event.status]} · ${describeActor(event.recordedBy, myUserId)} · ${formatInstant(event.recordedAtUtc)}`;

const isAction = (value: unknown): value is DoseAction => value === 'GIVEN' || value === 'SKIPPED';

/**
 * One dose: status, who reported it and when, Given / Skip or a correction, and history.
 * Reminder taps land here (PRD §9). A Given/Skip button on a reminder is recorded here, only
 * if nobody has reported the dose yet; otherwise the current status is shown instead.
 */
export default function DoseScreen() {
  const theme = useTheme();
  const now = useNow();
  const { user } = useSession();
  const params = useLocalSearchParams<{ occurrenceId: string; action?: string }>();
  const { data: dose, isPending, error } = useDose(params.occurrenceId);
  const submit = useSubmitDose();
  const queued = useQueuedFor(params.occurrenceId);
  const [note, setNote] = useState('');
  const [correcting, setCorrecting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // A Given/Skip button on the notification: record once, on the dose as it stands now.
  const pendingAction = useRef(isAction(params.action) ? params.action : null);
  useEffect(() => {
    const action = pendingAction.current;
    if (!action || !dose) return;
    pendingAction.current = null;
    router.setParams({ action: undefined });
    if (dose.event) {
      // One-shot reaction to a notification button once the dose has loaded.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotice(`Already ${LABEL[dose.event.status].toLowerCase()}`);
      return;
    }
    void submit(
      {
        kind: 'record',
        body: {
          scheduleId: dose.scheduleId,
          scheduledForUtc: dose.scheduledForUtc,
          status: action,
        },
      },
      dose,
    );
    setNotice(`Marked ${LABEL[action].toLowerCase()}`);
  }, [dose, submit]);

  if (isPending) {
    return (
      <Screen underHeader>
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      </Screen>
    );
  }
  if (!dose) {
    const moved = error instanceof ApiError && error.code === DOSE_ERROR_CODES.NOT_SCHEDULED;
    return (
      <Screen underHeader>
        <EmptyState
          art="doseLog"
          title={moved ? 'Reminder times changed' : 'Dose not found'}
          body={moved ? 'Check Today for what’s due.' : errorMessage(error)}
          actionLabel="Go to Today"
          onAction={() => router.dismissTo('/')}
        />
      </Screen>
    );
  }

  const pending = queued?.state === 'pending';
  const status = effectiveStatus(dose, queued, now);
  const tooEarly =
    Date.parse(dose.scheduledForUtc) - now.getTime() > EARLY_LOG_LIMIT_HOURS * 3_600_000;
  const details = describeMedicationDose({
    strength: dose.medication.strength,
    form: dose.medication.form as MedicationForm | null,
  });

  const report = (next: DoseStatus) => {
    if (next === 'GIVEN') haptics.given();
    else haptics.skipped();
    setNotice(null);
    const text = note.trim() || undefined;
    void submit(
      dose.event
        ? { kind: 'correct', eventId: dose.event.id, body: { status: next, note: text } }
        : {
            kind: 'record',
            body: {
              scheduleId: dose.scheduleId,
              scheduledForUtc: dose.scheduledForUtc,
              status: next,
              note: text,
            },
          },
      dose,
    );
    setNote('');
    setCorrecting(false);
  };

  const showForm = !pending && !tooEarly && (!dose.event || correcting);
  const choices: DoseStatus[] = dose.event
    ? [dose.event.status === 'GIVEN' ? 'SKIPPED' : 'GIVEN']
    : ['GIVEN', 'SKIPPED'];

  return (
    <>
      <Stack.Screen options={{ title: dose.petName }} />
      <Screen underHeader>
        <Animated.View entering={enterUp()}>
          <Card style={styles.hero}>
            <View style={styles.row}>
              <PetAvatar species={dose.petSpecies} size={56} />
              <View style={styles.fill}>
                <ThemedText type="title" numberOfLines={2}>
                  {dose.medicationName}
                </ThemedText>
                <ThemedText type="label" themeColor="textSecondary">
                  {[dose.petName, details].filter(Boolean).join(' · ')}
                </ThemedText>
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.fill}>
                <ThemedText type="bodyStrong">{describeOccurrence(dose, dose.timezone)}</ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  {describeTimeZone(dose.timezone)}
                  {dose.scheduleActive ? '' : ' · earlier schedule'}
                </ThemedText>
              </View>
              <StatusPill status={status} pending={pending} />
            </View>
          </Card>
        </Animated.View>

        {notice ? <Banner icon="checkCircle" text={notice} tone="success" /> : null}
        {pending ? <Banner icon="cloudUpload" text="Saved on this phone" tone="warning" /> : null}
        {queued?.state === 'failed' ? (
          <Banner
            icon="alert"
            text={queued.error ?? 'Couldn’t sync'}
            tone="danger"
            onDismiss={() => void dismissDose(queued.id)}
          />
        ) : null}

        {dose.history.length > 0 ? (
          <Card>
            {dose.history.map((event, i) => {
              const current = i === dose.history.length - 1;
              return (
                <View key={event.id} style={styles.historyRow}>
                  <Icon
                    name={event.status === 'GIVEN' ? 'checkCircle' : 'skip'}
                    size={18}
                    color={
                      current ? (event.status === 'GIVEN' ? 'success' : 'text') : 'textTertiary'
                    }
                  />
                  <View style={styles.fill}>
                    <ThemedText
                      type={current ? 'bodyStrong' : 'label'}
                      themeColor={current ? 'text' : 'textTertiary'}
                      style={current ? undefined : styles.struck}>
                      {describeEvent(event, user?.id)}
                    </ThemedText>
                    {event.note ? (
                      <ThemedText type="caption" themeColor="textSecondary">
                        {event.note}
                      </ThemedText>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </Card>
        ) : null}

        {showForm ? (
          <Card style={styles.form}>
            <TextField
              label="Note"
              value={note}
              onChangeText={setNote}
              placeholder="Optional"
              maxLength={1000}
              multiline
            />
            <View style={styles.actions}>
              {choices.map((s) => (
                <Button
                  key={s}
                  icon={s === 'GIVEN' ? 'check' : 'skip'}
                  variant={s === 'GIVEN' ? 'primary' : 'outline'}
                  title={dose.event ? `Change to ${LABEL[s].toLowerCase()}` : LABEL[s]}
                  onPress={() => report(s)}
                  style={styles.fill}
                />
              ))}
            </View>
            {correcting ? (
              <Button
                variant="ghost"
                size="sm"
                title="Cancel"
                onPress={() => setCorrecting(false)}
              />
            ) : null}
          </Card>
        ) : dose.event && !pending ? (
          <Button
            variant="outline"
            icon="edit"
            title="Correct"
            onPress={() => setCorrecting(true)}
          />
        ) : tooEarly ? (
          <ThemedText type="label" themeColor="textSecondary" style={styles.center}>
            Opens {EARLY_LOG_LIMIT_HOURS} h before
          </ThemedText>
        ) : null}

        <Card tone="muted">
          <View style={styles.row}>
            <Icon name="instructions" size={18} color="primary" />
            <ThemedText style={styles.fill}>{dose.medication.instructions}</ThemedText>
          </View>
        </Card>
      </Screen>
    </>
  );
}

function Banner(props: {
  icon: 'checkCircle' | 'cloudUpload' | 'alert';
  text: string;
  tone: 'success' | 'warning' | 'danger';
  onDismiss?: () => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={[styles.banner, { backgroundColor: theme[`${props.tone}Soft`] }]}
      accessibilityRole="alert">
      <Icon name={props.icon} size={18} color={props.tone} />
      <ThemedText type="label" themeColor={props.tone} style={styles.fill}>
        {props.text}
      </ThemedText>
      {props.onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          hitSlop={10}
          onPress={props.onDismiss}>
          <Icon name="close" size={18} color={props.tone} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  hero: { gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 2 },
  form: { gap: Spacing.three - 4 },
  actions: { flexDirection: 'row', gap: Spacing.two },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three - 4,
    borderRadius: Radius.md,
  },
  historyRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  struck: { textDecorationLine: 'line-through' },
});
