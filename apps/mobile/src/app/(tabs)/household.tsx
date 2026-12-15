import { householdNameSchema, type HouseholdMemberView } from '@doseberry/shared';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { BrandGradient } from '@/components/brand-gradient';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { Illustration } from '@/components/illustrations/illustration';
import { ListItem } from '@/components/list-item';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useActiveHousehold } from '@/features/households/active-household';
import { useHouseholdDetail, useRenameHousehold } from '@/features/households/households-api';
import { useTheme } from '@/hooks/use-theme';
import { config } from '@/lib/config';
import { apiFieldErrors, errorMessage } from '@/lib/form-errors';

const ROLE_LABEL = { OWNER: 'Owner', CAREGIVER: 'Caregiver' } as const;

export default function HouseholdScreen() {
  const theme = useTheme();
  const { user, signOut } = useSession();
  const { household, isOwner } = useActiveHousehold();
  const detail = useHouseholdDetail(household?.id);
  const [editing, setEditing] = useState(false);

  const members = detail.data?.members ?? [];

  return (
    <Screen
      title="Household"
      subtitle="The people who share your pets’ care."
      refreshControl={
        <RefreshControl
          refreshing={detail.isRefetching}
          onRefresh={() => void detail.refetch()}
          colors={[theme.primary]}
          progressBackgroundColor={theme.surface}
        />
      }>
      <Animated.View entering={FadeInDown.duration(400)}>
        <BrandGradient style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroIcon}>
              <Icon name="home" size={22} tintColor="#FFFFFF" />
            </View>
            {isOwner && !editing ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Rename household"
                hitSlop={8}
                onPress={() => setEditing(true)}
                style={styles.heroIcon}>
                <Icon name="edit" size={18} tintColor="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
          <ThemedText type="title" style={styles.white} numberOfLines={2}>
            {household?.name ?? 'Your household'}
          </ThemedText>
          <ThemedText type="label" style={styles.whiteSoft}>
            {household ? `You’re the ${ROLE_LABEL[household.role].toLowerCase()}` : 'Loading…'}
            {members.length > 0
              ? ` · ${members.length} ${members.length === 1 ? 'member' : 'members'}`
              : ''}
          </ThemedText>
        </BrandGradient>
      </Animated.View>

      {editing && household ? (
        <RenameCard
          householdId={household.id}
          initialName={household.name}
          onDone={() => setEditing(false)}
        />
      ) : null}

      <ThemedText type="label" themeColor="textSecondary" style={styles.section}>
        Members
      </ThemedText>
      <Animated.View entering={FadeInDown.delay(80).duration(400)}>
        <Card style={styles.members}>
          {detail.isPending ? (
            <ActivityIndicator color={theme.primary} style={styles.loading} />
          ) : detail.error ? (
            <ThemedText type="label" themeColor="danger">
              {errorMessage(detail.error)}
            </ThemedText>
          ) : (
            members.map((m) => (
              <MemberRow key={m.userId} member={m} isYou={m.userId === user?.id} />
            ))
          )}
        </Card>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(140).duration(400)}>
        <Card style={styles.invite}>
          <Illustration name="careCircle" width={220} float={false} />
          <ThemedText type="headline" style={styles.center}>
            Share the care
          </ThemedText>
          <ThemedText type="label" themeColor="textSecondary" style={styles.center}>
            Invite a partner, family member or pet sitter so everyone knows when a dose was given.
            Invitations are coming in the next update.
          </ThemedText>
          <Button variant="tonal" icon="personAdd" title="Invite a caregiver" disabled />
        </Card>
      </Animated.View>

      <ThemedText type="label" themeColor="textSecondary" style={styles.section}>
        Account
      </ThemedText>
      <Card>
        <ListItem
          leading={<Initial email={user?.email ?? ''} />}
          title={user?.email ?? ''}
          subtitle="Signed in on this device"
        />
      </Card>
      {__DEV__ ? (
        <ThemedText type="caption" themeColor="textTertiary">
          API: {config.apiUrl}
        </ThemedText>
      ) : null}
      <Button variant="outline" icon="logout" title="Sign out" onPress={signOut} />
    </Screen>
  );
}

function RenameCard(props: { householdId: string; initialName: string; onDone: () => void }) {
  const rename = useRenameHousehold(props.householdId);
  const [name, setName] = useState(props.initialName);
  const [error, setError] = useState<string>();

  async function save() {
    const parsed = householdNameSchema.safeParse(name);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    try {
      await rename.mutateAsync({ name: parsed.data });
      props.onDone();
    } catch (err) {
      setError(apiFieldErrors(err)?.name ?? errorMessage(err));
    }
  }

  return (
    <Card style={styles.rename}>
      <TextField
        label="Household name"
        icon="home"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(undefined);
        }}
        error={error}
        autoFocus
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <View style={styles.renameRow}>
        <Button
          variant="outline"
          size="sm"
          title="Cancel"
          onPress={props.onDone}
          style={styles.fill}
        />
        <Button
          size="sm"
          title="Save"
          loading={rename.isPending}
          onPress={save}
          style={styles.fill}
        />
      </View>
    </Card>
  );
}

function Initial({ email }: { email: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
      <ThemedText type="headline" themeColor="onPrimarySoft">
        {email.charAt(0).toUpperCase()}
      </ThemedText>
    </View>
  );
}

function MemberRow({ member, isYou }: { member: HouseholdMemberView; isYou: boolean }) {
  const theme = useTheme();
  const owner = member.role === 'OWNER';
  return (
    <ListItem
      leading={<Initial email={member.email} />}
      title={member.email}
      subtitle={`${isYou ? 'You · ' : ''}Joined ${new Date(member.joinedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`}
      trailing={
        <View
          style={[
            styles.role,
            { backgroundColor: owner ? theme.primarySoft : theme.surfaceMuted },
          ]}>
          {owner ? <Icon name="star" size={12} color="onPrimarySoft" /> : null}
          <ThemedText type="caption" themeColor={owner ? 'onPrimarySoft' : 'textSecondary'}>
            {ROLE_LABEL[member.role]}
          </ThemedText>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { borderRadius: Radius.xl, padding: Spacing.four - 4, gap: Spacing.one },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  white: { color: '#FFFFFF' },
  whiteSoft: { color: 'rgba(255,255,255,0.85)' },
  section: { marginTop: Spacing.two },
  members: { paddingVertical: Spacing.one },
  loading: { marginVertical: Spacing.three },
  invite: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  center: { textAlign: 'center' },
  rename: { gap: Spacing.three },
  renameRow: { flexDirection: 'row', gap: Spacing.three - 4 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  role: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
});
