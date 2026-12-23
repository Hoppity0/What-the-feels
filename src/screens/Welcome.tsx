import React, { useState } from 'react';
import { View } from 'react-native';
import { hasBackend } from '../config';
import { core } from '../data/store';
import { AgreeTick } from '../ui/Agree';
import { Button, Page, T } from '../ui/kit';
import { Mark } from '../ui/Logo';

/** First launch on a phone. */
export function Welcome({ onSignIn }: { onSignIn: () => void }) {
  const [adult, setAdult] = useState(false);
  const enter = async (signIn: boolean) => { await core.setSettings({ welcomed: true }); if (signIn) onSignIn(); };
  return (
    <Page maxWidth={460} footer={
      <View style={{ gap: 6 }}>
        <View style={{ marginBottom: 8 }}><AgreeTick on={adult} onPress={() => setAdult(!adult)} /></View>
        <Button label={hasBackend ? 'Sign in or create an account' : 'Start'} disabled={!adult} onPress={() => void enter(hasBackend)} />
        {hasBackend ? <Button kind="text" label="Use it without an account" disabled={!adult} onPress={() => void enter(false)} /> : null}
      </View>}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <View style={{ marginLeft: -14 }}><Mark size={190} /></View>
        <T kind="hero" accessibilityRole="header" style={{ fontSize: 54, lineHeight: 56, letterSpacing: -2.2, marginTop: 12 }}>What The Feels</T>
        <T kind="title" style={{ marginTop: 10 }}>Find the word for what you're feeling, and talk to yourself about it.</T>
        <T soft style={{ marginTop: 14 }}>What you log is locked on this phone. Nobody else can read it, including us. No ads, no tracking.</T>
      </View>
    </Page>
  );
}
