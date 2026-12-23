import React from 'react';
import { fonts, useTheme } from './theme';

export const pickOnAndroid = (_: Date, __: (d: Date) => void) => false;

export function DateField({ value, onPick }: { value: Date; onPick: (d: Date) => void }) {
  const t = useTheme();
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return React.createElement('input', {
    type: 'datetime-local', value: local, 'aria-label': 'Date and time',
    onChange: (e: any) => e.target.value && onPick(new Date(e.target.value)),
    style: { font: `17px ${fonts.text}`, padding: 14, borderRadius: 14, border: 0, background: t.raised, color: t.ink, colorScheme: t.dark ? 'dark' : 'light' },
  });
}
