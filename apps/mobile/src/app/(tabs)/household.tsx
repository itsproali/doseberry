import { Button } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useSession } from '@/features/auth/session-provider';
import { config } from '@/lib/config';

export default function HouseholdScreen() {
  const { signOut } = useSession();

  return (
    <Screen title="Household" subtitle="Caregivers, invitations and account settings.">
      {/* TODO: members, invitations, data export, account deletion request. */}
      <ThemedText type="small" themeColor="textSecondary">
        API: {config.apiUrl}
      </ThemedText>
      <Button title="Sign out" onPress={signOut} />
    </Screen>
  );
}
