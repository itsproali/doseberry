import { describeAge, SPECIES_LABELS } from '@doseberry/shared';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useActiveHousehold } from '@/features/households/active-household';
import { useMedications } from '@/features/medications/medications-api';
import { PetAvatar } from '@/features/pets/pet-avatar';
import { usePets } from '@/features/pets/pets-api';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/form-errors';

const addPet = () => router.push('/pet/new');

export default function PetsScreen() {
  const theme = useTheme();
  const { household, isOwner } = useActiveHousehold();
  const pets = usePets(household?.id);
  const list = pets.data ?? [];

  const addButton = isOwner ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add a pet"
      onPress={addPet}
      android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
      style={[styles.fab, { backgroundColor: theme.primary }]}>
      <Icon name="add" size={24} color="onPrimary" />
    </Pressable>
  ) : null;

  return (
    <Screen
      title="Pets"
      subtitle={
        list.length > 0
          ? `${list.length} ${list.length === 1 ? 'pet' : 'pets'} in ${household?.name ?? 'your household'}`
          : 'Profiles, medications and schedules.'
      }
      action={list.length > 0 ? addButton : undefined}
      refreshControl={
        <RefreshControl
          refreshing={pets.isRefetching}
          onRefresh={() => void pets.refetch()}
          colors={[theme.primary]}
          progressBackgroundColor={theme.surface}
        />
      }>
      {pets.isPending ? (
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      ) : pets.error ? (
        <Card tone="muted" style={styles.error}>
          <ThemedText type="bodyStrong">Couldn’t load your pets</ThemedText>
          <ThemedText type="label" themeColor="textSecondary">
            {errorMessage(pets.error)}
          </ThemedText>
          <Button variant="tonal" size="sm" title="Try again" onPress={() => pets.refetch()} />
        </Card>
      ) : list.length === 0 ? (
        <EmptyState
          art="petTrio"
          title="Who are we caring for?"
          body="Dogs, cats, bunnies and every other kind of friend. Add a pet to start their medication plan."
          actionLabel={isOwner ? 'Add a pet' : undefined}
          onAction={isOwner ? addPet : undefined}
        />
      ) : (
        <View style={styles.list}>
          {list.map((pet, i) => (
            <Animated.View key={pet.id} entering={FadeInDown.delay(i * 60).duration(380)}>
              <Card
                accessibilityLabel={`${pet.name}, ${SPECIES_LABELS[pet.species]}`}
                onPress={() => router.push({ pathname: '/pet/[petId]', params: { petId: pet.id } })}
                style={styles.card}>
                <PetAvatar species={pet.species} size={64} />
                <View style={styles.cardText}>
                  <ThemedText type="headline" numberOfLines={1}>
                    {pet.name}
                  </ThemedText>
                  <ThemedText type="label" themeColor="textSecondary">
                    {SPECIES_LABELS[pet.species]}
                    {pet.birthDate ? ` · ${describeAge(pet.birthDate)}` : ''}
                  </ThemedText>
                  <MedicationTag petId={pet.id} />
                </View>
                <Icon name="chevronRight" size={22} color="textTertiary" />
              </Card>
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  );
}

/** "2 medications" / "No medications yet", from the pet's (cached) medication list. */
function MedicationTag({ petId }: { petId: string }) {
  const theme = useTheme();
  const { data } = useMedications(petId);
  if (!data) return null;
  const count = data.length;
  return (
    <View style={[styles.tag, { backgroundColor: theme.surfaceMuted }]}>
      <Icon name="pill" size={13} color="textSecondary" />
      <ThemedText type="caption" themeColor="textSecondary">
        {count === 0 ? 'No medications yet' : `${count} medication${count === 1 ? '' : 's'}`}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  error: { gap: Spacing.two, alignItems: 'flex-start' },
  list: { gap: Spacing.three - 4 },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three },
  cardText: { flex: 1, gap: Spacing.half },
  tag: {
    marginTop: Spacing.one,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  fab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
