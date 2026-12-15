import { createPetSchema, type Species } from '@doseberry/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { BirthDateField } from '@/features/pets/birth-date-field';
import { SpeciesPicker } from '@/features/pets/species-picker';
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
  const [name, setName] = useState(initial?.name ?? '');
  const [species, setSpecies] = useState<Species | undefined>(initial?.species);
  const [birthDate, setBirthDate] = useState<string | null>(initial?.birthDate ?? null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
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
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        style={[styles.fill, { backgroundColor: theme.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}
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
          hint="Anything a caregiver should know, like “takes pills in cheese”."
          placeholder="Allergies, habits, vet details…"
          multiline
          maxLength={1000}
          style={styles.notes}
        />

        {formError ? (
          <View
            style={[styles.formError, { backgroundColor: theme.dangerSoft }]}
            accessibilityRole="alert">
            <Icon name="alert" size={18} color="danger" />
            <ThemedText type="label" themeColor="danger" style={styles.fill}>
              {formError}
            </ThemedText>
          </View>
        ) : null}

        <Button title={submitLabel} onPress={submit} loading={submitting} style={styles.submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: Spacing.four - 4, padding: Spacing.four - 4 },
  notes: { minHeight: 96, textAlignVertical: 'top' },
  formError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three - 4,
    borderRadius: Radius.md,
  },
  submit: { marginTop: Spacing.two },
});
