import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { core, useApp } from '../data/store';
import type { Note as NoteType } from '../data/types';
import type { Props } from '../nav';
import { askToRemind } from '../platform/reminders';
import { DateField, pickOnAndroid } from '../ui/DateField';
import { Button, Choice, confirm, Field, Page, T, useTask, Wrap } from '../ui/kit';
import { clock, dayName, reminderChoices } from '../ui/time';

const onWeb = Platform.OS === 'web';

export function Note({ route, navigation }: Props<'Note'>) {
  const { id, entryId } = route.params ?? {};
  const note = useApp((s) => (id ? s.items.get(id) : undefined)) as NoteType | undefined;
  const [text, setText] = useState(note?.text ?? '');
  const [about, setAbout] = useState(note?.about ?? '');
  const [remindAt, setRemindAt] = useState<string | undefined>(note?.remindAt);
  const [picking, setPicking] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const { busy, error, run } = useTask();
  const [choices] = useState(() => reminderChoices());
  const quick = choices.some((c) => c.date.toISOString() === remindAt);

  const choose = async (date: Date) => {
    setRemindAt(date.toISOString());
    setBlocked(!(await askToRemind()));
  };
  const pick = () => {
    const from = remindAt ? new Date(remindAt) : new Date(Date.now() + 3600000);
    if (!pickOnAndroid(from, (d) => void choose(d))) { setPicking(true); if (!remindAt) void choose(from); }
  };
  const save = () => run(async () => {
    const fields = { text: text.trim(), about: about.trim() || undefined, remindAt };
    if (note) await core.save({ ...note, ...fields });
    else await core.addNote(fields.text, { ...fields, entryId });
    navigation.goBack();
  });
  const erase = async () => {
    if (!note || !(await confirm('Delete this note?', "This can't be undone.", 'Delete note'))) return;
    await core.remove(note.id);
    navigation.goBack();
  };

  return (
    <Page top={false} footer={<Button label="Save note" busy={busy} disabled={!text.trim()} onPress={save} />}>
      <View style={{ gap: 26 }}>
        <T kind="voice" accessibilityRole="header">{note ? 'Your note' : 'A note for later'}</T>
        <Field label="What do you want to come back to?" placeholder="Talk about what was said on Sunday" value={text} onChangeText={setText} multiline autoFocus={!note} maxLength={2000} error={error} />
        <Field label="Is it about someone?" placeholder="Mum" value={about} onChangeText={setAbout} maxLength={80} hint="Optional. Only you can see this." />
        <View style={{ gap: 12 }}>
          <T kind="strong">Remind me</T>
          <Wrap>
            <Choice label="No reminder" on={!remindAt} onPress={() => { setRemindAt(undefined); setPicking(false); setBlocked(false); }} />
            {choices.map((c) => <Choice key={c.label} label={c.label} on={remindAt === c.date.toISOString()} onPress={() => { setPicking(false); void choose(c.date); }} />)}
            <Choice label="Pick a time" on={!!remindAt && !quick} onPress={pick} />
          </Wrap>
          {picking ? <DateField value={remindAt ? new Date(remindAt) : new Date()} onPick={(d) => void choose(d)} /> : null}
          {remindAt ? <T kind="small" soft>{`${dayName(remindAt)} at ${clock(remindAt)}`}</T> : null}
          {remindAt && onWeb ? <T kind="small" soft>Your phone will remind you if you're signed in to the app there. On the web, it will be waiting at the top of Later.</T> : null}
          {blocked ? <T kind="small" accessibilityRole="alert">Notifications are off for What The Feels, so this won't alert you. Turn them on in your phone's settings. The note will still be here.</T> : null}
        </View>
        {note ? <Button kind="text" label="Delete note" onPress={erase} /> : null}
      </View>
    </Page>
  );
}
