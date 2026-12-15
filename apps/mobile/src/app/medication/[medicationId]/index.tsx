import { describeMedicationDose, type Schedule } from '@doseberry/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { BrandGradient } from '@/components/brand-gradient';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useActiveHousehold } from '@/features/households/active-household';
import { useArchiveMedication, useMedication } from '@/features/medications/medications-api';
import { VetLabelNote } from '@/features/medications/vet-label-note';
import { usePet } from '@/features/pets/pets-api';
import {
  describeOccurrence,
  describeSchedule,
  describeTimeZone,
} from '@/features/schedules/format';
import { useDeleteSchedule } from '@/features/schedules/schedules-api';
import { useTheme } from '@/hooks/use-theme';
import { formatDateOnly } from '@/lib/format-date';
import { errorMessage } from '@/lib/form-errors';

export default function MedicationScreen() {
  const theme = useTheme();
  const { medicationId } = useLocalSearchParams<{ medicationId: string }>();
  const { data: medication, isPending, error } = useMedication(medicationId);
  const { data: pet } = usePet(medication?.petId);
  const { isOwner } = useActiveHousehold();
  const archive = useArchiveMedication(medication);
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (isPending) {
    return (
      <Screen underHeader>
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      </Screen>
    );
  }
  if (!medication) {
    return (
      <Screen underHeader>
        <EmptyState art="doseLog" title="Medication not found" body={errorMessage(error)} />
      </Screen>
    );
  }

  const dose = describeMedicationDose(medication);
  const dates = medication.endDate
    ? `${formatDateOnly(medication.startDate)} – ${formatDateOnly(medication.endDate)}`
    : `From ${formatDateOnly(medication.startDate)}, ongoing`;

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: isOwner
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${medication.name}`}
                  hitSlop={10}
                  onPress={() =>
                    router.push({
                      pathname: '/medication/[medicationId]/edit',
                      params: { medicationId: medication.id },
                    })
                  }
                  style={[styles.headerButton, { backgroundColor: theme.surfaceMuted }]}>
                  <Icon name="edit" size={20} color="text" />
                </Pressable>
              )
            : undefined,
        }}
      />
      <Screen underHeader>
        <Animated.View entering={FadeInDown.duration(400)}>
          <BrandGradient style={styles.hero}>
            <View style={styles.heroIcon}>
              <Icon name="pill" size={36} tintColor="#FFFFFF" />
            </View>
            <ThemedText type="display" style={styles.heroName} numberOfLines={2}>
              {medication.name}
            </ThemedText>
            <ThemedText type="label" style={styles.heroSub}>
              {[pet ? `For ${pet.name}` : null, dose].filter(Boolean).join(' · ')}
            </ThemedText>
          </BrandGradient>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(400)} style={styles.section}>
          <Card>
            <View style={styles.row}>
              <Icon name="instructions" size={18} color="primary" />
              <ThemedText type="label" themeColor="textSecondary">
                Vet’s instructions
              </ThemedText>
            </View>
            <ThemedText type="bodyStrong">{medication.instructions}</ThemedText>
            <View style={styles.row}>
              <Icon name="event" size={16} color="textTertiary" />
              <ThemedText type="caption" themeColor="textSecondary">
                {dates}
              </ThemedText>
            </View>
          </Card>
          <VetLabelNote />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(400)} style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText type="headline" style={styles.fill}>
              Reminder times
            </ThemedText>
            {isOwner && medication.schedules.length > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                icon="add"
                title="Add"
                onPress={() =>
                  router.push({
                    pathname: '/schedule/new',
                    params: { medicationId: medication.id },
                  })
                }
              />
            ) : null}
          </View>

          {medication.schedules.length === 0 ? (
            <Card style={styles.emptySchedule}>
              <Icon name="clock" size={28} color="primary" />
              <ThemedText type="bodyStrong" style={styles.center}>
                No reminder times yet
              </ThemedText>
              <ThemedText type="label" themeColor="textSecondary" style={styles.center}>
                {isOwner
                  ? 'Set when each dose is due so everyone knows what’s next.'
                  : 'The household owner hasn’t set times for this medication yet.'}
              </ThemedText>
              {isOwner ? (
                <Button
                  icon="clock"
                  title="Set reminder times"
                  onPress={() =>
                    router.push({
                      pathname: '/schedule/new',
                      params: { medicationId: medication.id },
                    })
                  }
                  style={styles.stretch}
                />
              ) : null}
            </Card>
          ) : (
            medication.schedules.map((schedule) => (
              <ScheduleCard key={schedule.id} schedule={schedule} canEdit={isOwner} />
            ))
          )}
        </Animated.View>

        {medication.notes ? (
          <Card>
            <View style={styles.row}>
              <Icon name="notes" size={18} color="textSecondary" />
              <ThemedText type="label" themeColor="textSecondary">
                Notes
              </ThemedText>
            </View>
            <ThemedText>{medication.notes}</ThemedText>
          </Card>
        ) : null}

        {isOwner ? (
          confirmArchive ? (
            <Card tone="muted" style={styles.confirm}>
              <ThemedText type="bodyStrong">Archive {medication.name}?</ThemedText>
              <ThemedText type="label" themeColor="textSecondary">
                Reminders stop, but doses already logged stay in history.
              </ThemedText>
              {archive.error ? (
                <ThemedText type="label" themeColor="danger">
                  {errorMessage(archive.error)}
                </ThemedText>
              ) : null}
              <View style={styles.confirmRow}>
                <Button
                  variant="outline"
                  size="sm"
                  title="Cancel"
                  onPress={() => setConfirmArchive(false)}
                  style={styles.fill}
                />
                <Button
                  variant="danger"
                  size="sm"
                  icon="archive"
                  title="Archive"
                  loading={archive.isPending}
                  onPress={() => archive.mutate(undefined, { onSuccess: () => router.back() })}
                  style={styles.fill}
                />
              </View>
            </Card>
          ) : (
            <Button
              variant="ghost"
              icon="archive"
              title={`Archive ${medication.name}`}
              onPress={() => setConfirmArchive(true)}
            />
          )
        ) : null}
      </Screen>
    </>
  );
}

function ScheduleCard({ schedule, canEdit }: { schedule: Schedule; canEdit: boolean }) {
  const theme = useTheme();
  const remove = useDeleteSchedule(schedule.id);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const range = schedule.endDate
    ? `${formatDateOnly(schedule.startDate)} – ${formatDateOnly(schedule.endDate)}`
    : `From ${formatDateOnly(schedule.startDate)}`;

  return (
    <Card>
      <View style={styles.row}>
        <Icon name="repeat" size={20} color="primary" />
        <ThemedText type="bodyStrong" style={styles.fill}>
          {describeSchedule(schedule)}
        </ThemedText>
        {canEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit reminder times"
            hitSlop={8}
            onPress={() =>
              router.push({
                pathname: '/schedule/[scheduleId]/edit',
                params: { scheduleId: schedule.id },
              })
            }
            style={[styles.iconButton, { backgroundColor: theme.surfaceMuted }]}>
            <Icon name="edit" size={18} color="text" />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.row}>
        <Icon name="globe" size={16} color="textTertiary" />
        <ThemedText type="caption" themeColor="textSecondary">
          {describeTimeZone(schedule.timezone)} · {range}
        </ThemedText>
      </View>
      <View
        style={[
          styles.next,
          { backgroundColor: schedule.nextOccurrence ? theme.primarySoft : theme.surfaceMuted },
        ]}>
        <Icon
          name="bell"
          size={16}
          color={schedule.nextOccurrence ? 'onPrimarySoft' : 'textSecondary'}
        />
        <ThemedText
          type="label"
          themeColor={schedule.nextOccurrence ? 'onPrimarySoft' : 'textSecondary'}>
          {schedule.nextOccurrence
            ? `Next dose: ${describeOccurrence(schedule.nextOccurrence, schedule.timezone)}`
            : 'No upcoming doses'}
        </ThemedText>
      </View>

      {canEdit ? (
        confirmRemove ? (
          <View style={styles.confirm}>
            <ThemedText type="label" themeColor="textSecondary">
              Stop these reminders? Doses already logged stay in history.
            </ThemedText>
            {remove.error ? (
              <ThemedText type="label" themeColor="danger">
                {errorMessage(remove.error)}
              </ThemedText>
            ) : null}
            <View style={styles.confirmRow}>
              <Button
                variant="outline"
                size="sm"
                title="Keep"
                onPress={() => setConfirmRemove(false)}
                style={styles.fill}
              />
              <Button
                variant="danger"
                size="sm"
                icon="delete"
                title="Remove"
                loading={remove.isPending}
                onPress={() => remove.mutate()}
                style={styles.fill}
              />
            </View>
          </View>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            icon="delete"
            title="Remove these times"
            onPress={() => setConfirmRemove(true)}
            style={styles.start}
          />
        )
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  loading: { marginTop: Spacing.six },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    borderRadius: Radius.xl,
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroName: { color: '#FFFFFF', textAlign: 'center' },
  heroSub: { color: 'rgba(255,255,255,0.85)', textAlign: 'center' },
  section: { gap: Spacing.three - 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  next: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one + 2,
    borderRadius: Radius.pill,
  },
  emptySchedule: { alignItems: 'center', paddingVertical: Spacing.four, gap: Spacing.two },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch', marginTop: Spacing.two },
  start: { alignSelf: 'flex-start', marginLeft: -Spacing.two },
  confirm: { gap: Spacing.two },
  confirmRow: { flexDirection: 'row', gap: Spacing.three - 4, marginTop: Spacing.one },
});
