import {
  createScheduleSchema,
  type CreateScheduleInput,
  MAX_INTERVAL_DAYS,
  type Medication,
  MIN_INTERVAL_DAYS,
  nextDoseWithin,
  type RecurrenceKind,
  type RecurrenceRule,
  WEEKDAY_SHORT,
} from '@doseberry/shared';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form-error';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { describeOccurrence, describeTimeZone } from '@/features/schedules/format';
import { TimesEditor } from '@/features/schedules/times-editor';
import { useHeaderInset } from '@/hooks/use-header-inset';
import { useTheme } from '@/hooks/use-theme';
import { deviceTimeZone, todayOnDevice } from '@/lib/format-date';
import { apiFieldErrors, errorMessage, fieldErrorsFrom } from '@/lib/form-errors';

const KINDS: { kind: RecurrenceKind; label: string }[] = [
  { kind: 'DAILY', label: 'Every day' },
  { kind: 'WEEKDAYS', label: 'Selected days' },
  { kind: 'INTERVAL', label: 'Every few days' },
];

const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Monday first, as most calendars show it. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

type ScheduleFormProps = {
  medication: Pick<Medication, 'name' | 'startDate' | 'endDate'>;
  initial?: RecurrenceRule;
  submitLabel: string;
  onSubmit: (values: CreateScheduleInput) => Promise<unknown>;
};

export function ScheduleForm({ medication, initial, submitLabel, onSubmit }: ScheduleFormProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const headerInset = useHeaderInset();
  const today = todayOnDevice();

  const [kind, setKind] = useState<RecurrenceKind>(initial?.recurrence.kind ?? 'DAILY');
  const [weekdays, setWeekdays] = useState<number[]>(
    initial?.recurrence.kind === 'WEEKDAYS' ? initial.recurrence.weekdays : [],
  );
  const [everyNDays, setEveryNDays] = useState(
    initial?.recurrence.kind === 'INTERVAL' ? initial.recurrence.everyNDays : 2,
  );
  const [times, setTimes] = useState<string[]>(initial?.times ?? ['08:00']);
  const [startDate, setStartDate] = useState<string | null>(
    initial?.startDate ?? (medication.startDate > today ? medication.startDate : today),
  );
  const [endDate, setEndDate] = useState<string | null>(
    initial ? (initial.endDate ?? null) : medication.endDate,
  );
  const [timezone, setTimezone] = useState(initial?.timezone ?? deviceTimeZone());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const draft = {
    timezone,
    times,
    recurrence:
      kind === 'WEEKDAYS'
        ? { kind, weekdays }
        : kind === 'INTERVAL'
          ? { kind, everyNDays }
          : { kind },
    startDate: startDate ?? '',
    endDate: endDate ?? undefined,
  };

  // Live preview of the next dose, so the person can check the schedule reads as intended.
  const parsedDraft = createScheduleSchema.safeParse(draft);
  const preview = parsedDraft.success
    ? nextDoseWithin(parsedDraft.data, medication, new Date())
    : undefined;

  const clear = (...fields: string[]) =>
    setErrors((prev) => {
      const next = { ...prev };
      for (const f of fields) delete next[f];
      return next;
    });

  async function submit() {
    setFormError(undefined);
    const parsed = parsedDraft;
    if (!parsed.success) {
      const next = fieldErrorsFrom(parsed.error.issues);
      if (next.startDate) next.startDate = 'Choose when reminders start';
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      const fields = apiFieldErrors(err);
      if (fields) setErrors(fields);
      else setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const phoneZone = deviceTimeZone();

  return (
    <ScrollView
      style={[styles.fill, { backgroundColor: theme.background, marginTop: headerInset }]}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}
      // iOS 26 headers are see-through (Liquid Glass): start content below them.
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled">
      <ThemedText themeColor="textSecondary">
        When should {medication.name} be given? Use the times from your vet’s instructions.
      </ThemedText>

      <View style={styles.group}>
        <ThemedText type="label" themeColor="textSecondary">
          How often
        </ThemedText>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {KINDS.map((k) => (
            <Chip
              key={k.kind}
              label={k.label}
              selected={kind === k.kind}
              onPress={() => {
                setKind(k.kind);
                clear('recurrence');
              }}
            />
          ))}
        </View>
      </View>

      {kind === 'WEEKDAYS' ? (
        <View style={styles.group}>
          <ThemedText type="label" themeColor="textSecondary">
            On these days
          </ThemedText>
          <View style={styles.chips}>
            {WEEK_ORDER.map((day) => (
              <Chip
                key={day}
                role="checkbox"
                label={WEEKDAY_SHORT[day]}
                accessibilityLabel={WEEKDAY_LONG[day]}
                selected={weekdays.includes(day)}
                error={!!errors.recurrence}
                onPress={() => {
                  setWeekdays((prev) =>
                    prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
                  );
                  clear('recurrence');
                }}
              />
            ))}
          </View>
          {errors.recurrence ? (
            <ThemedText type="caption" themeColor="danger">
              {errors.recurrence}
            </ThemedText>
          ) : null}
        </View>
      ) : null}

      {kind === 'INTERVAL' ? (
        <View style={styles.group}>
          <ThemedText type="label" themeColor="textSecondary">
            Repeat every
          </ThemedText>
          <View
            style={[styles.stepper, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <StepButton
              icon="remove"
              label="Fewer days"
              disabled={everyNDays <= MIN_INTERVAL_DAYS}
              onPress={() => setEveryNDays((n) => Math.max(MIN_INTERVAL_DAYS, n - 1))}
            />
            <View style={styles.stepValue} accessible accessibilityLiveRegion="polite">
              <ThemedText type="title">{everyNDays}</ThemedText>
              <ThemedText type="label" themeColor="textSecondary">
                days
              </ThemedText>
            </View>
            <StepButton
              icon="add"
              label="More days"
              disabled={everyNDays >= MAX_INTERVAL_DAYS}
              onPress={() => setEveryNDays((n) => Math.min(MAX_INTERVAL_DAYS, n + 1))}
            />
          </View>
          <ThemedText type="caption" themeColor="textTertiary">
            Counted from the start date.
          </ThemedText>
        </View>
      ) : null}

      <TimesEditor
        times={times}
        onChange={(next) => {
          setTimes(next);
          clear('times');
        }}
        error={errors.times}
      />

      <View style={styles.dates}>
        <View>
          <DateField
            label="Starts"
            icon="event"
            value={startDate}
            onChange={(v) => {
              setStartDate(v);
              clear('startDate', 'endDate');
            }}
            error={errors.startDate}
          />
        </View>
        <View>
          <DateField
            label="Ends (optional)"
            icon="eventEnd"
            value={endDate}
            onChange={(v) => {
              setEndDate(v);
              clear('endDate');
            }}
            error={errors.endDate}
            placeholder="Ongoing"
            clearable
            min={startDate ?? undefined}
          />
        </View>
      </View>

      <Card tone="muted" style={styles.zone}>
        <View style={styles.zoneRow}>
          <Icon name="globe" size={20} color="textSecondary" />
          <View style={styles.fill}>
            <ThemedText type="label" themeColor="textSecondary">
              Time zone
            </ThemedText>
            <ThemedText type="bodyStrong">{describeTimeZone(timezone)}</ThemedText>
          </View>
        </View>
        <ThemedText type="caption" themeColor="textSecondary">
          Stays on local time through daylight saving
        </ThemedText>
        {timezone !== phoneZone ? (
          <Button
            variant="outline"
            size="sm"
            icon="globe"
            title={`Use ${describeTimeZone(phoneZone)}`}
            onPress={() => setTimezone(phoneZone)}
          />
        ) : null}
      </Card>

      {errors.timezone ? <FormError message={errors.timezone} /> : null}

      <View
        style={[styles.preview, { backgroundColor: theme.primarySoft }]}
        accessible
        accessibilityLiveRegion="polite">
        <Icon name="bell" size={20} color="onPrimarySoft" />
        <ThemedText type="label" themeColor="onPrimarySoft" style={styles.fill}>
          {preview === undefined
            ? 'Finish the schedule to see the next dose.'
            : preview === null
              ? 'No upcoming doses with these dates.'
              : `Next dose: ${describeOccurrence(preview, timezone)}`}
        </ThemedText>
      </View>

      {formError ? <FormError message={formError} /> : null}

      <Button title={submitLabel} onPress={submit} loading={submitting} style={styles.submit} />
    </ScrollView>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'add' | 'remove';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.surfaceSelected, borderless: true }}
      style={[styles.stepButton, { opacity: disabled ? 0.4 : 1 }]}>
      <Icon name={icon} size={24} color="primary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: Spacing.four - 4, padding: Spacing.four - 4 },
  group: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.two,
    minHeight: 64,
  },
  stepButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  stepValue: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  dates: { gap: Spacing.four - 4 },
  zone: { gap: Spacing.two },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 4 },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    padding: Spacing.three - 2,
    borderRadius: Radius.md,
  },
  submit: { marginTop: Spacing.two },
});
