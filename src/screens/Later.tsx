import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { core, useNotes } from '../data/store';
import type { Note } from '../data/types';
import { useNavigation } from '../nav';
import { Button, Page, T } from '../ui/kit';
import { useTheme } from '../ui/theme';
import { clock, dayName } from '../ui/time';

export function NoteLine({ note }: { note: Note }) {
  const t = useTheme();
  const nav = useNavigation();
  const late = note.remindAt && !note.doneAt && new Date(note.remindAt) < new Date();
  const detail = [note.about && `About ${note.about}`, note.remindAt && !note.doneAt && `${late ? 'Was for' : ''} ${dayName(note.remindAt)} at ${clock(note.remindAt)}`.trim()].filter(Boolean).join('. ');
  return (
    <View style={{ flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: t.line }}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!note.doneAt }} accessibilityLabel={`Done: ${note.text}`} hitSlop={12}
        onPress={() => void core.save({ ...note, doneAt: note.doneAt ? undefined : new Date().toISOString() })}
        style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: t.ink, backgroundColor: note.doneAt ? t.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {note.doneAt ? <Svg width={14} height={14} viewBox="0 0 14 14"><Path d="M2.5 7.5 6 11l5.5-7.5" stroke={t.bg} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit note: ${note.text}`} style={{ flex: 1, gap: 2 }} onPress={() => nav.navigate('Note', { id: note.id })}>
        <T kind="strong" style={note.doneAt ? { textDecorationLine: 'line-through', opacity: 0.65 } : undefined}>{note.text}</T>
        {detail ? <T kind="small" soft>{detail}</T> : null}
      </Pressable>
    </View>
  );
}

export function Later() {
  const nav = useNavigation();
  const notes = useNotes();
  const [showDone, setShowDone] = useState(false);
  const open = notes.filter((n) => !n.doneAt);
  const done = notes.filter((n) => n.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!));
  return (
    <Page footer={<Button label="Write a note" onPress={() => nav.navigate('Note', {})} />}>
      <T kind="voice" accessibilityRole="header">For later</T>
      {open.length ? <View style={{ marginTop: 12 }}>{open.map((n) => <NoteLine key={n.id} note={n} />)}</View>
        : <T soft style={{ marginTop: 8 }}>Some things need a conversation, just not right now. Leave yourself a note, like "Talk to Mum about Sunday", and pick a time to come back to it.</T>}
      {done.length ? (
        <View style={{ marginTop: 26 }}>
          <Pressable accessibilityRole="button" onPress={() => setShowDone(!showDone)} hitSlop={8}>
            <T kind="small" soft style={{ textDecorationLine: 'underline' }}>{showDone ? 'Hide done' : `Show ${done.length} done`}</T>
          </Pressable>
          {showDone ? done.map((n) => <NoteLine key={n.id} note={n} />) : null}
        </View>
      ) : null}
    </Page>
  );
}
