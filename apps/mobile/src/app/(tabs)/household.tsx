import type { MeResponse } from '@doseberry/shared';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useSession } from '@/features/auth/session-provider';
import { config } from '@/lib/config';

export default function HouseholdScreen() {
  const { user, signOut, authRequest } = useSession();
  const [me, setMe] = useState<MeResponse>();
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    authRequest<MeResponse>('/me')
      .then(setMe)
      .catch(() => setLoadError(true));
  }, [authRequest]);

  return (
    <Screen title="Household" subtitle="Caregivers, invitations and account settings.">
      <ThemedText>Signed in as {me?.user.email ?? user?.email}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {loadError
          ? 'Offline: showing saved account details.'
          : me
            ? `${me.memberships.length} household(s)`
            : 'Loading…'}
      </ThemedText>
      {/* TODO: members, invitations, data export, account deletion request. */}
      {__DEV__ ? (
        <ThemedText type="small" themeColor="textSecondary">
          API: {config.apiUrl}
        </ThemedText>
      ) : null}
      <Button variant="secondary" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
