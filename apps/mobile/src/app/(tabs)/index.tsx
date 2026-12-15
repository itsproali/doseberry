import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { BrandGradient } from '@/components/brand-gradient';
import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icon';
import { Illustration } from '@/components/illustrations/illustration';
import { ListItem } from '@/components/list-item';
import { Logo } from '@/components/logo';
import { ProgressRing } from '@/components/progress-ring';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useActiveHousehold } from '@/features/households/active-household';
import { useMedications } from '@/features/medications/medications-api';
import { usePets } from '@/features/pets/pets-api';
import { useTheme } from '@/hooks/use-theme';

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const todayLabel = () =>
  new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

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
  const { household, isOwner } = useActiveHousehold();
  const pets = usePets(household?.id);
  const firstPet = pets.data?.[0];
  const medications = useMedications(firstPet?.id);
  const firstMedication = medications.data?.[0];
  const done = [!!firstPet, !!firstMedication, false];
  const subtitles = [
    firstPet ? `${firstPet.name} is all set` : undefined,
    firstMedication ? `${firstMedication.name} added` : undefined,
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
    undefined,
  ];
  // Occurrences arrive in M6; until then Today shows progress 0/0 and the setup guide.
  return (
    <Screen eyebrow={<Logo size={28} />}>
      <Animated.View entering={FadeInDown.duration(450)}>
        <BrandGradient style={styles.hero}>
          <View style={styles.heroText}>
            <ThemedText type="label" style={styles.heroMuted}>
              {todayLabel()}
            </ThemedText>
            <ThemedText type="title" style={styles.heroTitle}>
              {greeting()}
            </ThemedText>
            <View style={styles.heroChip}>
              <Icon name="sparkle" size={14} tintColor="#FFFFFF" />
              <ThemedText type="caption" style={styles.heroChipText}>
                No doses due today
              </ThemedText>
            </View>
          </View>
          <ProgressRing done={0} total={0} size={104} onBrand />
        </BrandGradient>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(450)}>
        <Card style={styles.setup}>
          <Illustration name="petPals" width={250} style={styles.setupArt} />
          <ThemedText type="headline">Let’s set up your first reminder</ThemedText>
          <ThemedText type="label" themeColor="textSecondary">
            Three quick steps and today’s doses will show up here.
          </ThemedText>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: Radius.xl,
    padding: Spacing.four - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 168,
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
