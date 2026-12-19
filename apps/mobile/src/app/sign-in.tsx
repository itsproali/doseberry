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
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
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
import { googleAvailable, signInWithApple, signInWithGoogle } from '@/features/auth/social-sign-in';
import { useTheme } from '@/hooks/use-theme';

type Mode = 'signIn' | 'signUp';
type FieldErrors = { email?: string; password?: string };

/**
 * Sign in with Apple (iOS) or Google. Email and password stay available behind a small link:
 * for store reviewers, phones without Google services and accounts made before social sign-in.
 */
const HAS_PROVIDERS = googleAvailable || Platform.OS === 'ios';

export default function SignInScreen() {
  const { signIn, signUp, signInWithProvider } = useSession();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [useEmail, setUseEmail] = useState(!HAS_PROVIDERS);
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
          errors[field] = field === 'email' ? 'Enter a valid email' : issue.message;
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

  function switchMode() {
    setMode(isSignUp ? 'signIn' : 'signUp');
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
        <BrandGradient
          style={[
            styles.hero,
            // Welcome: the hero takes the spare height so the buttons sit low, in thumb reach.
            useEmail
              ? styles.heroSmall
              : [styles.heroGrow, { minHeight: Math.max(420, height * 0.55) }],
            { paddingTop: insets.top + Spacing.three },
          ]}>
          <View style={styles.heroBrand}>
            <View style={styles.markBadge}>
              <Logo size={24} showWordmark={false} />
            </View>
            <ThemedText type="headline" style={styles.white}>
              Doseberry
            </ThemedText>
          </View>
          {useEmail ? null : (
            <Animated.View entering={FadeInUp.duration(600)} style={styles.heroArt}>
              <Illustration name="petPals" tone="onBrand" width={Math.min(360, height * 0.42)} />
            </Animated.View>
          )}
          <Animated.View entering={FadeInDown.delay(150).duration(500)}>
            <ThemedText type="display" style={[styles.white, styles.headline]}>
              Every dose,{'\n'}together.
            </ThemedText>
          </Animated.View>
        </BrandGradient>

        <View
          style={[
            styles.sheet,
            useEmail && styles.sheetGrow,
            { paddingBottom: insets.bottom + Spacing.three },
          ]}>
          {useEmail ? (
            <Animated.View entering={FadeIn.duration(300)} style={styles.form}>
              <ThemedText type="title">{isSignUp ? 'Create account' : 'Sign in'}</ThemedText>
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
                hint={isSignUp ? '8+ characters' : undefined}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                textContentType={isSignUp ? 'newPassword' : 'password'}
                returnKeyType="go"
                onSubmitEditing={submit}
              />
              <ErrorBanner message={formError} />
              <Button
                title={isSignUp ? 'Create account' : 'Sign in'}
                onPress={submit}
                loading={submitting}
              />
              <View style={styles.links}>
                <TextLink
                  label={isSignUp ? 'Have an account? Sign in' : 'New here? Create account'}
                  onPress={switchMode}
                />
                {isSignUp ? null : (
                  <Link href="/forgot-password" asChild>
                    <Pressable hitSlop={8} style={styles.link}>
                      <ThemedText type="label" themeColor="textSecondary">
                        Forgot password?
                      </ThemedText>
                    </Pressable>
                  </Link>
                )}
              </View>
              {HAS_PROVIDERS ? (
                <TextLink
                  label="Other sign-in options"
                  muted
                  onPress={() => {
                    setUseEmail(false);
                    setFormError(undefined);
                  }}
                />
              ) : null}
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.delay(250).duration(500)} style={styles.form}>
              <SocialButtons onPress={continueWith} dividerLabel={null} />
              <ErrorBanner message={formError} />
              <TextLink label="Use email instead" muted onPress={() => setUseEmail(true)} />
            </Animated.View>
          )}

          <ThemedText type="caption" themeColor="textTertiary" style={styles.center}>
            Not veterinary advice. Always follow your vet.
          </ThemedText>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ErrorBanner({ message }: { message?: string }) {
  const theme = useTheme();
  if (!message) return null;
  return (
    <View
      style={[styles.formError, { backgroundColor: theme.dangerSoft }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive">
      <Icon name="alert" size={18} color="danger" />
      <ThemedText type="label" themeColor="danger" style={styles.fill}>
        {message}
      </ThemedText>
    </View>
  );
}

function TextLink({
  label,
  onPress,
  muted,
}: {
  label: string;
  onPress: () => void;
  muted?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.link}>
      <ThemedText
        type="label"
        themeColor={muted ? 'textSecondary' : 'primary'}
        style={styles.center}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  hero: {
    borderBottomLeftRadius: Radius.xl + 8,
    borderBottomRightRadius: Radius.xl + 8,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
    justifyContent: 'space-between',
  },
  heroGrow: { flexGrow: 1 },
  heroSmall: { minHeight: 0, paddingBottom: Spacing.four },
  heroBrand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  markBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  white: { color: '#FFFFFF' },
  headline: { fontSize: 40, lineHeight: 44 },
  // Centred in the room between the brand row and the headline.
  heroArt: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  sheet: {
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.five,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  // Email form: fill the screen so the footer stays at the bottom.
  sheetGrow: { flexGrow: 1, justifyContent: 'space-between' },
  form: { gap: Spacing.three },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  // Text links get a full 44dp row to tap.
  link: { minHeight: 44, justifyContent: 'center' },
  center: { textAlign: 'center' },
  formError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three - 4,
    borderRadius: Radius.md,
  },
});
