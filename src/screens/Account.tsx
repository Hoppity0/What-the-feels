import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { hasBackend, HERE, onWeb } from '../config';
import { core, useApp } from '../data/store';
import { isRecoveryPhrase, tidyPhrase } from '../crypto/vault';
import type { Props } from '../nav';
import { staySignedIn } from '../platform/web';
import { AgreeTick, Tick } from '../ui/Agree';
import { Button, confirm, Field, Page, T, useTask } from '../ui/kit';
import { Logo, Mark } from '../ui/Logo';
import { useTheme, useWide } from '../ui/theme';

/** The account screen on phones, and the way in on the web. */
export function AccountFlow() {
  const account = useApp((s) => s.account);
  if (!account) return <SignIn />;
  if (account.vault === 'unknown') return <Checking />;
  if (account.vault === 'needs-setup') return <PhraseSteps title="Your recovery phrase" action="Turn on backup" onReady={(p) => core.createBackup(p)} />;
  return <EnterPhrase />;
}

export function Account({ navigation }: Props<'Account'>) {
  const account = useApp((s) => s.account);
  if (!hasBackend) {
    return <Page top={false}><T kind="voice">Backup isn't connected</T><T soft style={{ marginTop: 8 }}>This build has no server set up, so entries stay on this device.</T></Page>;
  }
  if (account?.vault !== 'ok') return <AccountFlow />;
  return (
    <Page top={false} footer={<Button label="Done" onPress={() => navigation.popToTop()} />}>
      <T kind="voice" accessibilityRole="header">You're signed in</T>
      <T style={{ marginTop: 10 }}>{`Backup is on for ${account.email}. Entries are locked on this ${HERE} before they're sent, and only your recovery phrase can open them. You'll stay signed in.`}</T>
    </Page>
  );
}

/** The web app's front door. Nothing else renders until someone is signed in and has their key, or continues as a guest. */
export function Gate() {
  const t = useTheme();
  const wide = useWide();
  const account = useApp((s) => s.account);
  const signOut = async () => {
    if ((await core.unsaved()) && !(await confirm("Some entries aren't backed up", "If you sign out now, the entries in this browser will be lost. Finish setting up your backup to keep them.", 'Sign out anyway'))) return;
    await core.signOut(true);
  };
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: t.bg }}>
      {wide ? (
        <View style={{ flex: 1, backgroundColor: t.dark ? '#22283A' : '#CFE2FB', padding: 48, justifyContent: 'space-between' }}>
          <Logo size={36} />
          <View style={{ alignItems: 'center' }}><Mark size={400} /></View>
          <T kind="hero" style={{ maxWidth: 520 }}>Find the word for what you're feeling, and talk to yourself about it.</T>
        </View>
      ) : null}
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {wide ? null : <View style={{ paddingHorizontal: 22, paddingTop: 22, width: '100%', maxWidth: 460, alignSelf: 'center' }}><Logo /></View>}
        <View style={{ flex: 1, width: '100%', maxWidth: 460, maxHeight: wide ? 670 : undefined, alignSelf: 'center' }}><AccountFlow /></View>
        {account ? <View style={{ alignItems: 'center', paddingBottom: 18 }}><Button kind="text" label="Sign out" onPress={() => void signOut()} /></View> : null}
      </View>
    </View>
  );
}

function SignIn() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [stay, setStay] = useState(true);
  const agreedBefore = useApp((x) => x.settings.welcomed);
  const [agreed, setAgreed] = useState(agreedBefore);
  const { busy, error, run, clear } = useTask();
  const google = useTask();
  const googleProblem = useApp((x) => x.googleProblem);
  const address = email.trim().toLowerCase();
  const ok = /^\S+@\S+\.\S+$/.test(address);
  const go = (s: typeof step) => { clear(); setStep(s); };
  const enter = (signIn: () => Promise<unknown>) => run(async () => {
    if (onWeb) await staySignedIn(stay);
    await core.setSettings({ welcomed: true });
    await signIn();
  });

  if (step === 'code') {
    return (
      <Page top={false} footer={<Button label="Sign in" busy={busy} disabled={code.length < 6} onPress={() => void enter(() => core.verifyCode(address, code))} />}>
        <T kind="voice" accessibilityRole="header">Check your email</T>
        <T style={{ marginTop: 8, marginBottom: 22 }}>{`We sent a 6-digit code to ${address}.`}</T>
        <Field label="Code" value={code} onChangeText={(c) => setCode(c.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" autoFocus error={error} style={{ fontSize: 28, letterSpacing: 10, minHeight: 68, fontFamily: 'Figtree_700Bold' }} />
        <View style={{ marginTop: 14 }}>
          <Button kind="text" label="Send a new code" onPress={() => { setCode(''); void run(() => core.sendCode(address)); }} />
          <Button kind="text" label="Use a different email" onPress={() => go('email')} />
        </View>
      </Page>
    );
  }
  const withPassword = step === 'password';
  return (
    <Page top={false} footer={<View style={{ gap: 4 }}>
      <Button label={withPassword ? 'Sign in' : 'Email me a code'} busy={busy} disabled={!ok || !agreed || (withPassword && !password)}
        onPress={() => void (withPassword ? enter(() => core.signInWithPassword(address, password)) : run(() => core.sendCode(address)).then((sent) => sent && setStep('code')))} />
      {onWeb ? <Button kind="quiet" label="Continue with Google" busy={google.busy} disabled={!agreed || busy} onPress={() => void google.run(() => core.continueWithGoogle(stay))} style={{ marginTop: 6 }} /> : null}
      {onWeb && (google.error ?? googleProblem) ? <T kind="small" center accessibilityRole="alert" style={{ color: t.danger, marginTop: 6 }}>{google.error ?? googleProblem}</T> : null}
    </View>}>
      <T kind="voice" accessibilityRole="header">Sign in or create an account</T>
      <T style={{ marginTop: 8, marginBottom: 22 }}>{onWeb ? 'Use the same email on your phone and here, and your entries follow you. We hold your email, plus your name and photo if you use Google.' : "An account backs up your entries so you don't lose them with your phone. Your email is the only personal detail we hold."}</T>
      <View style={{ gap: 18 }}>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" autoFocus error={withPassword ? undefined : error} />
        {withPassword ? <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" error={error} /> : null}
        {onWeb ? (
          <View style={{ gap: 6 }}>
            {agreedBefore ? null : <AgreeTick on={agreed} onPress={() => setAgreed(!agreed)} />}
            <Tick on={stay} onPress={() => setStay(!stay)} label="Keep me signed in">Keep me signed in on this browser</Tick>
            {stay ? null : <T kind="small" soft>You'll be signed out when you close or refresh this page, and a guest's entries go with it. Best for a shared computer.</T>}
          </View>
        ) : null}
        <Button kind="text" label={withPassword ? 'Email me a code instead' : 'I set a password, use that'} onPress={() => go(withPassword ? 'email' : 'password')} />
      </View>
    </Page>
  );
}

function Checking() {
  const { busy, error, run } = useTask();
  useEffect(() => { void run(() => core.checkVault()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Page top={false} footer={error ? <Button label="Try again" onPress={() => void run(() => core.checkVault())} /> : undefined}>
      <T kind="title">{busy || !error ? 'Looking for your backup…' : "Couldn't check your backup"}</T>
      {error ? <T style={{ marginTop: 8 }}>{error}</T> : null}
    </Page>
  );
}

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

/** Shows a new phrase, checks two words were written down, then hands it over. */
function PhraseSteps({ title, action, onReady }: { title: string; action: string; onReady: (phrase: string) => Promise<unknown> }) {
  const t = useTheme();
  const [phrase] = useState(core.makePhrase);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [answers, setAnswers] = useState(['', '']);
  const [asked] = useState(() => { const a = Math.floor(Math.random() * 6); return [a, 6 + Math.floor(Math.random() * 6)]; });
  const { busy, error, run } = useTask();
  const words = phrase.split(' ');
  const right = asked.every((i, n) => tidyPhrase(answers[n]) === words[i]);

  const copy = async () => {
    // Keep it out of Universal Clipboard and clear it again, since the clipboard is shared by every app.
    await Clipboard.setStringAsync(phrase);
    setCopied(true);
    if (onWeb) return; // browsers ask permission before a page may look at the clipboard, so we can't clear it
    setTimeout(async () => { if ((await Clipboard.getStringAsync().catch(() => '')) === phrase) await Clipboard.setStringAsync(''); }, 60000);
  };

  if (checking) {
    return (
      <Page top={false} footer={<Button label={action} busy={busy} disabled={!right} onPress={() => void run(() => onReady(phrase))} />}>
        <T kind="voice" accessibilityRole="header">Check what you saved</T>
        <T style={{ marginTop: 8, marginBottom: 22 }}>Type these two words from your phrase.</T>
        <View style={{ gap: 18 }}>
          {asked.map((i, n) => (
            <Field key={i} label={`The ${ORDINAL[i]} word`} value={answers[n]} autoCapitalize="none" autoCorrect={false} autoComplete="off"
              onChangeText={(v) => setAnswers(answers.map((a, k) => (k === n ? v : a)))} error={n === 1 ? error : undefined} />
          ))}
          <Button kind="text" label="Show me the phrase again" onPress={() => setChecking(false)} />
        </View>
      </Page>
    );
  }
  return (
    <Page top={false} footer={<Button label="I've saved it" onPress={() => setChecking(true)} />}>
      <T kind="voice" accessibilityRole="header">{title}</T>
      <T style={{ marginTop: 8 }}>These 12 words are the only key to your backup. You'll need them to open your entries on any other phone or computer.</T>
      <T kind="strong" style={{ marginTop: 12 }}>We don't have a copy and can't reset it. If you lose these words and the devices you're signed in on, your entries are gone for good.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: t.raised, borderRadius: 24, padding: 22, marginTop: 22, rowGap: 15 }}>
        {[...Array(12)].map((_, slot) => {
          const i = (slot % 2) * 6 + Math.floor(slot / 2); // reads down each column
          return <View key={i} style={{ width: '50%', flexDirection: 'row', gap: 10 }}><T soft style={{ width: 24, textAlign: 'right' }}>{i + 1}</T><T kind="strong">{words[i]}</T></View>;
        })}
      </View>
      <Button kind="text" label={copied ? (onWeb ? 'Copied. Copy something else once you have pasted it' : 'Copied for one minute') : 'Copy to paste in a password manager'} onPress={() => void copy()} style={{ marginTop: 8 }} />
    </Page>
  );
}

function EnterPhrase() {
  const [phrase, setPhrase] = useState('');
  const { busy, error, run } = useTask();
  const lost = async () => {
    if (await confirm("Start again without your old entries?", "The entries in your old backup can't be opened without the phrase, so they'll be erased. Anything saved on this device stays and goes into a new backup.", 'Erase old backup')) {
      await run(() => core.startOver());
    }
  };
  return (
    <Page top={false} footer={<Button label="Open my backup" busy={busy} disabled={!phrase.trim()} onPress={() => void run(() => core.unlockBackup(phrase))} />}>
      <T kind="voice" accessibilityRole="header">Enter your recovery phrase</T>
      <T style={{ marginTop: 8, marginBottom: 22 }}>You have a locked backup. Type the 12 words you saved when you set it up.</T>
      <Field label="12 words" value={phrase} onChangeText={setPhrase} multiline autoCapitalize="none" autoCorrect={false} autoComplete="off" spellCheck={false}
        keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'} autoFocus error={error}
        hint={isRecoveryPhrase(phrase) ? 'That looks complete.' : 'Lowercase, with spaces between words.'} />
      <Button kind="text" label="I don't have my phrase" onPress={() => void lost()} style={{ marginTop: 14 }} />
    </Page>
  );
}

export function Phrase({ navigation }: Props<'Phrase'>) {
  return <PhraseSteps title="Your new recovery phrase" action="Replace my old phrase" onReady={async (p) => { await core.replacePhrase(p); navigation.goBack(); }} />;
}
