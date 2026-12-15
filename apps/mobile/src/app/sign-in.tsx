import { Button } from 'react-native';

import { Screen } from '@/components/screen';
import { useSession } from '@/features/auth/session-provider';

export default function SignInScreen() {
  const { signIn } = useSession();

  return (
    <Screen title="Doseberry" subtitle="Medication routines for every pet and every caregiver.">
      {/* TODO: email sign-up / sign-in against POST /v1/auth/* */}
      <Button title="Continue (placeholder sign-in)" onPress={signIn} />
    </Screen>
  );
}
