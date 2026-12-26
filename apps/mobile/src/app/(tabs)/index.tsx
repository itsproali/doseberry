import type { DoseItem } from '@doseberry/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BrandGradient } from '@/components/brand-gradient';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { Icon, type IconName } from '@/components/icon';
import { Illustration } from '@/components/illustrations/illustration';
import { ListItem } from '@/components/list-item';
import { Logo } from '@/components/logo';
import { ProgressRing } from '@/components/progress-ring';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Glows, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { DoseRow } from '@/features/doses/dose-row';
import { type Undo, UndoBar } from '@/features/doses/undo-bar';
import { effectiveStatus, useDosesWindow } from '@/features/doses/doses-api';
import { describeDoseTime, deviceDayWindow, useNow } from '@/features/doses/format';
import { useActiveHousehold } from '@/features/households/active-household';
import { useMedications } from '@/features/medications/medications-api';
import { usePets } from '@/features/pets/pets-api';
import { ReminderStatusCard } from '@/features/reminders/reminder-status-card';
import { useReminders } from '@/features/reminders/reminders-provider';
import { type QueuedDose, undoDose, useDoseQueue } from '@/features/sync/dose-queue';
import { SyncStatus } from '@/features/sync/sync-status';
import { useTheme } from '@/hooks/use-theme';
import { deviceTimeZone } from '@/lib/format-date';
import { errorMessage } from '@/lib/form-errors';
import { haptics } from '@/lib/haptics';
import { enterUp } from '@/lib/motion';

// "Good night" is a goodbye, so late-night opens keep saying "Good evening".
function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Good evening';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const todayLabel = (now: Date) =>
  now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

type Sections = { attention: DoseItem[]; later: DoseItem[]; done: DoseItem[] };

function sortDoses(doses: DoseItem[], queue: QueuedDose[], now: Date): Sections {
  const sections: Sections = { attention: [], later: [], done: [] };
  const queued = new Map(queue.map((e) => [e.occurrenceKey, e]));
  for (const dose of doses) {
    const status = effectiveStatus(dose, queued.get(dose.key), now);
    if (status === 'due' || status === 'overdue') sections.attention.push(dose);
    else if (status === 'upcoming') sections.later.push(dose);
    else sections.done.push(dose);
  }
  return sections;
}

/** The line under the greeting: what needs doing next. */
function heroMessage(doses: DoseItem[] | undefined, sections: Sections): string {
  if (!doses) return 'Loading today’s doses…';
  if (doses.length === 0) return 'No doses due today';
  if (sections.attention.length === 1) return '1 dose needs attention';
  if (sections.attention.length > 1) return `${sections.attention.length} doses need attention`;
  const next = sections.later[0];
  if (next) return `Next: ${describeDoseTime(next)} · ${next.medicationName}`;
  return 'All done for today';
}

type Step = { title: string; body: string; icon: IconName; tint: ThemeColor; soft: ThemeColor };

const STEPS: Step[] = [
  {
    title: 'Add a pet',
    body: 'Name and species is enough',
    icon: 'pets',
    tint: 'primary',
    soft: 'primarySoft',
  },
  {
    title: 'Add a medication',
    body: 'From your vet’s instructions',
    icon: 'pill',
    tint: 'accent',
    soft: 'surfaceMuted',
  },
  {
    title: 'Turn on reminders',
    body: 'We’ll nudge you at dose time',
    icon: 'bell',
    tint: 'success',
    soft: 'successSoft',
  },
];

export default function TodayScreen() {
  const theme = useTheme();
  const now = useNow();
  const { household, isOwner } = useActiveHousehold();
  const { permission, askOnce } = useReminders();

  // The day on this phone; the query key changes at midnight or when the timezone changes.
  const zone = deviceTimeZone();
  const today = useMemo(() => now.toDateString(), [now]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute only when the day or zone changes
  const day = useMemo(() => deviceDayWindow(), [today, zone]);
  const doses = useDosesWindow(household?.id, day.from, day.to);
  const queue = useDoseQueue();
  const sections = useMemo(() => sortDoses(doses.data ?? [], queue, now), [doses.data, queue, now]);
  const total = doses.data?.length ?? 0;

  // The last Given/Skip tapped here, while it can still be taken back.
  const [undo, setUndo] = useState<Undo | null>(null);
  const closeUndo = useCallback(() => setUndo(null), []);
  const onMarked = useCallback((entry: QueuedDose) => {
    setUndo({
      id: entry.id,
      message: entry.status === 'GIVEN' ? 'Marked given' : 'Skipped',
      onUndo: () => {
        haptics.undone();
        void undoDose(entry.id);
      },
    });
  }, []);

  const pets = usePets(household?.id);
  const firstPet = pets.data?.[0];
  const medications = useMedications(firstPet?.id);
  const firstMedication = medications.data?.[0];
  const remindersOn = permission?.state === 'granted';
  const setupDone = !!firstPet && !!firstMedication;
  const done = [!!firstPet, !!firstMedication, remindersOn];
  // Caregivers skip the setup steps: they're asked once they first see a medication here.
  useFocusEffect(
    useCallback(() => {
      if (setupDone) askOnce();
    }, [setupDone, askOnce]),
  );
  const subtitles = [
    firstPet ? `${firstPet.name} is all set` : undefined,
    firstMedication ? `${firstMedication.name} added` : undefined,
    remindersOn ? 'On for this phone' : undefined,
  ];
  const actions: ((() => void) | undefined)[] = [
    !firstPet
      ? isOwner
        ? () => router.push('/pet/new')
        : undefined
      : () => router.push({ pathname: '/pet/[petId]', params: { petId: firstPet.id } }),
    firstMedication
      ? () =>
          router.push({
            pathname: '/medication/[medicationId]',
            params: { medicationId: firstMedication.id },
          })
      : firstPet && isOwner
        ? () => router.push({ pathname: '/medication/new', params: { petId: firstPet.id } })
        : undefined,
    () => router.push('/reminders'),
  ];

  return (
    <View style={styles.fill}>
      <Screen
        eyebrow={
          <View style={styles.eyebrow}>
            <Logo size={28} />
            <SyncStatus />
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={doses.isRefetching}
            onRefresh={() => void doses.refetch()}
            colors={[theme.primary]}
            tintColor={theme.primary}
          />
        }>
        <Animated.View entering={enterUp(0, 450)}>
          <BrandGradient style={styles.hero}>
            <View style={styles.heroText}>
              <ThemedText type="label" style={styles.heroMuted}>
                {todayLabel(now)}
              </ThemedText>
              <ThemedText
                type="title"
                style={styles.heroTitle}
                numberOfLines={1}
                adjustsFontSizeToFit>
                {greeting(now)}
              </ThemedText>
              <View style={styles.heroChip}>
                <Icon name="sparkle" size={14} tintColor="#FFFFFF" />
                <ThemedText type="caption" style={styles.heroChipText}>
                  {heroMessage(doses.data, sections)}
                </ThemedText>
              </View>
            </View>
            <ProgressRing done={sections.done.length} total={total} size={104} onBrand />
          </BrandGradient>
        </Animated.View>

        {doses.error ? (
          <View style={styles.section}>
            <FormError message={errorMessage(doses.error)} />
            <Button
              variant="outline"
              size="sm"
              title="Try again"
              onPress={() => void doses.refetch()}
            />
          </View>
        ) : null}

        <DoseSection
          title="Needs attention"
          doses={sections.attention}
          now={now}
          onMarked={onMarked}
        />
        <DoseSection title="Later today" doses={sections.later} now={now} onMarked={onMarked} />
        <DoseSection title="Done" doses={sections.done} now={now} onMarked={onMarked} />

        {setupDone ? (
          <>
            {doses.data && total === 0 ? (
              <Card style={styles.quiet}>
                <Icon name="checkCircle" size={28} color="success" />
                <ThemedText type="bodyStrong">Nothing due today</ThemedText>
              </Card>
            ) : null}
            <ReminderStatusCard />
          </>
        ) : (
          <Animated.View entering={enterUp(120, 450)}>
            <Card style={styles.setup}>
              <Illustration name="petPals" width={250} style={styles.setupArt} />
              <ThemedText type="headline">Set up your first reminder</ThemedText>
              <View style={styles.steps}>
                {STEPS.map((step, i) => (
                  <ListItem
                    key={step.title}
                    title={`${i + 1}. ${step.title}`}
                    subtitle={subtitles[i] ?? step.body}
                    onPress={actions[i]}
                    trailing={
                      done[i] ? <Icon name="checkCircle" size={24} color="success" /> : undefined
                    }
                    leading={
                      <View style={[styles.stepIcon, { backgroundColor: theme[step.soft] }]}>
                        <Icon name={step.icon} size={22} color={step.tint} />
                      </View>
                    }
                  />
                ))}
              </View>
            </Card>
          </Animated.View>
        )}
      </Screen>
      <UndoBar undo={undo} onClose={closeUndo} />
    </View>
  );
}

function DoseSection({
  title,
  doses,
  now,
  onMarked,
}: {
  title: string;
  doses: DoseItem[];
  now: Date;
  onMarked: (entry: QueuedDose) => void;
}) {
  if (doses.length === 0) return null;
  return (
    <Animated.View entering={enterUp()} style={styles.section}>
      <ThemedText type="headline">{title}</ThemedText>
      {doses.map((dose) => (
        <DoseRow key={dose.key} dose={dose} now={now} onMarked={onMarked} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: {
    borderRadius: Radius.xl,
    padding: Spacing.four - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 168,
    boxShadow: Glows.primary,
  },
  heroText: { flex: 1, gap: Spacing.one },
  heroMuted: { color: 'rgba(255,255,255,0.82)' },
  heroTitle: { color: '#FFFFFF' },
  heroChip: {
    marginTop: Spacing.two,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one + 1,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  heroChipText: { color: '#FFFFFF', fontWeight: 600 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { gap: Spacing.three - 4 },
  quiet: { alignItems: 'center', paddingVertical: Spacing.four, gap: Spacing.two },
  center: { textAlign: 'center' },
  setup: { padding: Spacing.four - 4, gap: Spacing.two },
  setupArt: { alignSelf: 'center', marginBottom: Spacing.one },
  steps: { marginTop: Spacing.two },
  stepIcon: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
