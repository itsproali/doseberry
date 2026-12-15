import { describeAge, SPECIES_LABELS } from '@doseberry/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { BrandGradient } from '@/components/brand-gradient';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Illustration } from '@/components/illustrations/illustration';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { usePetHistory } from '@/features/doses/doses-api';
import { HistoryList } from '@/features/doses/history-list';
import { useActiveHousehold } from '@/features/households/active-household';
import { MedicationCard } from '@/features/medications/medication-card';
import { useMedications } from '@/features/medications/medications-api';
import { formatDateOnly } from '@/lib/format-date';
import { PetAvatar } from '@/features/pets/pet-avatar';
import { useArchivePet, usePet } from '@/features/pets/pets-api';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/form-errors';

export default function PetScreen() {
  const theme = useTheme();
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const { data: pet, isPending, error } = usePet(petId);
  const { isOwner } = useActiveHousehold();
  const archive = useArchivePet(pet);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const medications = useMedications(pet?.id);
  const history = usePetHistory(pet?.id);
  const recent = history.data?.pages[0]?.items.slice(0, 5) ?? [];

  if (isPending) {
    return (
      <Screen underHeader>
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      </Screen>
    );
  }
  if (!pet) {
    return (
      <Screen underHeader>
        <EmptyState art="petTrio" title="Pet not found" body={errorMessage(error)} />
      </Screen>
    );
  }

  const addMedication = () =>
    router.push({ pathname: '/medication/new', params: { petId: pet.id } });

  const facts = [
    { icon: 'pets' as const, label: 'Species', value: SPECIES_LABELS[pet.species] },
    {
      icon: 'cake' as const,
      label: 'Age',
      value: pet.birthDate ? describeAge(pet.birthDate) : 'Unknown',
      sub: pet.birthDate ? formatDateOnly(pet.birthDate) : undefined,
    },
  ];

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: isOwner
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${pet.name}`}
                  hitSlop={10}
                  onPress={() =>
                    router.push({ pathname: '/pet/[petId]/edit', params: { petId: pet.id } })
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
            <View style={styles.avatarRing}>
              <PetAvatar species={pet.species} size={104} />
            </View>
            <ThemedText type="display" style={styles.heroName} numberOfLines={2}>
              {pet.name}
            </ThemedText>
            <View style={styles.heroChip}>
              <ThemedText type="caption" style={styles.heroChipText}>
                {SPECIES_LABELS[pet.species]}
                {pet.birthDate ? ` · ${describeAge(pet.birthDate)}` : ''}
              </ThemedText>
            </View>
          </BrandGradient>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(400)} style={styles.facts}>
          {facts.map((fact) => (
            <Card key={fact.label} style={styles.fact}>
              <Icon name={fact.icon} size={20} color="primary" />
              <ThemedText type="caption" themeColor="textSecondary">
                {fact.label}
              </ThemedText>
              <ThemedText type="headline">{fact.value}</ThemedText>
              {fact.sub ? (
                <ThemedText type="caption" themeColor="textTertiary">
                  {fact.sub}
                </ThemedText>
              ) : null}
            </Card>
          ))}
        </Animated.View>

        {pet.notes ? (
          <Animated.View entering={FadeInDown.delay(140).duration(400)}>
            <Card>
              <View style={styles.row}>
                <Icon name="notes" size={18} color="textSecondary" />
                <ThemedText type="label" themeColor="textSecondary">
                  Notes
                </ThemedText>
              </View>
              <ThemedText>{pet.notes}</ThemedText>
            </Card>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText type="headline" style={styles.fill}>
              Medications
            </ThemedText>
            {isOwner && !pet.archivedAt && medications.data?.length ? (
              <Button variant="ghost" size="sm" icon="add" title="Add" onPress={addMedication} />
            ) : null}
          </View>
          {medications.isPending ? (
            <ActivityIndicator color={theme.primary} />
          ) : medications.data?.length ? (
            medications.data.map((m) => <MedicationCard key={m.id} medication={m} />)
          ) : (
            <Card style={styles.meds}>
              <Illustration name="doseLog" width={200} float={false} />
              <ThemedText type="headline" style={styles.center}>
                No medications yet
              </ThemedText>
              {medications.error ? (
                <ThemedText type="label" themeColor="danger" style={styles.center}>
                  {errorMessage(medications.error)}
                </ThemedText>
              ) : null}
              {isOwner && !pet.archivedAt && !medications.error ? (
                <Button
                  icon="add"
                  title="Add a medication"
                  onPress={addMedication}
                  style={styles.stretch}
                />
              ) : null}
            </Card>
          )}
        </Animated.View>

        {recent.length > 0 ? (
          <Animated.View entering={FadeInDown.delay(260).duration(400)} style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText type="headline" style={styles.fill}>
                Recent doses
              </ThemedText>
              <Button
                variant="ghost"
                size="sm"
                title="See all"
                onPress={() =>
                  router.push({ pathname: '/pet/[petId]/history', params: { petId: pet.id } })
                }
              />
            </View>
            <HistoryList items={recent} showPet={false} />
          </Animated.View>
        ) : null}

        {isOwner ? (
          confirmArchive ? (
            <Card tone="muted" style={styles.confirm}>
              <ThemedText type="bodyStrong">Archive {pet.name}?</ThemedText>
              <ThemedText type="label" themeColor="textSecondary">
                History is kept.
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
              title={`Archive ${pet.name}`}
              onPress={() => setConfirmArchive(true)}
            />
          )
        ) : null}
      </Screen>
    </>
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
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  avatarRing: {
    padding: 5,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  heroName: { color: '#FFFFFF', textAlign: 'center' },
  heroChip: {
    paddingHorizontal: Spacing.three - 4,
    paddingVertical: Spacing.one + 1,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  heroChipText: { color: '#FFFFFF', fontWeight: 600 },
  facts: { flexDirection: 'row', gap: Spacing.three - 4 },
  fact: { flex: 1, gap: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  meds: { alignItems: 'center', paddingVertical: Spacing.four },
  section: { gap: Spacing.three - 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  stretch: { alignSelf: 'stretch', marginTop: Spacing.two },
  center: { textAlign: 'center' },
  confirm: { gap: Spacing.two },
  confirmRow: { flexDirection: 'row', gap: Spacing.three - 4, marginTop: Spacing.one },
});
