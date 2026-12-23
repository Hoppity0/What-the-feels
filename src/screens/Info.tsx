import React from 'react';
import { Linking, View } from 'react-native';
import { FIND_A_LINE, linesNearby } from '../ai/safety';
import { AI_PROVIDER, HERE, onWeb } from '../config';
import { call } from '../ui/CareCard';
import { Button, Page, T } from '../ui/kit';

export function Help() {
  return (
    <Page top={false}>
      <T kind="voice" accessibilityRole="header">Talk to someone now</T>
      <T style={{ marginTop: 8 }}>If you or someone near you is in danger, call your local emergency number first. In India that's 112.</T>
      <View style={{ gap: 22, marginTop: 24 }}>
        {linesNearby().map((l) => (
          <View key={l.name} style={{ gap: 8 }}>
            <View><T kind="strong">{l.region}</T><T soft>{`${l.name}. ${l.note}.`}</T></View>
            <Button kind="quiet" label={`Call ${l.shown}`} onPress={() => call(l.number)} />
          </View>
        ))}
        <View style={{ gap: 8 }}>
          <View><T kind="strong">Somewhere else</T><T soft>Find a Helpline lists free lines in most countries.</T></View>
          <Button kind="quiet" label="Open findahelpline.com" onPress={() => void Linking.openURL(FIND_A_LINE)} />
        </View>
      </View>
    </Page>
  );
}

const Part = ({ title, children }: { title: string; children: string }) => <View style={{ gap: 4 }}><T kind="strong">{title}</T><T>{children}</T></View>;

export function Privacy() {
  return (
    <Page top={false}>
      <T kind="voice" accessibilityRole="header">What we can and can't see</T>
      <View style={{ gap: 20, marginTop: 16 }}>
        <Part title="Without an account">{`Nothing you log. Everything stays on this ${HERE}, locked with a key kept ${onWeb ? "in the browser's own storage. Clearing this site's data erases it" : "in the phone's secure storage"}.`}</Part>
        <Part title="With an account, we can see">Your email address, your name and photo if you signed in with Google, how many entries you have, roughly how big they are, and when they were last backed up. If you use the companion, how many messages you sent today. Our hosting company also keeps short-lived connection logs, which include your internet address.</Part>
        <Part title="With an account, we can't see">What you felt, when you felt it, or anything you wrote. Entries are locked before they leave your device, and only your 12-word recovery phrase opens them.</Part>
        <Part title="If you talk to the companion">{`That conversation goes to ${AI_PROVIDER} so it can answer you. Our server passes it along and keeps no copy. The app forgets it when you close the chat.`}</Part>
        <Part title="Reminders">They're set on your phone. We don't know you have any.</Part>
        <Part title="Watching how you use the app">We don't. There are no ads, no analytics and no trackers.</Part>
      </View>
    </Page>
  );
}
