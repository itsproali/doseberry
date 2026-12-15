import { loginSchema, registerSchema } from '@doseberry/shared';
import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, type TextInput } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { authErrorMessage } from '@/features/auth/auth-errors';
import { useSession } from '@/features/auth/session-provider';
import { useTheme } from '@/hooks/use-theme';

type Mode = 'signIn' | 'signUp';
type FieldErrors = { email?: string; password?: string };

export default function SignInScreen() {
  const { signIn, signUp } = useSession();
  const theme = useTheme();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === 'signUp';

  async function submit() {
    setFormError(undefined);
    const schema = isSignUp ? registerSchema : loginSchema;
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === 'email' || field === 'password') && !errors[field]) {
          errors[field] = field === 'email' ? 'Enter a valid email address' : issue.message;
        }
      }
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const credentials = { email: parsed.data.email, password: parsed.data.password };
      // On success the root layout's Stack.Protected guard switches to the signed-in screens.
      await (isSignUp ? signUp(credentials) : signIn(credentials));
    } catch (err) {
      setFormError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode() {
    setMode(isSignUp ? 'signIn' : 'signUp');
    setFieldErrors({});
    setFormError(undefined);
  }

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        title="Doseberry"
        subtitle={
          isSignUp
            ? 'Create an account to set up your pets’ medication routines.'
            : 'Sign in to see today’s doses.'
        }>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={fieldErrors.email}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password}
          placeholder={isSignUp ? 'At least 8 characters' : undefined}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          textContentType={isSignUp ? 'newPassword' : 'password'}
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        {formError ? (
          <ThemedText
            type="small"
            style={{ color: theme.danger }}
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive">
            {formError}
          </ThemedText>
        ) : null}

        <Button
          title={isSignUp ? 'Create account' : 'Sign in'}
          onPress={submit}
          loading={submitting}
        />
        <Button
          variant="secondary"
          title={isSignUp ? 'I already have an account' : 'Create an account'}
          onPress={switchMode}
          disabled={submitting}
        />

        <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
          Doseberry helps you organize medication routines. It does not give medical advice. Always
          follow your veterinarian’s instructions.
        </ThemedText>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  note: { marginTop: Spacing.two },
});
