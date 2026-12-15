import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useDeleteAccount } from '@/features/account/account-api';
import { authErrorMessage } from '@/features/auth/auth-errors';
import { useActiveHousehold } from '@/features/households/active-household';

/** PRD §16.13: deletion is immediate once the password is confirmed. */
export default function DeleteAccountScreen() {
  const { households } = useActiveHousehold();
  const remove = useDeleteAccount();
  const [password, setPassword] = useState('');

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
        {remove.error ? <FormError message={authErrorMessage(remove.error)} /> : null}
        <Button
          variant="danger"
          icon="delete"
          title="Delete my account"
          disabled={!password}
          loading={remove.isPending}
          onPress={() => remove.mutate(password)}
        />
      </Card>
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
