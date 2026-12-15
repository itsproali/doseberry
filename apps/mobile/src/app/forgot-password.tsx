import { emailCodeSchema, emailSchema, passwordSchema } from '@doseberry/shared';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { forgotPassword } from '@/features/auth/auth-api';
import { authErrorMessage } from '@/features/auth/auth-errors';
import { useSession } from '@/features/auth/session-provider';
import { analytics } from '@/lib/telemetry/analytics';

/** Two steps: email → code + new password. Success signs in, and the guard leaves this screen. */
export default function ForgotPasswordScreen() {
  const { resetPassword } = useSession();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>) {
    setError(undefined);
    setBusy(true);
    try {
      await task();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const sendCode = () => {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) return setError('Enter a valid email address');
    return run(async () => {
      await forgotPassword({ email: parsed.data });
      setStep('code');
    });
  };

  const reset = () =>
    run(async () => {
      const c = emailCodeSchema.safeParse(code);
      const p = passwordSchema.safeParse(password);
      if (!c.success) return setError(c.error.issues[0]?.message);
      if (!p.success) return setError(p.error.issues[0]?.message);
      await resetPassword({ email, code: c.data, password: p.data });
      analytics.track('password_reset');
    });

  return (
    <Screen underHeader>
      <Card style={styles.card}>
        {step === 'email' ? (
          <>
            <TextField
              label="Email"
              icon="mail"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              autoFocus
              returnKeyType="send"
              onSubmitEditing={sendCode}
            />
            {error ? <FormError message={error} /> : null}
            <Button title="Send code" onPress={sendCode} loading={busy} disabled={!email.trim()} />
          </>
        ) : (
          <>
            <ThemedText type="label" themeColor="textSecondary">
              If {email.trim()} has an account, a code is on its way.
            </ThemedText>
            <TextField
              label="6-digit code"
              icon="key"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
            />
            <TextField
              label="New password"
              icon="lock"
              value={password}
              onChangeText={setPassword}
              hint="At least 8 characters"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={reset}
            />
            {error ? <FormError message={error} /> : null}
            <Button title="Set password" onPress={reset} loading={busy} />
            <Button variant="ghost" title="Use another email" onPress={() => setStep('email')} />
          </>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: Spacing.three } });
