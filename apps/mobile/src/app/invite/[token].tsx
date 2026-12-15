import { INVITE_ERROR_CODES, inviteTokenSchema } from '@doseberry/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { FormError } from '@/components/form-error';
import { Icon } from '@/components/icon';
import { Illustration } from '@/components/illustrations/illustration';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session-provider';
import { useActiveHousehold } from '@/features/households/active-household';
import {
  pendingInvite,
  useAcceptInvite,
  useInvitePreview,
} from '@/features/households/invitations-api';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api-client';
import { errorMessage } from '@/lib/form-errors';

/** Where invite links land (`doseberry://invite/<token>`), signed in or not. */
export default function InviteScreen() {
  const theme = useTheme();
  const { token } = useLocalSearchParams<{ token: string }>();
  const valid = inviteTokenSchema.safeParse(token).success;
  const { status } = useSession();
  const preview = useInvitePreview(valid ? token : undefined);
  const accept = useAcceptInvite();
  const { setActive } = useActiveHousehold();
  const alreadyIn =
    accept.error instanceof ApiError && accept.error.code === INVITE_ERROR_CODES.ALREADY_MEMBER;

  if (!valid || preview.error) {
    return (
      <Screen underHeader>
        <EmptyState
          art="careCircle"
          title="Invite expired"
          body="Ask for a new link."
          actionLabel={status === 'signedIn' ? 'Go to Today' : undefined}
          onAction={() => router.dismissTo('/')}
        />
      </Screen>
    );
  }
  if (!preview.data) {
    return (
      <Screen underHeader>
        <ActivityIndicator color={theme.primary} style={styles.loading} />
      </Screen>
    );
  }

  const join = () =>
    accept.mutate(token, {
      onSuccess: (household) => {
        setActive(household.id);
        router.dismissTo('/');
      },
    });

  const signInFirst = () => {
    void pendingInvite.save(token);
    router.replace('/sign-in');
  };

  return (
    <Screen underHeader>
      <Card style={styles.card}>
        <Illustration name="careCircle" width={200} float={false} />
        <ThemedText type="title" style={styles.center}>
          {preview.data.householdName}
        </ThemedText>
        <ThemedText type="label" themeColor="textSecondary" style={styles.center}>
          from {preview.data.invitedBy}
        </ThemedText>
        <View style={styles.disclosure}>
          <Icon name="people" size={18} color="textSecondary" />
          <ThemedText type="label" themeColor="textSecondary">
            You’ll see and log every pet’s doses
          </ThemedText>
        </View>
        {accept.error && !alreadyIn ? <FormError message={errorMessage(accept.error)} /> : null}
        {alreadyIn ? (
          <Button
            title="Open household"
            onPress={() => {
              const details = (accept.error as ApiError).details as { householdId?: string };
              const id = details?.householdId;
              if (id) setActive(id);
              router.dismissTo('/');
            }}
            style={styles.stretch}
          />
        ) : status === 'signedIn' ? (
          <Button
            icon="personAdd"
            title="Join"
            loading={accept.isPending}
            onPress={join}
            style={styles.stretch}
          />
        ) : (
          <Button title="Sign in to join" onPress={signInFirst} style={styles.stretch} />
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  card: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch', marginTop: Spacing.two },
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
