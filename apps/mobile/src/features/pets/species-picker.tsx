import { SPECIES, SPECIES_LABELS, type Species } from '@doseberry/shared';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { PetAvatar } from '@/features/pets/pet-avatar';
import { useTheme } from '@/hooks/use-theme';

type SpeciesPickerProps = {
  value: Species | undefined;
  onChange: (species: Species) => void;
  error?: string;
};

export function SpeciesPicker({ value, onChange, error }: SpeciesPickerProps) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      <ThemedText type="label" themeColor="textSecondary">
        Species
      </ThemedText>
      <View style={styles.row} accessibilityRole="radiogroup">
        {SPECIES.map((species) => {
          const selected = value === species;
          return (
            <Pressable
              key={species}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={SPECIES_LABELS[species]}
              onPress={() => onChange(species)}
              android_ripple={{ color: theme.surfaceSelected, borderless: false }}
              style={[
                styles.tile,
                {
                  backgroundColor: selected ? theme.primarySoft : theme.surface,
                  borderColor: selected ? theme.primary : error ? theme.danger : theme.border,
                  borderWidth: selected ? 2 : 1,
                },
              ]}>
              <PetAvatar species={species} size={52} />
              <ThemedText type="label" themeColor={selected ? 'onPrimarySoft' : 'text'}>
                {SPECIES_LABELS[species]}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <ThemedText type="caption" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two - 2 },
  row: { flexDirection: 'row', gap: Spacing.two + 2 },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingVertical: Spacing.three - 2,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
});
