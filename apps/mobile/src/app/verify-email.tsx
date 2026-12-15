import { emailCodeSchema } from '@doseberry/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSendVerification, useVerifyEmail } from '@/features/account/account-api';
import { authErrorMessage } from '@/features/auth/auth-errors';
import { useSession } from '@/features/auth/session-provider';

export default function VerifyEmailScreen() {
  const { user } = useSession();
  const verify = useVerifyEmail();
  const resend = useSendVerification();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();

  async function submit() {
    const parsed = emailCodeSchema.safeParse(code);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    try {
      await verify.mutateAsync(parsed.data);
      router.back();
    } catch (err) {
      setError(authErrorMessage(err));
    }
  }

  return (
    <Screen underHeader>
      <Card style={styles.card}>
        <ThemedText type="label" themeColor="textSecondary">
          Code sent to {user?.email}
        </ThemedText>
        <TextField
          label="6-digit code"
          icon="key"
          value={code}
          onChangeText={(t) => {
            setCode(t.replace(/\D/g, ''));
            setError(undefined);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        {error ? <FormError message={error} /> : null}
        <Button
          title="Verify"
          onPress={submit}
          loading={verify.isPending}
          disabled={code.length < 6}
        />
        <Button
          variant="ghost"
          title={resend.isSuccess ? 'New code sent' : 'Send a new code'}
          loading={resend.isPending}
          onPress={() =>
            resend.mutate(undefined, { onError: (err) => setError(authErrorMessage(err)) })
          }
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: Spacing.three } });
