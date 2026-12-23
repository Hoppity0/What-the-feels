import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { needsCare } from '../ai/safety';
import { core, useApp } from '../data/store';
import type { Entry } from '../data/types';
import type { Props } from '../nav';
import { onLeaving } from '../platform/leaving';
import { CareCard } from '../ui/CareCard';
import { Answer, Button, Choice, IconButton, Next, Page, T, Wrap } from '../ui/kit';
import { flooded, mix, useTheme } from '../ui/theme';
import { coreOf, getFeeling, moreFor, namesOf, questionFor, startersFor } from '../wheel/feelings';

/**
 * A short conversation with yourself. One easy question first, with answers to tap.
 * Then it asks whether you want to keep going, and never assumes that you do.
 * Every answer is optional, saved as it's written, and stays sealed on the phone.
 */
export function Talk({ route, navigation }: Props<'Talk'>) {
  const { id, only } = route.params;
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const entry = useApp((s) => s.items.get(id)) as Entry | undefined;
  const lead = entry?.feelings[0] ?? '';
  const more = moreFor(lead);
  // 0 is the first question, 1 is the invitation, 2 and up are the follow-ups.
  const [step, setStep] = useState(only === undefined ? 0 : only === 0 ? 0 : only + 1);
  const ask = step === 0 ? questionFor(lead) : more[step - 2];
  const saved = step === 0 ? entry?.why : entry?.talk?.find((x) => x.ask === ask)?.answer;
  const [text, setText] = useState(saved ?? '');

  const now = useRef({ text, step, ask });
  now.current = { text, step, ask };
  const keep = useRef(async () => {
    const latest = core.get().items.get(id) as Entry | undefined;
    const { text: words, step: at, ask: question } = now.current;
    if (!latest || at === 1) return;
    const answer = words.trim();
    if (at === 0) {
      if ((latest.why ?? '') !== answer) await core.save({ ...latest, why: answer || undefined });
      return;
    }
    const rest = latest.talk ?? [];
    if ((rest.find((x) => x.ask === question)?.answer ?? '') === answer) return;
    const next = rest.some((x) => x.ask === question)
      ? rest.map((x) => (x.ask === question ? { ask: question, answer } : x))
      : [...rest, { ask: question, answer }];
    await core.save({ ...latest, talk: next.filter((x) => x.answer) });
  }).current;
  useEffect(() => { const h = setTimeout(() => void keep(), 700); return () => clearTimeout(h); }, [text, keep]);
  useEffect(() => () => void keep(), [keep]);
  useEffect(() => onLeaving(() => void keep()), [keep]);

  if (!entry) return <Page><T kind="title">This entry has been deleted.</T><Button label="Go back" onPress={() => navigation.goBack()} style={{ marginTop: 20 }} /></Page>;

  const color = coreOf(lead)?.color ?? '#7DB3F5';
  const paper = flooded(t, color);
  const go = async (to: number) => {
    await keep();
    const latest = core.get().items.get(id) as Entry;
    setText((to === 0 ? latest.why : latest.talk?.find((x) => x.ask === more[to - 2])?.answer) ?? '');
    setStep(to);
  };
  const finish = async () => {
    await keep();
    const { routes } = navigation.getState();
    if (only !== undefined || routes[routes.length - 2]?.name === 'Entry') navigation.goBack();
    else navigation.replace('Entry', { id });
  };
  const last = step === more.length + 1;
  const forward = () => void (only !== undefined || last ? finish() : go(step + 1));
  const toggle = (s: string) => {
    const about = entry.about ?? [];
    void core.save({ ...entry, why: now.current.text.trim() || undefined, about: about.includes(s) ? about.filter((x) => x !== s) : [...about, s] });
  };
  const answered = !!text.trim() || (step === 0 && !!entry.about?.length);
  const names = namesOf(entry.feelings);
  const quiet = mix(t.ink, paper, t.dark ? 0.25 : 0.22);

  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 44, marginHorizontal: -10, marginBottom: 14 }}>
      {step > 0 && only === undefined
        ? <IconButton name="back" label="Previous question" onPress={() => void go(step - 1)} />
        : <IconButton name="close" label="Close" onPress={() => void finish()} />}
      {step > 1 && only === undefined ? (
        <View accessible accessibilityLabel={`Question ${step - 1} of ${more.length}`} style={{ flex: 1, flexDirection: 'row', gap: 7, justifyContent: 'center', marginRight: 44 }}>
          {more.map((_, i) => <View key={i} style={{ height: 6, width: i === step - 2 ? 24 : 6, borderRadius: 3, backgroundColor: t.ink, opacity: i <= step - 2 ? 1 : 0.25 }} />)}
        </View>
      ) : null}
    </View>
  );

  if (step === 1) {
    return (
      <Page color={paper} footer={
        <View style={{ gap: 4 }}>
          <Button label="Yes, let's talk" onPress={() => void go(2)} />
          <Button kind="text" label="That's enough for now" onPress={() => void finish()} />
        </View>}>
        {head}
        <View style={{ flex: 1, justifyContent: 'center', gap: 14, paddingBottom: 40 }}>
          <T kind="hero" accessibilityRole="header">Would you like to talk to yourself a little more about it?</T>
          <T style={{ color: quiet }}>Four small questions, one at a time. Skip any you like. Only you can read this.</T>
        </View>
      </Page>
    );
  }

  return (
    <Page color={paper} footer={
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {only === undefined ? <Button kind="text" label={answered ? 'Finish here' : 'Skip'} onPress={() => (answered ? void finish() : step === 0 ? void finish() : forward())} style={{ marginLeft: -26 }} /> : <View />}
        <Next onPress={forward} disabled={!answered && only === undefined} done={last || only !== undefined} label={last || only !== undefined ? 'Done' : 'Next question'} />
      </View>}>
      {head}
      {step === 0 && only === undefined ? (
        <View style={{ gap: 8, marginBottom: 32 }}>
          <T style={{ color: quiet }}>You're feeling</T>
          <T kind="hero" accessibilityRole="header">{names.toLowerCase()}</T>
          <T style={{ marginTop: 2 }}>{getFeeling(lead)?.means}</T>
        </View>
      ) : null}
      <T kind={step === 0 ? 'title' : 'voice'} accessibilityRole="header">{ask}</T>
      {step === 0 ? <View style={{ marginTop: 16 }}><Wrap>{startersFor(lead).map((s) => <Choice key={s} clear label={s} on={entry.about?.includes(s)} onPress={() => toggle(s)} />)}</Wrap></View> : null}
      <Answer key={step} accessibilityLabel={ask} placeholder={step === 0 ? 'Tell yourself more, if you like' : 'However it comes out is fine'} value={text} onChangeText={setText}
        maxLength={4000} autoFocus={step > 1 && Platform.OS === 'web'} style={{ marginTop: 24 }} />
      {needsCare(text) || (step === 0 && entry.feelings.some((f) => f.endsWith('.hopeless'))) ? <View style={{ marginTop: 20 }}><CareCard /></View> : null}
      <View style={{ height: insets.bottom }} />
    </Page>
  );
}
