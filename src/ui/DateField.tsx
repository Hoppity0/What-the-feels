import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React from 'react';
import { Platform } from 'react-native';
import { useTheme } from './theme';

/** iOS shows the picker in place. Android asks for the date, then the time. */
export function pickOnAndroid(value: Date, onPick: (d: Date) => void) {
  if (Platform.OS !== 'android') return false;
  DateTimePickerAndroid.open({
    value, mode: 'date', minimumDate: new Date(),
    onChange: (e, day) => {
      if (e.type !== 'set' || !day) return;
      DateTimePickerAndroid.open({
        value, mode: 'time',
        onChange: (e2, time) => {
          if (e2.type !== 'set' || !time) return;
          onPick(new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes()));
        },
      });
    },
  });
  return true;
}

export function DateField({ value, onPick }: { value: Date; onPick: (d: Date) => void }) {
  const t = useTheme();
  return (
    <DateTimePicker value={value} mode="datetime" display="inline" minimumDate={new Date()} themeVariant={t.dark ? 'dark' : 'light'}
      accentColor={t.dark ? '#8CB2DC' : t.button} onChange={(_, d) => d && onPick(d)} />
  );
}
