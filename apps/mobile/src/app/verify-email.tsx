import { ACCOUNT_ERROR_CODES, emailCodeSchema } from '@doseberry/shared';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/features/auth/session-provider';

export default function VerifyEmailScreen() {
  const { user } = useSession();
  const verify = useVerifyEmail();
  const resend = useSendVerification();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);

  // Nothing is emailed at sign-up, so ask for a code when the screen opens. The ref keeps it to one
  // request even when effects run twice in development.
  const requested = useRef(false);
  const sendCode = resend.mutate;
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    sendCode(undefined, {
      onSuccess: () => setSent(true),
      onError: (err) => {
        // A code sent less than a minute ago is still valid: keep it.
        if (err instanceof ApiError && err.code === ACCOUNT_ERROR_CODES.CODE_COOLDOWN)
          setSent(true);
        else setError(authErrorMessage(err));
      },
    });
  }, [sendCode]);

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
          {sent ? `Code sent to ${user?.email}` : `Sending a code to ${user?.email}…`}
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
          title="Send a new code"
          loading={resend.isPending}
          onPress={() =>
            resend.mutate(undefined, {
              onSuccess: () => setSent(true),
              onError: (err) => setError(authErrorMessage(err)),
            })
          }
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: Spacing.three } });
