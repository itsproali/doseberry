import { loginSchema, type OAuthProvider, registerSchema } from '@doseberry/shared';
import { Link } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  type TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandGradient } from '@/components/brand-gradient';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Illustration } from '@/components/illustrations/illustration';
import { Logo } from '@/components/logo';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { authErrorMessage } from '@/features/auth/auth-errors';
import { useSession } from '@/features/auth/session-provider';
import { SocialButtons } from '@/features/auth/social-buttons';
import { signInWithApple, signInWithGoogle } from '@/features/auth/social-sign-in';
import { useTheme } from '@/hooks/use-theme';

type Mode = 'signIn' | 'signUp';
type FieldErrors = { email?: string; password?: string };

export default function SignInScreen() {
  const { signIn, signUp, signInWithProvider } = useSession();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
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

  async function continueWith(provider: OAuthProvider) {
    setFormError(undefined);
    try {
      const credential = await (provider === 'apple' ? signInWithApple() : signInWithGoogle());
      if (credential) await signInWithProvider(credential);
    } catch (err) {
      setFormError(authErrorMessage(err));
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setFieldErrors({});
    setFormError(undefined);
  }

  return (
    <KeyboardAvoidingView
      style={[styles.fill, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <BrandGradient style={[styles.hero, { paddingTop: insets.top + Spacing.three }]}>
          <View style={styles.heroBrand}>
            <View style={styles.markBadge}>
              <Logo size={26} showWordmark={false} />
            </View>
            <ThemedText type="headline" style={styles.white}>
              Doseberry
            </ThemedText>
          </View>
          <Illustration name="petPals" tone="onBrand" width={300} style={styles.heroArt} />
        </BrandGradient>

        <View style={[styles.sheet, { backgroundColor: theme.background }]}>
          <View style={styles.headline}>
            <ThemedText type="display">
              {isSignUp ? 'Every dose, together' : 'Welcome back'}
            </ThemedText>
            <ThemedText themeColor="textSecondary">
              {isSignUp
                ? 'Create an account to set up your pets’ medication routines.'
                : 'Sign in to see today’s doses.'}
            </ThemedText>
          </View>

          <View
            style={[styles.segment, { backgroundColor: theme.surfaceMuted }]}
            accessibilityRole="tablist">
            {(['signIn', 'signUp'] as const).map((m) => {
              const selected = mode === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  disabled={submitting}
                  onPress={() => switchMode(m)}
                  style={[
                    styles.segmentItem,
                    selected && { backgroundColor: theme.surfaceRaised, borderColor: theme.border },
                  ]}>
                  <ThemedText type="bodyStrong" themeColor={selected ? 'text' : 'textSecondary'}>
                    {m === 'signIn' ? 'Sign in' : 'Create account'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <SocialButtons
            onPress={continueWith}
            disabled={submitting}
            dividerLabel={isSignUp ? 'or sign up with email' : 'or sign in with email'}
          />

          <View style={styles.form}>
            <TextField
              label="Email"
              icon="mail"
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
              icon="lock"
              value={password}
              onChangeText={setPassword}
              error={fieldErrors.password}
              hint={isSignUp ? 'At least 8 characters' : undefined}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              textContentType={isSignUp ? 'newPassword' : 'password'}
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            {isSignUp ? null : (
              <Link href="/forgot-password" style={styles.forgot}>
                <ThemedText type="label" themeColor="primary">
                  Forgot password?
                </ThemedText>
              </Link>
            )}

            {formError ? (
              <View
                style={[styles.formError, { backgroundColor: theme.dangerSoft }]}
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive">
                <Icon name="alert" size={18} color="danger" />
                <ThemedText type="label" themeColor="danger" style={styles.fill}>
                  {formError}
                </ThemedText>
              </View>
            ) : null}

            <Button
              title={isSignUp ? 'Create account' : 'Sign in'}
              onPress={submit}
              loading={submitting}
            />
          </View>

          <ThemedText
            type="caption"
            themeColor="textTertiary"
            style={[styles.center, { paddingBottom: insets.bottom }]}>
            Doseberry helps you organize medication routines. It does not give medical advice.
            Always follow your veterinarian’s instructions.
          </ThemedText>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  hero: {
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  heroBrand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  markBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  white: { color: '#FFFFFF' },
  heroArt: { alignSelf: 'center', marginTop: Spacing.two },
  sheet: {
    flexGrow: 1,
    gap: Spacing.four - 4,
    padding: Spacing.four,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  headline: { gap: Spacing.one },
  center: { textAlign: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: Radius.pill },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  form: { gap: Spacing.three },
  forgot: { alignSelf: 'flex-end', paddingVertical: Spacing.one },
  formError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three - 4,
    borderRadius: Radius.md,
  },
});
