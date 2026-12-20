import { createPetSchema, type Species } from '@doseberry/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import { BirthDateField } from '@/features/pets/birth-date-field';
import { SpeciesPicker } from '@/features/pets/species-picker';
import { useHeaderInset } from '@/hooks/use-header-inset';
import { useTheme } from '@/hooks/use-theme';
import { apiFieldErrors, errorMessage, fieldErrorsFrom } from '@/lib/form-errors';

export type PetFormValues = {
  name: string;
  species: Species;
  birthDate: string | null;
  notes: string | null;
};

type PetFormProps = {
  initial?: Partial<PetFormValues>;
  submitLabel: string;
  onSubmit: (values: PetFormValues) => Promise<unknown>;
};

export function PetForm({ initial, submitLabel, onSubmit }: PetFormProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const headerInset = useHeaderInset();
  const [name, setName] = useState(initial?.name ?? '');
  const [species, setSpecies] = useState<Species | undefined>(initial?.species);
  const [birthDate, setBirthDate] = useState<string | null>(initial?.birthDate ?? null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  // A new pet needs a species and a name; the rest can wait (M20).
  const [moreOpen, setMoreOpen] = useState(!!initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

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
    const parsed = createPetSchema.safeParse({
      name,
      species,
      birthDate: birthDate ?? undefined,
      notes: notes.trim() || undefined,
    });
    if (!parsed.success) {
      const next = fieldErrorsFrom(parsed.error.issues);
      if (next.species) next.species = 'Choose a species';
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit({
        name: parsed.data.name,
        species: parsed.data.species,
        birthDate: parsed.data.birthDate ?? null,
        notes: parsed.data.notes ?? null,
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
        <SpeciesPicker
          value={species}
          onChange={edit('species', setSpecies)}
          error={errors.species}
        />
        <TextField
          label="Name"
          icon="pets"
          value={name}
          onChangeText={edit('name', setName)}
          error={errors.name}
          placeholder="e.g. Milo"
          autoCapitalize="words"
          returnKeyType="next"
          maxLength={60}
        />
        {moreOpen || errors.birthDate || errors.notes ? (
          <>
            <BirthDateField
              value={birthDate}
              onChange={edit('birthDate', setBirthDate)}
              error={errors.birthDate}
            />
            <TextField
              label="Notes (optional)"
              icon="notes"
              value={notes}
              onChangeText={edit('notes', setNotes)}
              error={errors.notes}
              hint="e.g. “takes pills in cheese”"
              placeholder="Allergies, habits, vet details…"
              multiline
              maxLength={1000}
              style={styles.notes}
            />
          </>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            icon="add"
            title="Add more details"
            accessibilityHint="Birth date and notes"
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
  notes: { minHeight: 96, textAlignVertical: 'top' },
  submit: { marginTop: Spacing.two },
});
