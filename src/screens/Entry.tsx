import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { needsCare } from '../ai/safety';
import { core, useApp, useNotes } from '../data/store';
import type { Entry as EntryType } from '../data/types';
import type { Props } from '../nav';
import { onLeaving } from '../platform/leaving';
import { CareCard } from '../ui/CareCard';
import { Button, confirm, Field, Group, IconButton, Page, Row, T } from '../ui/kit';
import { flooded, mix, useTheme, useWide } from '../ui/theme';
import { clock, dayName } from '../ui/time';
import { coreOf, getFeeling, moreFor, namesOf, questionFor } from '../wheel/feelings';
import { NoteLine } from './Later';

const STRENGTH = ['Barely there', 'A little', 'Clearly there', 'Strong', 'All of me'];

export function Entry({ route, navigation }: Props<'Entry'>) {
  const { id } = route.params;
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const entry = useApp((s) => s.items.get(id)) as EntryType | undefined;
  const notes = useNotes().filter((n) => n.entryId === id);
  const [journal, setJournal] = useState(entry?.journal ?? '');
  const [writing, setWriting] = useState(!!entry?.journal);

  const draft = useRef(journal);
  draft.current = journal;
  const keep = useRef(async () => {
    const now = core.get().items.get(id) as EntryType | undefined;
    const next = draft.current.trim() || undefined;
    if (now && next !== now.journal) await core.save({ ...now, journal: next });
  }).current;
  useEffect(() => { const h = setTimeout(() => void keep(), 700); return () => clearTimeout(h); }, [journal, keep]);
  useEffect(() => () => void keep(), [keep]);
  useEffect(() => onLeaving(() => void keep()), [keep]);

  const leave = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Tabs'));
  if (!entry) return <Page><T kind="title">This entry has been deleted.</T><Button label="Go back" onPress={leave} style={{ marginTop: 20 }} /></Page>;

  const lead = entry.feelings[0];
  const color = coreOf(lead)?.color ?? '#7DB3F5';
  const paper = flooded(t, color);
  const quiet = mix(t.ink, paper, t.dark ? 0.25 : 0.22);
  const more = moreFor(lead);
  const first = [entry.about?.join(', '), entry.why].filter(Boolean).join('. ');
  const cards = [
    ...(first ? [{ ask: questionFor(lead), answer: first, only: 0 }] : []),
    ...(entry.talk ?? []).map((x) => ({ ...x, only: more.indexOf(x.ask) + 1 })),
  ];
  const heavy = needsCare([entry.why, journal, ...(entry.talk ?? []).map((x) => x.answer)].join(' ')) || entry.feelings.some((f) => f.endsWith('.hopeless'));

  const erase = async () => {
    if (!(await confirm('Delete this entry?', "It will be removed from this device and from your backup. This can't be undone.", 'Delete entry'))) return;
    draft.current = entry.journal ?? '';
    await core.remove(id);
    leave();
  };

  return (
    <Page top={false}>
      <View style={{ backgroundColor: paper, marginHorizontal: -22, marginTop: -4, paddingTop: insets.top + 10, paddingHorizontal: 22, paddingBottom: 26, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, ...(wide ? { marginTop: 28, borderRadius: 30, paddingHorizontal: 30, paddingBottom: 30 } : {}) }}>
        <View style={{ marginLeft: -12, marginBottom: 12 }}><IconButton name="back" label="Go back" onPress={leave} /></View>
        <T style={{ color: quiet }}>{`${dayName(entry.at)}, ${clock(entry.at)}`}</T>
        <T kind="hero" accessibilityRole="header" style={{ marginTop: 4 }}>{namesOf(entry.feelings)}</T>
        {entry.feelings.map((f) => <T key={f} style={{ marginTop: 10 }}>{entry.feelings.length > 1 ? <T kind="strong">{`${getFeeling(f)?.name}. `}</T> : null}{getFeeling(f)?.means}</T>)}

        <T kind="strong" style={{ marginTop: 24 }}>{entry.strength ? STRENGTH[entry.strength - 1] : 'How strong is it?'}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {([1, 2, 3, 4, 5] as const).map((n) => (
            <Pressable key={n} accessibilityRole="button" accessibilityLabel={STRENGTH[n - 1]} accessibilityState={{ selected: entry.strength === n }}
              onPress={() => void core.save({ ...entry, journal: draft.current.trim() || undefined, strength: entry.strength === n ? undefined : n })}
              style={{ flex: 1, height: 44, justifyContent: 'center' }}>
              <View style={{ height: 14, borderRadius: 7, backgroundColor: t.ink, opacity: (entry.strength ?? 0) >= n ? 1 : 0.16 }} />
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ gap: 14, marginTop: 22 }}>
        {heavy ? <CareCard /> : null}
        {cards.map((c) => (
          <Pressable key={c.ask} accessibilityRole="button" accessibilityHint="Edits this answer" disabled={c.only < 0} onPress={() => navigation.navigate('Talk', { id, only: c.only })}
            style={({ pressed }) => ({ backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 22, padding: 20, gap: 10, opacity: pressed ? 0.6 : 1 })}>
            <T kind="small" style={{ fontFamily: 'Figtree_700Bold' }}>{c.ask}</T>
            <T kind="own">{c.answer}</T>
          </Pressable>
        ))}
        {writing
          ? <Field label="Your own words" placeholder="Write as much or as little as you like" value={journal} onChangeText={setJournal} multiline maxLength={50000}
              style={{ minHeight: 200, fontFamily: 'Newsreader_400Regular', fontSize: 19, lineHeight: 28 }} />
          : null}
        {notes.length ? <View style={{ marginTop: 8 }}><T kind="title">For later</T>{notes.map((n) => <NoteLine key={n.id} note={n} />)}</View> : null}

        <Group>
          {cards.length < more.length + 1 ? <Row title="Talk to yourself about it" detail="A few small questions" onPress={() => navigation.navigate('Talk', { id })} /> : null}
          {!writing ? <Row title="Write freely" detail="A blank page, no questions" onPress={() => setWriting(true)} /> : null}
          <Row title="Leave a note for later" detail="Something to say or do when you're ready" onPress={() => navigation.navigate('Note', { entryId: id })} />
          <Row title="Talk to the AI companion" detail="It helps you put it into words" onPress={() => navigation.navigate('Companion', { entryId: id })} />
        </Group>
        <Button kind="text" label="Delete entry" onPress={() => void erase()} />
      </View>
    </Page>
  );
}
