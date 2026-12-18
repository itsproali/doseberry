import type { OAuthProvider } from '@doseberry/shared';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useDeleteAccount, useMe } from '@/features/account/account-api';
import { authErrorMessage } from '@/features/auth/auth-errors';
import {
  confirmWithProvider,
  googleAvailable,
  useAppleAvailable,
} from '@/features/auth/social-sign-in';
import { useActiveHousehold } from '@/features/households/active-household';
import { useTheme } from '@/hooks/use-theme';
import { config } from '@/lib/config';

const PROVIDER_LABEL: Record<OAuthProvider, string> = { apple: 'Apple', google: 'Google' };

/**
 * PRD §16.13: deletion is immediate once the password is confirmed, or, for accounts that sign
 * in with Apple/Google only, once that sign-in is repeated.
 */
export default function DeleteAccountScreen() {
  const { households } = useActiveHousehold();
  const remove = useDeleteAccount();
  const me = useMe();
  const theme = useTheme();
  const appleAvailable = useAppleAvailable();
  const [password, setPassword] = useState('');
  const [confirmError, setConfirmError] = useState<string>();

  const methods = me.data?.signInMethods;
  const usable = (methods?.providers ?? []).filter((p) =>
    p === 'apple' ? appleAvailable : googleAvailable,
  );

  async function confirmAndDelete(provider: OAuthProvider) {
    setConfirmError(undefined);
    remove.reset();
    try {
      const oauth = await confirmWithProvider(provider);
      if (oauth) remove.mutate({ oauth });
    } catch (err) {
      setConfirmError(authErrorMessage(err));
    }
  }

  const error = confirmError ?? (remove.error ? authErrorMessage(remove.error) : undefined);

  const owned = households.filter((h) => h.role === 'OWNER');
  const helping = households.filter((h) => h.role === 'CAREGIVER');

  return (
    <Screen underHeader>
      <Card style={styles.card}>
        {owned.map((h) => (
          <Fact
            key={h.id}
            icon="delete"
            text={`Deletes “${h.name}”, its pets and history, for everyone`}
          />
        ))}
        {helping.map((h) => (
          <Fact key={h.id} icon="logout" text={`Leaves “${h.name}”`} />
        ))}
        <Fact icon="lock" text="Signs out everywhere · can’t be undone" />
      </Card>

      {!methods ? (
        <ActivityIndicator color={theme.primary} />
      ) : methods.password ? (
        <Card style={styles.card}>
          <TextField
            label="Password"
            icon="lock"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              remove.reset();
            }}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
          />
          {error ? <FormError message={error} /> : null}
          <Button
            variant="danger"
            icon="delete"
            title="Delete my account"
            disabled={!password}
            loading={remove.isPending}
            onPress={() => remove.mutate({ password })}
          />
        </Card>
      ) : (
        <Card style={styles.card}>
          {error ? <FormError message={error} /> : null}
          {usable.map((provider) => (
            <Button
              key={provider}
              variant="danger"
              icon="delete"
              title={`Confirm with ${PROVIDER_LABEL[provider]} & delete`}
              loading={remove.isPending}
              onPress={() => void confirmAndDelete(provider)}
            />
          ))}
          {usable.length === 0 ? (
            // e.g. a Sign in with Apple account on Android: the website takes the request.
            <Button
              variant="outline"
              icon="globe"
              title="Request deletion online"
              onPress={() => void openBrowserAsync(`${config.siteUrl}/delete-account`)}
            />
          ) : null}
        </Card>
      )}
    </Screen>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={20} color="danger" />
      <ThemedText type="label" style={styles.fill}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three },
  fact: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 4 },
  fill: { flex: 1 },
});
