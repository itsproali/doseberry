import {
  emailSchema,
  householdNameSchema,
  type HouseholdMemberView,
  type Invitation,
  MAX_CAREGIVERS,
} from '@doseberry/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { BrandGradient } from '@/components/brand-gradient';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListItem } from '@/components/list-item';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMe } from '@/features/account/account-api';
import { useSession } from '@/features/auth/session-provider';
import { useActiveHousehold } from '@/features/households/active-household';
import { useHouseholdDetail, useRenameHousehold } from '@/features/households/households-api';
import {
  useCreateInvitation,
  useInvitations,
  useRemoveMember,
  useRevokeInvitation,
} from '@/features/households/invitations-api';
import { useTheme } from '@/hooks/use-theme';
import { formatShortDate } from '@/lib/format-date';
import { config } from '@/lib/config';
import { apiFieldErrors, errorMessage } from '@/lib/form-errors';

const ROLE_LABEL = { OWNER: 'Owner', CAREGIVER: 'Caregiver' } as const;

export default function HouseholdScreen() {
  const theme = useTheme();
  const { user } = useSession();
  const me = useMe();
  const [emailing, setEmailing] = useState(false);
  const { household, households, isOwner, setActive } = useActiveHousehold();
  const detail = useHouseholdDetail(household?.id);
  const [editing, setEditing] = useState(false);
  const invites = useInvitations(household?.id, isOwner);
  const createInvite = useCreateInvitation(household);
  const remove = useRemoveMember(household?.id ?? '');
  const [confirming, setConfirming] = useState<string | null>(null);

  const members = detail.data?.members ?? [];
  const caregivers = members.filter((m) => m.role === 'CAREGIVER').length;
  const full = caregivers >= MAX_CAREGIVERS;

  return (
    <Screen
      title="Household"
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
              <MemberRow
                key={m.userId}
                member={m}
                isYou={m.userId === user?.id}
                canRemove={isOwner && m.role === 'CAREGIVER'}
                confirming={confirming === m.userId}
                removing={remove.isPending && remove.variables === m.userId}
                onRemove={() => setConfirming(m.userId)}
                onCancel={() => setConfirming(null)}
                onConfirm={() => remove.mutate(m.userId, { onSettled: () => setConfirming(null) })}
              />
            ))
          )}
          {remove.error ? (
            <ThemedText type="label" themeColor="danger">
              {errorMessage(remove.error)}
            </ThemedText>
          ) : null}
        </Card>
      </Animated.View>

      {isOwner ? (
        <Animated.View entering={FadeInDown.delay(140).duration(400)} style={styles.inviteBlock}>
          <View style={styles.renameRow}>
            <Button
              variant="tonal"
              icon="share"
              title={full ? `${MAX_CAREGIVERS} caregivers max` : 'Invite a caregiver'}
              disabled={full || !household}
              loading={createInvite.isPending && !emailing}
              onPress={() => createInvite.mutate({})}
              style={styles.fill}
            />
            {me.data?.emailEnabled && !full ? (
              <Button
                variant={emailing ? 'tonal' : 'outline'}
                icon="mail"
                title="Email"
                onPress={() => setEmailing((v) => !v)}
              />
            ) : null}
          </View>
          {emailing ? (
            <EmailInviteCard
              sending={createInvite.isPending}
              onSend={(email) => createInvite.mutateAsync({ email }).then(() => setEmailing(false))}
            />
          ) : null}
          <ThemedText type="caption" themeColor="textTertiary" style={styles.center}>
            Caregivers see and log every pet · link works once, for 7 days
          </ThemedText>
          {createInvite.error ? (
            <ThemedText type="label" themeColor="danger">
              {errorMessage(createInvite.error)}
            </ThemedText>
          ) : null}
          {invites.data?.length ? (
            <Card style={styles.members}>
              {invites.data.map((invite) => (
                <InviteRow key={invite.id} invite={invite} householdId={invite.householdId} />
              ))}
            </Card>
          ) : null}
        </Animated.View>
      ) : null}

      {households.length > 1 ? (
        <>
          <ThemedText type="label" themeColor="textSecondary" style={styles.section}>
            Your households
          </ThemedText>
          <Card style={styles.members}>
            {households.map((h) => (
              <ListItem
                key={h.id}
                leading={
                  <Icon
                    name="home"
                    size={22}
                    color={h.id === household?.id ? 'primary' : 'textSecondary'}
                  />
                }
                title={h.name}
                subtitle={ROLE_LABEL[h.role]}
                onPress={h.id === household?.id ? undefined : () => setActive(h.id)}
                trailing={
                  h.id === household?.id ? (
                    <Icon name="check" size={20} color="primary" />
                  ) : undefined
                }
              />
            ))}
          </Card>
        </>
      ) : null}

      <ThemedText type="label" themeColor="textSecondary" style={styles.section}>
        Account
      </ThemedText>
      <Card style={styles.members}>
        <ListItem
          leading={<Initial email={user?.email ?? ''} />}
          title={user?.email ?? ''}
          subtitle="Signed in"
        />
        <ListItem
          leading={<Icon name="link" size={22} color="textSecondary" />}
          title="Join with a link"
          onPress={() => router.push('/join')}
        />
        <ListItem
          leading={<Icon name="settings" size={22} color="textSecondary" />}
          title="Settings"
          onPress={() => router.push('/settings')}
          trailing={<Icon name="chevronRight" size={20} color="textTertiary" />}
        />
      </Card>
      {__DEV__ ? (
        <ThemedText type="caption" themeColor="textTertiary">
          API: {config.apiUrl}
        </ThemedText>
      ) : null}
      {!isOwner && household && user ? (
        confirming === 'leave' ? (
          <View style={styles.renameRow}>
            <Button
              variant="outline"
              size="sm"
              title="Stay"
              onPress={() => setConfirming(null)}
              style={styles.fill}
            />
            <Button
              variant="danger"
              size="sm"
              title="Leave"
              loading={remove.isPending}
              onPress={() => remove.mutate(user.id, { onSuccess: () => setConfirming(null) })}
              style={styles.fill}
            />
          </View>
        ) : (
          <Button
            variant="ghost"
            icon="logout"
            title={`Leave ${household.name}`}
            onPress={() => setConfirming('leave')}
          />
        )
      ) : null}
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

function EmailInviteCard(props: { sending: boolean; onSend: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();

  function send() {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) return setError('Enter a valid email address');
    // Failures show under the invite buttons.
    props.onSend(parsed.data).catch(() => {});
  }

  return (
    <Card style={styles.rename}>
      <TextField
        label="Caregiver’s email"
        icon="mail"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          setError(undefined);
        }}
        error={error}
        placeholder="name@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        autoFocus
        returnKeyType="send"
        onSubmitEditing={send}
      />
      <Button icon="mail" title="Send invite" loading={props.sending} onPress={send} />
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

function MemberRow(props: {
  member: HouseholdMemberView;
  isYou: boolean;
  canRemove: boolean;
  confirming: boolean;
  removing: boolean;
  onRemove: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const { member } = props;
  const owner = member.role === 'OWNER';
  if (props.confirming) {
    return (
      <View style={styles.confirm}>
        <ThemedText type="bodyStrong" numberOfLines={1}>
          Remove {member.email}?
        </ThemedText>
        <View style={styles.renameRow}>
          <Button
            variant="outline"
            size="sm"
            title="Cancel"
            onPress={props.onCancel}
            style={styles.fill}
          />
          <Button
            variant="danger"
            size="sm"
            icon="personRemove"
            title="Remove"
            loading={props.removing}
            onPress={props.onConfirm}
            style={styles.fill}
          />
        </View>
      </View>
    );
  }
  return (
    <ListItem
      leading={<Initial email={member.email} />}
      title={member.email}
      subtitle={`${props.isYou ? 'You · ' : ''}${ROLE_LABEL[member.role]}`}
      trailing={
        props.canRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${member.email}`}
            hitSlop={8}
            onPress={props.onRemove}
            style={[styles.iconButton, { backgroundColor: theme.surfaceMuted }]}>
            <Icon name="personRemove" size={18} color="textSecondary" />
          </Pressable>
        ) : owner ? (
          <Icon name="star" size={18} color="primary" />
        ) : undefined
      }
    />
  );
}

function InviteRow({ invite, householdId }: { invite: Invitation; householdId: string }) {
  const theme = useTheme();
  const revoke = useRevokeInvitation(householdId);
  return (
    <ListItem
      leading={<Icon name="link" size={22} color="textSecondary" />}
      title="Open invite"
      subtitle={`Until ${formatShortDate(invite.expiresAt.slice(0, 10))}`}
      trailing={
        revoke.isPending ? (
          <ActivityIndicator color={theme.primary} />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Revoke invite"
            hitSlop={8}
            onPress={() => revoke.mutate(invite.id)}
            style={[styles.iconButton, { backgroundColor: theme.surfaceMuted }]}>
            <Icon name="close" size={18} color="textSecondary" />
          </Pressable>
        )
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
  inviteBlock: { gap: Spacing.two },
  confirm: { gap: Spacing.two, paddingVertical: Spacing.two },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
