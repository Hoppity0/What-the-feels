import type { SupabaseClient } from '@supabase/supabase-js';
import {
  fromBase64, isRecoveryPhrase, keyId, newDataKey, newRecoveryPhrase, open, recordContext, seal, toBase64,
  unwrapDataKey, wrapDataKey, type Random,
} from '../crypto/vault';
import { syncOnce, WrongKeyError, type Remote } from './sync';
import type { SessionStore, Tokens } from './supabase';
import { DEFAULT_SETTINGS, type Db, type Entry, type Item, type Note, type Settings } from './types';

export type Account = {
  id: string;
  email: string;
  /** 'ok' means entries are backing up. The other two need the user to do something first. */
  vault: 'unknown' | 'needs-setup' | 'needs-phrase' | 'ok';
};

export type State = {
  ready: boolean;
  failed: boolean;
  settings: Settings;
  items: ReadonlyMap<string, Item>;
  account: Account | null;
  sync: { status: 'idle' | 'syncing' | 'offline'; at?: number };
  /** Why coming back from Google didn't sign them in. */
  googleProblem?: string;
};

export type Deps = {
  db: Db;
  keychain: { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; del(k: string): Promise<void> };
  random: Random;
  uuid: () => string;
  reminders: {
    setReminder(n: Note, showText: boolean): Promise<void>;
    clearReminder(id: string): Promise<void>;
    clearAllReminders(): Promise<void>;
  };
  makeClient: (s: SessionStore) => SupabaseClient | null;
  remoteFor: (c: SupabaseClient, userId: string) => Remote;
  /** Tells other open tabs that something changed. */
  announce?: (what: 'items' | 'restart') => void;
  /** Browsers may be shared, so there a session that ends takes its entries with it. */
  clearWhenSignedOut?: boolean;
  google?: {
    isOn(): Promise<boolean>;
    address(s: SessionStore, returnTo: string): Promise<{ url: string; flowId?: string }>;
    tokens(s: SessionStore, code: string, flowId?: string): Promise<Tokens>;
    canLeave(): Promise<boolean>;
    returnTo(): string;
    go(url: string): void;
    back(): { code?: string; error?: string } | null;
    forgetOnClose(): Promise<void>;
  };
};

const DEVICE_KEY = 'wtf.device'; // seals settings and the sign-in session on this phone
const DATA_KEY = 'wtf.data'; // seals entries and notes
const NEXT_KEY = 'wtf.next'; // only present while moving to an account's existing key

export class Friendly extends Error {}
const OFFLINE = "Can't reach the server right now. Your entries are safe on this device.";

export function createCore(deps: Deps) {
  const { db, keychain, random, reminders } = deps;
  let state: State = {
    ready: false, failed: false, settings: DEFAULT_SETTINGS, items: new Map(), account: null, sync: { status: 'idle' },
  };
  let deviceKey: Uint8Array;
  let dataKey: Uint8Array;
  let client: SupabaseClient | null = null;
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<boolean> | null = null;
  let leaving = false;
  const announce = deps.announce ?? (() => {});

  const set = (patch: Partial<State>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };

  // ---------- keys and sealed settings ----------

  const metaGet = async (k: string) => {
    const v = await db.getMeta(k);
    if (!v) return null;
    try { return open(deviceKey, v, `wtfeels/meta/${k}`); } catch { return null; }
  };
  const metaSet = (k: string, v: string) => db.setMeta(k, seal(deviceKey, v, `wtfeels/meta/${k}`, random));

  const session: SessionStore = {
    getItem: (k) => metaGet(k),
    setItem: (k, v) => metaSet(k, v),
    removeItem: (k) => db.delMeta(k),
  };

  async function makeKeys() {
    deviceKey = newDataKey(random);
    dataKey = newDataKey(random);
    await keychain.set(DEVICE_KEY, toBase64(deviceKey));
    await keychain.set(DATA_KEY, toBase64(dataKey));
    await db.setMeta('installed', '1');
  }

  async function loadKeys() {
    // iOS keeps Keychain items after an app is deleted. A fresh install must not inherit them.
    if (!(await db.getMeta('installed'))) {
      await Promise.all([DEVICE_KEY, DATA_KEY, NEXT_KEY].map(keychain.del));
      return makeKeys();
    }
    const [device, data, next] = [await keychain.get(DEVICE_KEY), await keychain.get(DATA_KEY), await keychain.get(NEXT_KEY)];
    if (!device || !data) {
      // Files restored onto another phone without their keys can never be read again.
      await db.wipe();
      return makeKeys();
    }
    deviceKey = fromBase64(device);
    dataKey = fromBase64(data);
    if (next) await moveToKey(fromBase64(next));
  }

  /** Re-seals everything with an account's key. Safe to interrupt: it resumes on next launch. */
  async function moveToKey(next: Uint8Array) {
    await keychain.set(NEXT_KEY, toBase64(next));
    for (const row of await db.rows()) {
      if (!row.blob) continue;
      const context = recordContext(row.id);
      let plain: string;
      try { plain = open(dataKey, row.blob, context); } catch { continue; } // already moved
      await db.put({ ...row, blob: seal(next, plain, context, random), dirty: true });
    }
    await keychain.set(DATA_KEY, toBase64(next));
    dataKey = next;
    await keychain.del(NEXT_KEY);
  }

  async function loadItems() {
    const items = new Map<string, Item>();
    for (const row of await db.rows()) {
      if (!row.blob || row.deleted) continue;
      try { items.set(row.id, JSON.parse(open(dataKey, row.blob, recordContext(row.id)))); } catch { /* unreadable, leave it */ }
    }
    set({ items });
  }

  // ---------- start ----------

  async function start() {
    try {
      set({ failed: false });
      await db.open();
      await loadKeys();
      const saved = await metaGet('settings');
      set({ settings: { ...DEFAULT_SETTINGS, ...(saved ? JSON.parse(saved) : {}) } });
      await loadItems();
      client = deps.makeClient(session);
      if (client) {
        client.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') void sessionEnded(); });
        // Renewing an old session needs the server and can take half a minute to give up. Open with
        // the account we already know, so a bad connection never looks like being signed out.
        const known = await metaGet('account');
        if (known) {
          const vault = ((await db.getMeta('vault')) as Account['vault'] | null) ?? 'unknown';
          set({ account: { ...JSON.parse(known), vault } });
          void checkSession();
        } else await checkSession();
        await finishGoogle();
      }
      set({ ready: true });
      if (state.account) void sync();
    } catch {
      set({ failed: true });
    }
  }

  const remember = (user: { id: string; email?: string }) => metaSet('account', JSON.stringify({ id: user.id, email: user.email ?? '' }));

  async function checkSession() {
    const answer = await client!.auth.getSession().catch(() => null);
    if (!answer || leaving) return;
    const user = answer.data.session?.user;
    if (user) {
      const vault = ((await db.getMeta('vault')) as Account['vault'] | null) ?? 'unknown';
      await remember(user);
      set({ account: { id: user.id, email: user.email ?? '', vault } });
    } else if (!answer.error) await sessionEnded(); // an error only means we couldn't ask
  }

  /** The account was deleted elsewhere, or the session was revoked. On phones, entries stay. */
  async function sessionEnded() {
    if (!state.account || leaving) return;
    if (deps.clearWhenSignedOut && !(await unsaved())) return wipePhone();
    await db.delMeta('account');
    set({ account: null });
  }

  // ---------- entries and notes ----------

  async function save<T extends Item>(item: T): Promise<T> {
    const next = { ...item, updatedAt: Date.now() };
    await db.put({ id: next.id, blob: seal(dataKey, JSON.stringify(next), recordContext(next.id), random), dirty: true, deleted: false });
    set({ items: new Map(state.items).set(next.id, next) });
    if (next.kind === 'note') await reminders.setReminder(next, state.settings.showNoteInReminder);
    announce('items');
    soon();
    return next;
  }

  const addEntry = (feelings: string[], more: Partial<Entry> = {}) =>
    save<Entry>({ kind: 'entry', id: deps.uuid(), feelings, at: new Date().toISOString(), updatedAt: 0, ...more });

  const addNote = (text: string, more: Partial<Note> = {}) =>
    save<Note>({ kind: 'note', id: deps.uuid(), text, createdAt: new Date().toISOString(), updatedAt: 0, ...more });

  async function remove(id: string) {
    if (state.account) await db.put({ id, blob: null, dirty: true, deleted: true });
    else await db.drop(id);
    const items = new Map(state.items);
    items.delete(id);
    set({ items });
    await reminders.clearReminder(id);
    announce('items');
    soon();
  }

  /** Returns false if the backup copy couldn't be reached yet. It is deleted on the next sync. */
  async function removeEverything(): Promise<boolean> {
    for (const row of await db.rows()) {
      if (state.account) await db.put({ id: row.id, blob: null, dirty: true, deleted: true });
      else await db.drop(row.id);
    }
    set({ items: new Map() });
    await reminders.clearAllReminders();
    announce('items');
    return state.account ? sync() : true;
  }

  async function setSettings(patch: Partial<Settings>) {
    const settings = { ...state.settings, ...patch };
    await metaSet('settings', JSON.stringify(settings));
    set({ settings });
    if ('showNoteInReminder' in patch) await resetReminders();
  }

  async function resetReminders() {
    for (const item of state.items.values()) {
      if (item.kind === 'note') await reminders.setReminder(item, state.settings.showNoteInReminder);
    }
  }

  // ---------- account ----------

  const need = () => {
    if (!client) throw new Friendly("Accounts aren't connected in this build.");
    return client;
  };
  const setVault = async (vault: Account['vault']) => {
    await db.setMeta('vault', vault);
    if (state.account) set({ account: { ...state.account, vault } });
  };

  async function sendCode(email: string) {
    const { error } = await need().auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error?.code === 'signup_disabled' || error?.code === 'otp_disabled') throw new Friendly("What The Feels is invite-only for now, and this email isn't on the list yet.");
    if (error) throw new Friendly(error.status === 429 ? 'Too many codes requested. Wait a minute, then try again.' : `The code couldn't be sent. ${error.message}`);
  }

  async function finishSignIn(user: { id: string; email?: string } | null | undefined) {
    if (!user) throw new Friendly('Sign-in did not finish. Try again.');
    // In a shared browser, never let one person's leftover entries join another person's backup.
    const owner = await db.getMeta('owner');
    if (deps.clearWhenSignedOut && owner && owner !== user.id) {
      for (const row of await db.rows()) await db.drop(row.id);
      set({ items: new Map() });
    }
    await db.setMeta('owner', user.id);
    await remember(user);
    set({ account: { id: user.id, email: user.email ?? '', vault: 'unknown' } });
    // So that a session ending later leads back to the sign-in page, not into their entries.
    if (state.settings.guest) await setSettings({ guest: false });
    return checkVault();
  }

  /** Entries stay in this browser only. Signing in later carries them into the account. */
  async function continueAsGuest() {
    // Someone signed in here before. If their entries are still waiting to back up, a guest mustn't see them.
    if (await db.getMeta('owner')) {
      if ((await db.rows()).length) throw new Friendly("Someone's entries on this browser are still waiting to be backed up. Sign in to that account first.");
      await db.delMeta('owner');
    }
    await setSettings({ welcomed: true, guest: true });
  }

  async function verifyCode(email: string, token: string) {
    const { data, error } = await need().auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw new Friendly("That code didn't work. Check it, or send a new one.");
    return finishSignIn(data.user);
  }

  /** Leaves for Google's page. `finishGoogle` picks up when they come back. */
  async function continueWithGoogle(stay: boolean) {
    const google = deps.google;
    if (!google) throw new Friendly("Google sign-in isn't available here.");
    need();
    set({ googleProblem: undefined });
    if (!(await google.canLeave())) {
      throw new Friendly("Google sign-in has to leave this page, and this browser isn't saving anything, so what you've written here would be lost. Use an emailed code instead.");
    }
    const on = await google.isOn().catch(() => { throw new Friendly("Can't reach the server right now. Try again in a moment."); });
    if (!on) throw new Friendly("Google sign-in isn't turned on yet. Use an emailed code instead.");
    await setSettings({ welcomed: true });
    const { url, flowId } = await google.address(session, google.returnTo());
    await metaSet('google', JSON.stringify({ stay, flowId }));
    google.go(url);
  }

  async function finishGoogle() {
    const back = deps.google?.back();
    if (!back) return;
    const asked = await metaGet('google');
    if (!asked || state.account) return; // only finish a sign-in that this browser started
    await db.delMeta('google');
    const { stay, flowId } = JSON.parse(asked) as { stay: boolean; flowId?: string };
    try {
      if (back.error === 'signup_disabled') throw new Friendly("What The Feels is invite-only for now, and this email isn't on the list yet.");
      if (back.error === 'access_denied') throw new Friendly('Google sign-in was cancelled.');
      if (!back.code) throw new Error(back.error);
      if (!stay) await deps.google!.forgetOnClose();
      const { data, error } = await need().auth.setSession(await deps.google!.tokens(session, back.code, flowId));
      if (error) throw error;
      await finishSignIn(data.user);
    } catch (e) {
      // Once there's an account, the next screen checks the backup again and shows its own message.
      if (!state.account) set({ googleProblem: e instanceof Friendly ? e.message : "Google sign-in didn't finish. Try again, or use an emailed code." });
    }
  }

  async function signInWithPassword(email: string, password: string) {
    const { data, error } = await need().auth.signInWithPassword({ email, password });
    if (error) throw new Friendly("That email and password don't match an account.");
    return finishSignIn(data.user);
  }

  async function setPassword(password: string) {
    const { error } = await need().auth.updateUser({ password });
    if (error) throw new Friendly(error.message);
  }

  async function checkVault(): Promise<Account['vault']> {
    const theirs = await deps.remoteFor(need(), state.account!.id).keyId().catch(() => { throw new Friendly(OFFLINE); });
    const vault = theirs === null ? 'needs-setup' : theirs === keyId(dataKey) ? 'ok' : 'needs-phrase';
    await setVault(vault);
    if (vault === 'ok') void sync();
    return vault;
  }

  const makePhrase = () => newRecoveryPhrase(random);

  async function markAllForBackup() {
    await db.setMeta('cursor', '0');
    for (const row of await db.rows()) await db.put({ ...row, dirty: true });
  }

  async function createBackup(phrase: string) {
    const { id } = state.account!;
    const { error } = await need().from('vaults').insert({ user_id: id, wrapped_key: wrapDataKey(dataKey, phrase, id, random), key_id: keyId(dataKey) });
    if (error) {
      // Another phone finished setup first, so this one needs that phone's phrase.
      if (error.code === '23505') { await checkVault(); return; }
      throw new Friendly(OFFLINE);
    }
    await markAllForBackup();
    await setVault('ok');
    announce('restart');
    await sync();
  }

  async function unlockBackup(phrase: string) {
    if (!isRecoveryPhrase(phrase)) throw new Friendly("That isn't a full recovery phrase. It should be 12 words, in order.");
    const { id } = state.account!;
    const { data, error } = await need().from('vaults').select('wrapped_key').eq('user_id', id).single();
    if (error) throw new Friendly(OFFLINE);
    let key: Uint8Array;
    try { key = unwrapDataKey(data.wrapped_key, phrase, id); } catch {
      throw new Friendly("Those words are valid, but they don't open this backup. Check the order, or look for a newer phrase.");
    }
    await moveToKey(key);
    await db.setMeta('cursor', '0');
    await setVault('ok');
    announce('restart');
    await sync();
  }

  async function replacePhrase(phrase: string) {
    const { id } = state.account!;
    const { error } = await need().from('vaults').update({ wrapped_key: wrapDataKey(dataKey, phrase, id, random) }).eq('user_id', id).select('user_id').single();
    if (error) throw new Friendly(`The new phrase wasn't saved, so keep using your old one. ${OFFLINE}`);
  }

  /** For someone who has lost their phrase: erase the locked backup and begin a new one. */
  async function startOver() {
    const { error } = await need().rpc('reset_backup');
    if (error) throw new Friendly(OFFLINE);
    await markAllForBackup();
    await setVault('needs-setup');
  }

  async function wipePhone() {
    clearTimeout(timer);
    await running?.catch(() => {});
    await reminders.clearAllReminders();
    await db.wipe();
    await Promise.all([DEVICE_KEY, DATA_KEY, NEXT_KEY].map(keychain.del));
    await makeKeys();
    set({ account: null, items: new Map(), settings: DEFAULT_SETTINGS, sync: { status: 'idle' } });
    announce('restart');
  }

  async function leave() {
    leaving = true;
    try {
      await client?.auth.signOut({ scope: 'local' }).catch(() => {});
      await wipePhone();
    } finally { leaving = false; }
  }

  const unsaved = async () => state.account ? (await db.rows()).filter((r) => r.dirty).length : 0;

  /** Signing out clears this phone. Entries come back with a sign-in and the recovery phrase. */
  async function signOut(evenIfUnsaved = false): Promise<'done' | 'unsaved'> {
    if (state.account?.vault === 'ok') await sync();
    if (!evenIfUnsaved && (await unsaved())) return 'unsaved';
    await leave();
    return 'done';
  }

  async function deleteAccount() {
    const { error } = await need().functions.invoke('delete-account', { method: 'POST' });
    if (error) throw new Friendly('Your account was not deleted. Check your connection and try again.');
    await leave();
  }

  // ---------- sync ----------

  const soon = () => {
    clearTimeout(timer);
    if (state.account?.vault === 'ok') timer = setTimeout(() => void sync(), 1500);
  };

  async function sync(): Promise<boolean> {
    if (running) { await running; }
    return (running = runSync().finally(() => { running = null; }));
  }

  async function runSync(): Promise<boolean> {
    const account = state.account;
    if (!client || !account) return false;
    try {
      if (account.vault === 'unknown') {
        const theirs = await deps.remoteFor(client, account.id).keyId();
        await setVault(theirs === null ? 'needs-setup' : theirs === keyId(dataKey) ? 'ok' : 'needs-phrase');
      }
      if (state.account?.vault !== 'ok') return false;
      set({ sync: { ...state.sync, status: 'syncing' } });
      const before = [...state.items.keys()];
      const { changed } = await syncOnce(db, deps.remoteFor(client, account.id), dataKey, keyId(dataKey));
      if (changed) {
        await loadItems();
        for (const id of before) if (!state.items.has(id)) await reminders.clearReminder(id);
        await resetReminders();
        announce('items');
      }
      set({ sync: { status: 'idle', at: Date.now() } });
      return true;
    } catch (e) {
      if (e instanceof WrongKeyError) await setVault('unknown');
      set({ sync: { ...state.sync, status: e instanceof WrongKeyError ? 'idle' : 'offline' } });
      return false;
    }
  }

  return {
    get: () => state,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
    client: () => client,
    start, addEntry, addNote, save, remove, removeEverything, setSettings,
    sendCode, continueAsGuest, verifyCode, continueWithGoogle, signInWithPassword, setPassword, checkVault, makePhrase, createBackup, unlockBackup, replacePhrase, startOver,
    signOut, deleteAccount, sync, unsaved, reload: loadItems,
  };
}

export type Core = ReturnType<typeof createCore>;
