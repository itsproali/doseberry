import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import { TimeChips } from '@/features/schedules/time-chips';
import { type TimesEditorProps, withTime } from '@/features/schedules/times-editor.types';

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/**
 * iOS/web fallback until the iOS pass (M14) adds a native picker: typed 24h times.
 * Android uses times-editor.android.tsx.
 */
export function TimesEditor({ times, onChange, error }: TimesEditorProps) {
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState<string>();

  function add() {
    const match = TIME.exec(draft.trim());
    if (!match) {
      setDraftError('Use 24-hour time, e.g. 08:00 or 20:30');
      return;
    }
    onChange(withTime(times, `${match[1].padStart(2, '0')}:${match[2]}`));
    setDraft('');
    setDraftError(undefined);
  }

  return (
    <View style={styles.container}>
      <TimeChips
        times={times}
        error={error}
        onRemove={(time) => onChange(times.filter((t) => t !== time))}
      />
      <View style={styles.row}>
        <View style={styles.fill}>
          <TextField
            label="Add a time"
            icon="clock"
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            placeholder="HH:mm"
            keyboardType="numbers-and-punctuation"
            returnKeyType="done"
            error={draftError}
          />
        </View>
        <Button title="Add" variant="tonal" size="sm" icon="add" onPress={add} style={styles.add} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.three - 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  fill: { flex: 1 },
  add: { marginTop: 26, minHeight: 54 },
});
