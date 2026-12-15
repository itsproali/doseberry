import { addDays, type DoseItem, localDateIn } from '@doseberry/shared';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { type QueuedDose, useDoseQueue } from '@/features/sync/dose-queue';
import { useTheme } from '@/hooks/use-theme';
import { deviceTimeZone, formatShortDate } from '@/lib/format-date';

import { describeActor } from './format';

function dayLabel(date: string, today: string) {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  return formatShortDate(date);
}

/**
 * Dose history grouped by day on this phone. Reported outcomes show who logged them;
 * unreported past doses show as "Missed" with the dashed, inferred style (PRD §16.11).
 */
export function HistoryList({ items, showPet = true }: { items: DoseItem[]; showPet?: boolean }) {
  const queue = useDoseQueue();
  const queued = new Map(queue.map((e) => [e.occurrenceKey, e]));
  const zone = deviceTimeZone();
  const today = localDateIn(new Date(), zone);

  const groups: { date: string; items: DoseItem[] }[] = [];
  for (const item of items) {
    const date = localDateIn(new Date(item.scheduledForUtc), zone);
    const last = groups.at(-1);
    if (last?.date === date) last.items.push(item);
    else groups.push({ date, items: [item] });
  }

  return groups.map((group) => (
    <View key={group.date} style={styles.group}>
      <ThemedText type="label" themeColor="textSecondary">
        {dayLabel(group.date, today)}
      </ThemedText>
      <Card style={styles.card}>
        {group.items.map((item, i) => (
          <Fragment key={item.key}>
            {i > 0 ? <Divider /> : null}
            <HistoryRow item={item} queued={queued.get(item.key)} showPet={showPet} />
          </Fragment>
        ))}
      </Card>
    </View>
  ));
}

function HistoryRow({
  item,
  queued,
  showPet,
}: {
  item: DoseItem;
  queued: QueuedDose | undefined;
  showPet: boolean;
}) {
  const theme = useTheme();
  const { user } = useSession();
  const pending = queued?.state === 'pending';
  const status = pending ? queued.status : item.event?.status;
  const time = new Date(item.scheduledForUtc).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  const who = item.event && !pending ? describeActor(item.event.recordedBy, user?.id) : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/dose/[occurrenceId]', params: { occurrenceId: item.key } })
      }
      android_ripple={{ color: theme.surfaceSelected }}
      style={styles.row}>
      <ThemedText type="label" themeColor="textSecondary" style={styles.time}>
        {time}
      </ThemedText>
      <View style={styles.text}>
        <ThemedText type="bodyStrong" numberOfLines={1}>
          {item.medicationName}
        </ThemedText>
        {showPet || who ? (
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {[showPet ? item.petName : null, who].filter(Boolean).join(' · ')}
          </ThemedText>
        ) : null}
      </View>
      {status ? (
        <StatusPill status={status === 'GIVEN' ? 'given' : 'skipped'} pending={pending} />
      ) : (
        <StatusPill status="overdue" label="Missed" />
      )}
    </Pressable>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  card: { paddingVertical: Spacing.one, paddingHorizontal: 0, gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three - 4,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    minHeight: 56,
  },
  time: { width: 68, fontVariant: ['tabular-nums'] },
  text: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.three },
});
