import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { needsCare } from '../ai/safety';
import { core, useNotes } from '../data/store';
import { handoff, useNavigation } from '../nav';
import { CareCard } from '../ui/CareCard';
import { Button, Choice, FeelingChip, Field, Page, T, Wrap } from '../ui/kit';
import { tinted, useTheme, useWide } from '../ui/theme';
import { CORES, getFeeling, pathOf } from '../wheel/feelings';
import type { Open } from '../wheel/layout';
import { matchFeelings, searchFeelings } from '../wheel/match';
import { Wheel } from '../wheel/Wheel';

export function Feel() {
  const nav = useNavigation();
  const t = useTheme();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const due = useNotes().filter((n) => n.remindAt && !n.doneAt && new Date(n.remindAt).getTime() < Date.now());
  const [open, setOpen] = useState<Open>({});
  const [leaf, setLeaf] = useState<string>();
  const [picked, setPicked] = useState<string[]>([]);
  const [words, setWords] = useState('');
  const [list, setList] = useState(false);
  const [saving, setSaving] = useState(false);

  // React Native for the web always answers yes to this, so only ask on phones.
  useEffect(() => { if (Platform.OS !== 'web') void AccessibilityInfo.isScreenReaderEnabled().then((on) => on && setList(true)); }, []);

  const current = leaf ?? open.mid ?? open.core;
  const feeling = current ? getFeeling(current) : undefined;
  const all = current && !picked.includes(current) ? [...picked, current] : picked;
  const suggestions = words.trim() ? matchFeelings(words).filter((f) => !picked.includes(f.id)) : [];
  const size = wide
    ? Math.min(560, height - 120, width - 240 - 440)
    : Math.min(width - 20, 460, Math.max(268, height - insets.top - insets.bottom - 384));

  const select = (id: string) => {
    const f = getFeeling(id)!;
    const [c, m] = pathOf(id);
    setOpen({ core: c.id, mid: m?.id });
    setLeaf(f.depth === 2 && id !== leaf ? id : undefined);
  };
  const back = () => (leaf ? setLeaf(undefined) : setOpen(open.mid ? { core: open.core } : {}));
  const close = () => { setOpen({}); setLeaf(undefined); };
  const another = () => { setPicked(all); close(); };
  const log = async () => {
    setSaving(true);
    try {
      const entry = await core.addEntry(all, words.trim() ? { why: words.trim() } : {});
      close(); setPicked([]); setWords('');
      nav.navigate('Talk', { id: entry.id });
    } finally { setSaving(false); }
  };

  const title = (
    <View style={{ gap: 4 }}>
      <T kind="voice" center={!wide} accessibilityRole="header" style={wide ? { fontSize: 42, lineHeight: 46, letterSpacing: -1.4 } : undefined}>{picked.length && !current ? 'Anything else?' : 'What are you feeling?'}</T>
      <T soft center={!wide}>{!feeling ? 'Tap whatever feels closest' : feeling.depth === 2 ? 'Tap another word to compare' : 'Go further out if a word fits better'}</T>
    </View>
  );
  const chips = picked.length ? <Wrap center={!wide}>{picked.map((id) => <FeelingChip key={id} id={id} onPress={() => setPicked(picked.filter((p) => p !== id))} />)}</Wrap> : null;
  const actions = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {current ? <Button kind="quiet" label="Add another" onPress={another} style={{ paddingHorizontal: 20 }} /> : null}
      <Button busy={saving} onPress={() => void log()} style={{ flex: 1, paddingHorizontal: 14 }} label={all.length > 1 ? `Log these ${all.length}` : `Log ${all[0] ? getFeeling(all[0])!.name.toLowerCase() : ''}`} />
    </View>
  );
  const about = feeling ? (
    <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
      <T kind={wide ? 'hero' : 'voice'}>{feeling.name}</T>
      <T style={wide ? { fontSize: 18, lineHeight: 27 } : undefined}>{feeling.means}</T>
    </View>
  ) : null;
  const ownWords = (
    <View style={{ gap: 14 }}>
      <Field placeholder="Or say it in your own words" value={words} onChangeText={setWords} multiline style={{ minHeight: wide ? 110 : 56 }} maxLength={2000} />
      {needsCare(words) ? <CareCard /> : null}
      {suggestions.length ? (
        <View style={{ gap: 10 }}>
          <T kind="small" soft>Do any of these fit?</T>
          <Wrap>{suggestions.map((f) => <Choice key={f.id} label={f.name} tint={f.color} onPress={() => setPicked([...picked, f.id])} />)}</Wrap>
        </View>
      ) : null}
      {words.trim() && !picked.length ? <Button kind="quiet" label="Talk it through with AI" onPress={() => { handoff.put(words.trim()); nav.navigate('Companion'); }} /> : null}
    </View>
  );
  const reminder = due.length && !feeling && !picked.length ? (
    <Pressable accessibilityRole="button" onPress={() => nav.navigate('Note', { id: due[0].id })}
      style={({ pressed }) => ({ backgroundColor: t.raised, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
      <T kind="small" soft>You wanted to come back to this</T>
      <T kind="strong" numberOfLines={2}>{due[0].text}</T>
    </Pressable>
  ) : null;
  const swap = (
    <Pressable accessibilityRole="button" onPress={() => setList(!list)} hitSlop={10} style={{ alignSelf: wide ? 'flex-start' : 'center', paddingVertical: 10 }}>
      <T kind="small" style={{ textDecorationLine: 'underline' }}>{list ? 'Show the wheel' : 'Show as a list'}</T>
    </Pressable>
  );
  const wheel = list ? <FeelingList onSelect={select} current={current} /> : <Wheel size={size} open={open} selected={current} onSelect={select} onBack={back} />;
  const paper = tinted(t, feeling?.color);

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: paper, alignItems: 'center', justifyContent: 'center', gap: 56, paddingHorizontal: 32 }}>
        {list ? <ScrollView style={{ width: size, alignSelf: 'stretch' }} contentContainerStyle={{ paddingVertical: 48 }}>{wheel}</ScrollView> : wheel}
        <ScrollView style={{ width: 360, flexGrow: 0, maxHeight: '100%' }} contentContainerStyle={{ gap: 24, paddingVertical: 40, paddingHorizontal: 2 }}>
          {feeling ? about : title}
          {chips}
          {feeling ? null : ownWords}
          {all.length ? actions : null}
          {feeling ? <T kind="small" soft>{feeling.depth === 2 ? 'Tap another word to compare.' : 'Go further out on the wheel if a word fits better.'}</T> : <>{reminder}{swap}</>}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: paper }}>
      <View style={{ flex: 1 }}>
        <Page color={paper} maxWidth={520}>
          {title}
          {chips ? <View style={{ marginTop: 14 }}>{chips}</View> : null}
          <View style={{ marginTop: 16, marginHorizontal: list ? 0 : -22 }}>{wheel}</View>
          {feeling ? null : <View style={{ marginTop: 20, gap: 14 }}>{ownWords}{reminder}{swap}</View>}
        </Page>
      </View>
      {all.length ? (
        <View style={{ backgroundColor: t.card, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 16, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          {about}
          {actions}
        </View>
      ) : null}
    </View>
  );
}

/** The same feelings as plain words, for screen readers and anyone who prefers reading. */
function FeelingList({ onSelect, current }: { onSelect: (id: string) => void; current?: string }) {
  const [query, setQuery] = useState('');
  const path = current ? pathOf(current).map((f) => f.id) : [];
  const found = searchFeelings(query);
  return (
    <View style={{ gap: 18 }}>
      <Field placeholder="Search feelings" value={query} onChangeText={setQuery} autoCorrect={false} />
      {query.trim() ? (
        found.length
          ? <Wrap>{found.map((f) => <Choice key={f.id} label={f.name} tint={f.color} onPress={() => { onSelect(f.id); setQuery(''); }} />)}</Wrap>
          : <T soft>No match. Try a simpler word, or browse below.</T>
      ) : CORES.map((c) => (
        <View key={c.id} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row' }}><Choice label={c.name} tint={c.color} onPress={() => onSelect(c.id)} /></View>
          {path[0] === c.id ? c.children.map((m) => (
            <View key={m.id} style={{ paddingLeft: 16, gap: 10 }}>
              <View style={{ flexDirection: 'row' }}><Choice label={m.name} on={path[1] === m.id} onPress={() => onSelect(m.id)} /></View>
              {path[1] === m.id ? (
                <View style={{ paddingLeft: 16 }}><Wrap>{m.children.map((l) => <Choice key={l.id} label={l.name} on={path[2] === l.id} onPress={() => onSelect(l.id)} />)}</Wrap></View>
              ) : null}
            </View>
          )) : null}
        </View>
      ))}
    </View>
  );
}
