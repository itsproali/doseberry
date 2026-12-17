import { inviteTokenFrom } from '@doseberry/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';

/** For links that didn't open the app (e.g. pasted from a chat that strips app links). */
export default function JoinScreen() {
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();

  const open = () => {
    const token = inviteTokenFrom(text);
    if (!token) return setError('That isn’t an invite link');
    router.replace({ pathname: '/invite/[token]', params: { token } });
  };

  return (
    <Screen underHeader>
      <Card style={styles.card}>
        <TextField
          label="Invite link"
          icon="link"
          value={text}
          onChangeText={(t) => {
            setText(t);
            setError(undefined);
          }}
          error={error}
          placeholder="Paste the invite link"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="go"
          onSubmitEditing={open}
        />
        <Button title="Continue" onPress={open} disabled={!text.trim()} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: Spacing.three } });
