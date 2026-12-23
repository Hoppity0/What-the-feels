import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { AI_PROVIDER, HERE, onWeb, SITE_URL, SUPPORT_EMAIL } from '../config';
import { openPage } from '../ui/Agree';
import { core, useApp } from '../data/store';
import { exportText } from '../data/export';
import { useNavigation } from '../nav';
import { canLock, unlock } from '../platform/guard';
import { shareText } from '../platform/share';
import { Button, confirm, Field, Group, Page, Row, T, tell, useTask } from '../ui/kit';
import { clock, dayName } from '../ui/time';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={{ marginTop: 30, gap: 12 }}><T kind="title">{title}</T><Group>{children}</Group></View>
);

export function You() {
  const nav = useNavigation();
  const { settings, account, sync, items } = useApp((s) => s);
  const { busy, error, run } = useTask();
  const [password, setPassword] = useState<string>();

  const backup = !account ? undefined
    : account.vault !== 'ok' ? 'Backup is waiting for your recovery phrase'
      : sync.status === 'syncing' ? 'Backing up…'
        : sync.status === 'offline' ? "Can't reach the server. It'll try again."
          : sync.at ? `Backed up ${dayName(new Date(sync.at).toISOString()).toLowerCase()} at ${clock(new Date(sync.at).toISOString())}` : 'Backup is on';

  const lock = async (on: boolean) => {
    if (on && !(await canLock())) return tell('Set up a screen lock first', "Turn on a passcode, fingerprint or face unlock in your phone's settings. Then you can lock What The Feels too.");
    if (await unlock(on ? 'Turn on the lock' : 'Turn off the lock')) await core.setSettings({ lock: on });
  };
  const guarded = async (why: string) => !settings.lock || unlock(why);

  const save = async () => {
    if (!(await guarded('Save a copy of your entries'))) return;
    if (await confirm('Save a readable copy?', "The file isn't locked. Anyone who gets it can read it, so choose where it goes with care.", 'Save a copy', false)) {
      await run(() => shareText('what-the-feels.txt', exportText([...items.values()]), 'text/plain'));
    }
  };
  const eraseAll = async () => {
    if (!(await confirm('Delete everything you logged?', `All your entries and notes will be erased from this ${HERE}${account ? ' and from your backup. Your account stays' : ''}. This can't be undone.`, 'Delete everything'))) return;
    const done = await core.removeEverything();
    tell('Deleted', done ? 'Your entries and notes are gone.' : "They're gone from here. The backup couldn't be reached, so it will be erased the next time you're online with the app open.");
  };
  const deleteAccount = async () => {
    if (!(await guarded('Delete your account'))) return;
    if (!(await confirm('Delete your account?', "Your account, your backup and everything on this device will be erased straight away. We can't bring any of it back.", 'Delete account'))) return;
    if (await run(() => core.deleteAccount())) tell('Account deleted', 'Your account and everything in it are gone.');
  };
  const signOut = async () => {
    if (!(await confirm('Sign out?', `This clears your entries from this ${HERE}. To see them again, sign in with your email and your 12-word recovery phrase.`, 'Sign out'))) return;
    await run(async () => {
      if ((await core.signOut()) === 'unsaved'
        && (await confirm("Some entries aren't backed up", 'If you sign out now, those entries will be lost. Connect to the internet first to keep them.', 'Sign out anyway'))) await core.signOut(true);
    });
  };

  return (
    <Page>
      <T kind="voice" accessibilityRole="header">You</T>

      {account ? (
        <View style={{ marginTop: 6, gap: 12 }}>
          <T soft>{`${account.email}\n${backup}`}</T>
          {account.vault !== 'ok' ? <Button label="Finish setting up backup" onPress={() => nav.navigate('Account')} /> : null}
        </View>
      ) : (
        <View style={{ marginTop: 6, gap: 14 }}>
          <T soft>{`Your entries are only on this ${HERE}. With an account they're also backed up, locked with a key only you have.`}</T>
          <Button kind="quiet" label="Sign in or create an account" onPress={() => nav.navigate('Account')} />
        </View>
      )}

      <Section title="Help">
        <Row title="Talk to someone now" detail="Free helplines, run by people" onPress={() => nav.navigate('Help')} />
      </Section>

      <Section title="Privacy">
        {onWeb ? null : <Row title="Lock the app" detail="Ask for your face, fingerprint or passcode" value={settings.lock} onToggle={(v) => void lock(v)} />}
        {onWeb ? null : <Row title="Hide in the app switcher" detail="Also stops screenshots on Android" value={settings.hideInSwitcher} onToggle={(v) => void core.setSettings({ hideInSwitcher: v })} />}
        {onWeb ? null : <Row title="Show note text in reminders" detail={'Off means it only says "You left yourself a note"'} value={settings.showNoteInReminder} onToggle={(v) => void core.setSettings({ showNoteInReminder: v })} />}
        <Row title="AI companion" detail={settings.companion ? `On. What you say to it goes to ${AI_PROVIDER}` : 'Off. Nothing you write leaves this device unlocked'} value={settings.companion}
          onToggle={(v) => (v ? nav.navigate('Companion') : void core.setSettings({ companion: false }))} />
        <Row title="What we can and can't see" onPress={() => nav.navigate('Privacy')} />
      </Section>

      <Section title="Your data">
        <Row title="Save a copy" detail="Everything you've logged, as a readable file" onPress={() => void save()} />
        {account?.vault === 'ok' ? <Row title="Make a new recovery phrase" detail="The old one stops working" onPress={async () => (await guarded('Make a new recovery phrase')) && nav.navigate('Phrase')} /> : null}
        {account ? <Row title="Set a sign-in password" detail="Optional, instead of emailed codes" onPress={() => setPassword(password === undefined ? '' : undefined)} /> : null}
        {password !== undefined && account ? (
          <View style={{ gap: 10, paddingVertical: 14 }}>
            <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" hint="At least 10 characters. This only signs you in. It can't open your backup." />
            <Button kind="quiet" label="Set password" disabled={password.length < 10} busy={busy} onPress={async () => { if (await run(() => core.setPassword(password))) { setPassword(undefined); tell('Password set', 'You can now sign in with it.'); } }} />
          </View>
        ) : null}
        <Row title="Delete everything I logged" onPress={() => void eraseAll()} danger />
        {account ? <Row title="Delete my account" onPress={() => void deleteAccount()} danger /> : null}
        {account ? <Row title="Sign out" onPress={() => void signOut()} /> : null}
      </Section>
      {error ? <T kind="small" accessibilityRole="alert" style={{ marginTop: 12 }}>{error}</T> : null}

      <Section title="About">
        {SITE_URL ? <Row title="Privacy policy" onPress={() => openPage('privacy')} /> : null}
        {SITE_URL ? <Row title="Terms" onPress={() => openPage('terms')} /> : null}
        {SUPPORT_EMAIL ? <Row title="Contact us" detail={SUPPORT_EMAIL} onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} /> : null}
      </Section>
      <T kind="small" soft style={{ marginTop: 16 }}>What The Feels helps you notice and name feelings. It isn't medical advice and doesn't diagnose or treat anything. Talk to a doctor before making decisions about your health.</T>
    </Page>
  );
}
