import { Host, TimePickerDialog } from '@expo/ui/jetpack-compose';
import { useState } from 'react';

import { TimeChips } from '@/features/schedules/time-chips';
import { type TimesEditorProps, withTime } from '@/features/schedules/times-editor.types';
import { useTheme } from '@/hooks/use-theme';

const pad = (n: number) => String(n).padStart(2, '0');

/** "HH:mm" → an instant today at that local time, which is what the picker starts from. */
function pickerStart(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(h, m, 0, 0);
  return date.toISOString();
}

/** Android: each time opens the Material 3 time picker dialog. */
export function TimesEditor({ times, onChange, error }: TimesEditorProps) {
  const theme = useTheme();
  // null = closed; '' = adding a new time; 'HH:mm' = changing that time.
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <>
      <TimeChips
        times={times}
        error={error}
        onAdd={() => setEditing('')}
        onEdit={setEditing}
        onRemove={(time) => onChange(times.filter((t) => t !== time))}
      />
      {editing !== null ? (
        <Host>
          <TimePickerDialog
            initialDate={pickerStart(editing || (times.length ? '20:00' : '08:00'))}
            showVariantToggle
            confirmButtonLabel="Done"
            dismissButtonLabel="Cancel"
            color={theme.primary}
            // Brand colours with readable pairs; Material's defaults clash with the berry tint.
            elementColors={{
              containerColor: theme.surface,
              clockDialColor: theme.surfaceMuted,
              clockDialContentColor: theme.text,
              clockDialSelectedContentColor: theme.onPrimary,
              selectorColor: theme.primary,
              timeSelectorContainerColor: theme.surfaceMuted,
              timeSelectorContentColor: theme.text,
              timeSelectorSelectedContainerColor: theme.primarySoft,
              timeSelectorSelectedContentColor: theme.onPrimarySoft,
              periodSelectorBorderColor: theme.borderStrong,
              periodSelectorContainerColor: 'transparent',
              periodSelectorContentColor: theme.textSecondary,
              periodSelectorSelectedContainerColor: theme.primarySoft,
              periodSelectorSelectedContentColor: theme.onPrimarySoft,
            }}
            onDateSelected={(date) => {
              // The picker builds the date in the device's zone, so local hours are the pick.
              const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
              onChange(withTime(times, time, editing || undefined));
              setEditing(null);
            }}
            onDismissRequest={() => setEditing(null)}
          />
        </Host>
      ) : null}
    </>
  );
}
