import {
  createMedicationSchema,
  MEDICATION_FORM_LABELS,
  MEDICATION_FORMS,
  type MedicationForm as MedicationFormKind,
} from '@doseberry/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { VetLabelNote } from '@/features/medications/vet-label-note';
import { useHeaderInset } from '@/hooks/use-header-inset';
import { useTheme } from '@/hooks/use-theme';
import { todayOnDevice } from '@/lib/format-date';
import { apiFieldErrors, errorMessage, fieldErrorsFrom } from '@/lib/form-errors';

export type MedicationFormValues = {
  name: string;
  strength: string | null;
  form: MedicationFormKind | null;
  instructions: string;
  notes: string | null;
  startDate: string;
  endDate: string | null;
};

type MedicationFormProps = {
  initial?: Partial<MedicationFormValues>;
  submitLabel: string;
  onSubmit: (values: MedicationFormValues) => Promise<unknown>;
};

export function MedicationForm({ initial, submitLabel, onSubmit }: MedicationFormProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const headerInset = useHeaderInset();
  const [name, setName] = useState(initial?.name ?? '');
  const [strength, setStrength] = useState(initial?.strength ?? '');
  const [form, setForm] = useState<MedicationFormKind | null>(initial?.form ?? null);
  const [instructions, setInstructions] = useState(initial?.instructions ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [startDate, setStartDate] = useState<string | null>(initial?.startDate ?? todayOnDevice());
  const [endDate, setEndDate] = useState<string | null>(initial?.endDate ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  // New medications ask only what a first reminder needs; editing shows every field (M20).
  const [moreOpen, setMoreOpen] = useState(!!initial);
  // An error in a hidden field opens the section so it can be seen.
  const showMore = moreOpen || !!(errors.strength || errors.form || errors.endDate || errors.notes);

  /** Wraps a setter so editing a field clears its error. */
  const edit =
    <T,>(field: string, set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setErrors((prev) => {
        if (!prev[field]) return prev;
        const { [field]: _removed, ...rest } = prev;
        return rest;
      });
    };

  async function submit() {
    setFormError(undefined);
    const parsed = createMedicationSchema.safeParse({
      name,
      strength: strength.trim() || undefined,
      form: form ?? undefined,
      instructions,
      notes: notes.trim() || undefined,
      startDate: startDate ?? '',
      endDate: endDate ?? undefined,
    });
    if (!parsed.success) {
      const next = fieldErrorsFrom(parsed.error.issues);
      if (next.startDate) next.startDate = 'Choose when the medication starts';
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit({
        name: parsed.data.name,
        strength: parsed.data.strength ?? null,
        form: parsed.data.form ?? null,
        instructions: parsed.data.instructions,
        notes: parsed.data.notes ?? null,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate ?? null,
      });
    } catch (err) {
      const fields = apiFieldErrors(err);
      if (fields) setErrors(fields);
      else setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.fill, { paddingTop: headerInset }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        style={[styles.fill, { backgroundColor: theme.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}
        // iOS 26 headers are see-through (Liquid Glass): start content below them.
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled">
        <VetLabelNote />

        <TextField
          label="Name"
          icon="pill"
          value={name}
          onChangeText={edit('name', setName)}
          error={errors.name}
          placeholder="As written on the label"
          autoCapitalize="words"
          maxLength={80}
        />
        <TextField
          label="Vet’s instructions"
          icon="instructions"
          value={instructions}
          onChangeText={edit('instructions', setInstructions)}
          error={errors.instructions}
          hint="Exactly as your vet wrote them"
          placeholder="e.g. One tablet twice a day with food"
          multiline
          maxLength={2000}
          style={styles.multiline}
        />

        <View style={styles.dates}>
          <View>
            <DateField
              label="Starts"
              icon="event"
              value={startDate}
              onChange={edit('startDate', setStartDate)}
              error={errors.startDate}
            />
          </View>
        </View>

        {showMore ? (
          <>
            <TextField
              label="Strength (optional)"
              icon="strength"
              value={strength}
              onChangeText={edit('strength', setStrength)}
              error={errors.strength}
              placeholder="e.g. 16 mg"
              autoCapitalize="none"
              maxLength={40}
            />

            <View style={styles.group}>
              <ThemedText type="label" themeColor="textSecondary">
                Form (optional)
              </ThemedText>
              <View style={styles.chips} accessibilityRole="radiogroup">
                {MEDICATION_FORMS.map((kind) => (
                  <Chip
                    key={kind}
                    label={MEDICATION_FORM_LABELS[kind]}
                    selected={form === kind}
                    // Tapping the selected form again clears it, since it's optional.
                    onPress={() => edit('form', setForm)(form === kind ? null : kind)}
                  />
                ))}
              </View>
              {errors.form ? (
                <ThemedText type="caption" themeColor="danger">
                  {errors.form}
                </ThemedText>
              ) : null}
            </View>

            <DateField
              label="Ends (optional)"
              icon="eventEnd"
              value={endDate}
              onChange={edit('endDate', setEndDate)}
              error={errors.endDate}
              placeholder="Ongoing"
              clearable
              min={startDate ?? undefined}
            />
            <TextField
              label="Notes (optional)"
              icon="notes"
              value={notes}
              onChangeText={edit('notes', setNotes)}
              error={errors.notes}
              placeholder="Refill reminders, how to give it…"
              multiline
              maxLength={1000}
              style={styles.multiline}
            />
          </>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            icon="add"
            title="Add more details"
            accessibilityHint="Strength, form, end date and notes"
            onPress={() => setMoreOpen(true)}
          />
        )}

        {formError ? <FormError message={formError} /> : null}

        <Button title={submitLabel} onPress={submit} loading={submitting} style={styles.submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: Spacing.four - 4, padding: Spacing.four - 4 },
  group: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  dates: { gap: Spacing.four - 4 },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  submit: { marginTop: Spacing.two },
});
