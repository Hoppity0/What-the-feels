import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ask, report, type ChatMessage } from '../ai/companion';
import { needsCare } from '../ai/safety';
import { AI_PROVIDER, hasBackend } from '../config';
import { core, useApp } from '../data/store';
import type { Entry } from '../data/types';
import { handoff, type Props } from '../nav';
import { uuid } from '../platform/random';
import { CareCard } from '../ui/CareCard';
import { Button, Choice, Field, Icon, Page, T, tell, useTask, Wrap } from '../ui/kit';
import { useTheme } from '../ui/theme';
import { getFeeling, namesOf } from '../wheel/feelings';

export function Companion(props: Props<'Companion'>) {
  const agreed = useApp((s) => s.settings.companion);
  const account = useApp((s) => s.account);
  const { navigation } = props;
  if (!hasBackend) {
    return <Page top={false}><T kind="title">The companion isn't connected</T><T soft style={{ marginTop: 8 }}>This build has no server set up. The wheel, your history and your notes all work without it.</T></Page>;
  }
  if (!agreed) return <Agree onNo={() => navigation.goBack()} />;
  if (!account) {
    return (
      <Page top={false} footer={<Button label="Sign in" onPress={() => navigation.navigate('Account')} />}>
        <T kind="title">Sign in to use the companion</T>
        <T style={{ marginTop: 8 }}>It runs on a server, and an account lets us set a fair daily limit. What you say there isn't saved to your account.</T>
      </Page>
    );
  }
  return <Chat {...props} />;
}

/** Shown before anything is ever sent. Both app stores require this to be clear and separate. */
function Agree({ onNo }: { onNo: () => void }) {
  return (
    <Page top={false} footer={
      <View style={{ gap: 2 }}>
        <Button label="Turn on the companion" onPress={() => void core.setSettings({ companion: true, companionAgreedAt: new Date().toISOString() })} />
        <Button kind="text" label="Not now" onPress={onNo} />
      </View>}>
      <T kind="voice" accessibilityRole="header">Before you talk to the AI</T>
      <View style={{ gap: 16, marginTop: 14 }}>
        <T>The companion is an AI that helps you find the word for a feeling and what might be behind it. To answer you, it has to read what you write to it.</T>
        <T><T kind="strong">What's sent: </T>the messages in that conversation, and the feelings you chose if you start from an entry. Your history, journal, notes, name and email are never sent.</T>
        <T><T kind="strong">Who receives it: </T>{AI_PROVIDER}, the company that runs the AI, by way of our server. Our server passes it on and keeps no copy.</T>
        <T><T kind="strong">How long it's kept: </T>{AI_PROVIDER} normally deletes it within 30 days, and may keep messages longer if they break its rules or the law requires it. It doesn't use them to train its models.</T>
        <T>It's an AI, not a therapist or a doctor, and it can be wrong. You can turn it off at any time in the You tab. Everything else in the app works without it.</T>
      </View>
    </Page>
  );
}

function Chat({ route, navigation }: Props<'Companion'>) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const entryId = route.params?.entryId;
  const [entry] = useState(() => (entryId ? (core.get().items.get(entryId) as Entry | undefined) : undefined));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState(() => (entry ? '' : handoff.take()));
  const [care, setCare] = useState(false);
  const [reporting, setReporting] = useState<string>();
  const { busy, error, run } = useTask();
  const list = useRef<FlatList>(null);
  useEffect(() => { const h = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80); return () => clearTimeout(h); }, [messages, busy, care]);

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    if (needsCare(body)) setCare(true);
    const mine: ChatMessage = { id: uuid(), role: 'user', content: body };
    const next = [...messages, mine];
    setMessages(next);
    setText('');
    const ok = await run(async () => {
      const first = next[0];
      const outgoing = entry && first ? [{ ...first, content: `(I picked these on the wheel: ${namesOf(entry.feelings)}.)\n${first.content}` }, ...next.slice(1)] : next;
      const reply = await ask(outgoing);
      if (reply.care) setCare(true);
      setMessages([...next, { id: uuid(), role: 'assistant', content: reply.reply, feelings: reply.feelings }]);
    });
    if (!ok) { setMessages(messages); setText(body); }
  };

  const logFeeling = async (id: string) => {
    const why = messages.find((m) => m.role === 'user')?.content.slice(0, 500);
    const latest = entry && ((core.get().items.get(entry.id) as Entry | undefined) ?? entry);
    const saved = latest
      ? await core.save<Entry>({ ...latest, feelings: [...new Set([...latest.feelings, id])] })
      : await core.addEntry([id], { why });
    navigation.replace(entry ? 'Entry' : 'Talk', { id: saved.id });
  };

  const sendReport = async (m: ChatMessage, reason: Parameters<typeof report>[1]) => {
    setReporting(undefined);
    try { await report(m.content, reason); tell('Report sent', 'Thank you. We received that one reply, without your messages or your name.'); } catch (e) { tell('Report not sent', (e as Error).message); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + 44} style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        <FlatList
          ref={list} data={messages} keyExtractor={(m) => m.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: 22, gap: 18, flexGrow: 1 }}
          ListHeaderComponent={
            <View style={{ gap: 6 }}>
              <T kind="title">{entry ? `You logged ${namesOf(entry.feelings).toLowerCase()}. What's going on?` : "What's going on?"}</T>
              <T kind="small" soft>{`An AI by ${AI_PROVIDER}, not a therapist. This chat disappears when you close it.`}</T>
            </View>}
          renderItem={({ item: m }) => m.role === 'user' ? (
            <View style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: t.button, borderRadius: 22, borderBottomRightRadius: 6, paddingHorizontal: 17, paddingVertical: 12 }}><T selectable style={{ color: t.onButton }}>{m.content}</T></View>
          ) : (
            <View style={{ gap: 10, maxWidth: '94%' }}>
              <T selectable>{m.content}</T>
              {m.feelings?.length ? (
                <View style={{ gap: 8 }}>
                  <T kind="small" soft>Tap one to log it</T>
                  <Wrap>{m.feelings.map((f: string) => <Choice key={f} label={getFeeling(f)!.name} tint={getFeeling(f)!.color} onPress={() => void logFeeling(f)} />)}</Wrap>
                </View>
              ) : null}
              {reporting === m.id ? (
                <View style={{ gap: 8 }}>
                  <T kind="small">What's wrong with this reply? Only the reply is sent to us, not what you wrote.</T>
                  <Wrap>
                    <Choice label="Harmful" onPress={() => void sendReport(m, 'harmful')} />
                    <Choice label="Offensive" onPress={() => void sendReport(m, 'offensive')} />
                    <Choice label="Wrong" onPress={() => void sendReport(m, 'wrong')} />
                    <Choice label="Something else" onPress={() => void sendReport(m, 'other')} />
                  </Wrap>
                </View>
              ) : null}
              <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setReporting(reporting === m.id ? undefined : m.id)}>
                <T kind="small" soft style={{ textDecorationLine: 'underline' }}>{reporting === m.id ? 'Cancel' : 'Report this reply'}</T>
              </Pressable>
            </View>
          )}
          ListFooterComponent={<View style={{ gap: 14 }}>{busy ? <T soft accessibilityLiveRegion="polite">Thinking…</T> : null}{care ? <CareCard /> : null}</View>}
        />
        <View style={{ paddingHorizontal: 22, paddingBottom: insets.bottom + 14, paddingTop: 8, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Field placeholder={Platform.OS === 'web' ? 'Say anything' : "Type, or tap your keyboard's mic"} value={text} onChangeText={setText} multiline maxLength={4000} style={{ minHeight: 58, maxHeight: 150, borderRadius: 29, paddingHorizontal: 20 }} /></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !text.trim() || busy }} disabled={!text.trim() || busy} onPress={() => void send()}
              style={({ pressed }) => ({ width: 58, height: 58, borderRadius: 29, backgroundColor: t.button, alignItems: 'center', justifyContent: 'center', opacity: !text.trim() || busy ? 0.25 : pressed ? 0.7 : 1 })}>
              <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="forward" color={t.onButton} size={24} /></View>
            </Pressable>
          </View>
          {error ? <T kind="small" accessibilityRole="alert" style={{ color: t.danger }}>{error}</T> : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
