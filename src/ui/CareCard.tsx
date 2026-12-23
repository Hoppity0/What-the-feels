import React from 'react';
import { Linking, View } from 'react-native';
import { linesNearby } from '../ai/safety';
import { useNavigation } from '../nav';
import { Button, T } from './kit';
import { useTheme } from './theme';

export const call = (number: string) => void Linking.openURL(`tel:${number}`);

/** Appears next to what someone wrote. It never blocks them from writing or saving. */
export function CareCard() {
  const t = useTheme();
  const nav = useNavigation();
  const [line] = linesNearby();
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 24, padding: 22, gap: 12, borderWidth: 1, borderColor: t.line }}>
      <T kind="title">You don't have to hold this alone</T>
      <T>It sounds like things are very heavy. A real person can talk with you right now. If you're in danger, call your local emergency number.</T>
      <Button label={`Call ${line.name}, ${line.shown}`} onPress={() => call(line.number)} />
      <Button kind="text" label="See other people to call" onPress={() => nav.navigate('Help')} />
    </View>
  );
}
