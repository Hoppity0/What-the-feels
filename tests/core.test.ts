import { randomBytes, randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { isRecoveryPhrase, keyId, newDataKey, newRecoveryPhrase, open, seal, unwrapDataKey, wrapDataKey } from '../src/crypto/vault';
import { createCore } from '../src/data/core';
import { exportText } from '../src/data/export';
import { memoryDb } from '../src/data/memoryDb';
import type { Row } from '../src/data/types';

const random = (n: number) => new Uint8Array(randomBytes(n));

/** A stand-in server: stores what phones send, and stamps revisions the way the database does. */
function server() {
  const s = { vault: null as null | { wrapped_key: string; key_id: string }, rows: new Map<string, any>(), rev: 0, online: true, deletedUser: false, end: () => {} };
  const guard = () => { if (!s.online) throw new Error('offline'); };
  const remote = {
    async keyId() { guard(); return s.vault?.key_id ?? null; },
    async pull(after: number, limit: number) { guard(); return [...s.rows.values()].filter((r) => r.rev > after).sort((a, b) => a.rev - b.rev).slice(0, limit); },
    async push(rows: any[]) {
      guard();
      for (const r of rows) { const old = s.rows.get(r.id); s.rows.set(r.id, { ...r, ...(old?.deleted ? { deleted: true, blob: null } : {}), rev: ++s.rev }); }
    },
  };
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'sab@example.com' };
  const client = (store: any) => {
    const auth = {
      async getSession() { if (!s.online) return { data: { session: null }, error: { name: 'AuthRetryableFetchError' } }; const v = await store.getItem('session'); return { data: { session: v ? { user: JSON.parse(v) } : null }, error: null }; },
      onAuthStateChange(f: any) { s.end = () => f('SIGNED_OUT'); },
      async signInWithOtp() { return { error: null }; },
      async verifyOtp({ token }: any) { if (token !== '123456') return { data: {}, error: { message: 'bad' } }; await store.setItem('session', JSON.stringify(user)); return { data: { user }, error: null }; },
      async setSession() { await store.setItem('session', JSON.stringify(user)); return { data: { user }, error: null }; },
      async signOut() { await store.removeItem('session'); return { error: null }; },
    };
    return {
      auth,
      from: () => ({
        async insert(v: any) { if (!s.online) return { error: { message: 'x' } }; if (s.vault) return { error: { code: '23505' } }; s.vault = v; return { error: null }; },
        select: () => ({ eq: () => ({ async single() { return s.online && s.vault ? { data: s.vault, error: null } : { data: null, error: { message: 'x' } }; } }) }),
        update: (v: any) => ({ eq: () => ({ select: () => ({ async single() { if (!s.online) return { error: { message: 'x' } }; s.vault = { ...s.vault!, ...v }; return { error: null }; } }) }) }),
      }),
      async rpc() { s.vault = null; s.rows.clear(); return { error: null }; },
      functions: { async invoke() { if (!s.online) return { error: {} }; s.deletedUser = true; s.vault = null; s.rows.clear(); return { error: null }; } },
    } as any;
  };
  return { s, remote, client };
}

function phone(srv?: ReturnType<typeof server>, disk = { meta: {} as Record<string, string>, items: {} as Record<string, Row> }, keys: Record<string, string> = {}, extra: object = {}) {
  const reminders = new Map<string, any>();
  const core = createCore({
    db: memoryDb(disk),
    keychain: { get: async (k) => keys[k] ?? null, set: async (k, v) => { keys[k] = v; }, del: async (k) => { delete keys[k]; } },
    random, uuid: randomUUID,
    reminders: {
      setReminder: async (n, showText) => { reminders.delete(n.id); if (n.remindAt && !n.doneAt) reminders.set(n.id, { n, showText }); },
      clearReminder: async (id) => { reminders.delete(id); },
      clearAllReminders: async () => { reminders.clear(); },
    },
    makeClient: (store) => (srv ? srv.client(store) : null),
    remoteFor: () => srv!.remote as any,
    ...extra,
  });
  return { core, disk, keys, reminders };
}

describe('encryption', () => {
  const key = newDataKey(random);
  it('round-trips any text, and hides its length', () => {
    for (const t of ['', 'hurt', 'माँ से बात करनी है 💙', 'x'.repeat(5000)]) expect(open(key, seal(key, t, 'a', random), 'a')).toBe(t);
    expect(seal(key, 'a', 'r', random).length).toBe(seal(key, 'a'.repeat(200), 'r', random).length);
    expect(seal(key, 'same', 'r', random)).not.toBe(seal(key, 'same', 'r', random));
  });
  it('rejects tampering, the wrong key and swapped records', () => {
    const s = seal(key, 'secret', 'record-1', random);
    const flipped = s.slice(0, 60) + (s[60] === 'A' ? 'B' : 'A') + s.slice(61);
    expect(() => open(key, flipped, 'record-1')).toThrow();
    expect(() => open(key, s, 'record-2')).toThrow();
    expect(() => open(newDataKey(random), s, 'record-1')).toThrow();
  });
  it('opens the backup key only with the right phrase, for the right account', () => {
    const phrase = newRecoveryPhrase(random);
    expect(isRecoveryPhrase(phrase)).toBe(true);
    expect(isRecoveryPhrase(phrase.replace(/ \w+$/, ''))).toBe(false);
    const w = wrapDataKey(key, phrase, 'user-1', random);
    expect(unwrapDataKey(w, `  ${phrase.toUpperCase().split(' ').join('\n ')}`, 'user-1')).toEqual(key);
    expect(() => unwrapDataKey(w, newRecoveryPhrase(random), 'user-1')).toThrow();
    expect(() => unwrapDataKey(w, phrase, 'user-2')).toThrow();
    expect(keyId(key)).toBe(keyId(key));
  });
});

describe('on one phone, no account', () => {
  it('saves entries sealed, and still has them after a restart', async () => {
    const a = phone();
    await a.core.start();
    await a.core.addEntry(['sadness.hurt'], { why: 'What Mum said on Sunday' });
    await a.core.addNote('Talk to Mum', { about: 'Mum', remindAt: '2099-01-01T10:00:00Z' });
    await a.core.setSettings({ welcomed: true });
    expect(a.reminders.size).toBe(1);
    const disk = JSON.stringify(a.disk);
    for (const secret of ['Mum', 'Sunday', 'hurt', 'welcomed', 'entry', 'note"']) expect(disk).not.toContain(secret);

    const again = phone(undefined, a.disk, a.keys);
    await again.core.start();
    expect(again.core.get().items.size).toBe(2);
    expect(again.core.get().settings.welcomed).toBe(true);
  });
  it('starts clean after a reinstall that left old keys behind', async () => {
    const a = phone();
    await a.core.start();
    const old = a.keys['wtf.data'];
    const fresh = phone(undefined, { meta: {}, items: {} }, a.keys);
    await fresh.core.start();
    expect(fresh.keys['wtf.data']).not.toBe(old);
  });
  it('never wipes anything when the keychain is merely locked', async () => {
    const a = phone();
    await a.core.start();
    await a.core.addEntry(['joy']);
    const b = phone(undefined, a.disk, a.keys);
    const broken = createCore({ ...(b as any), db: memoryDb(a.disk), random, uuid: randomUUID, reminders: {} as any, makeClient: () => null, remoteFor: null as any,
      keychain: { get: async () => { throw new Error('locked'); }, set: async () => {}, del: async () => {} } });
    await broken.start();
    expect(broken.get().failed).toBe(true);
    expect(Object.keys(a.disk.items)).toHaveLength(1);
  });
  it('really removes a deleted entry', async () => {
    const a = phone();
    await a.core.start();
    const e = await a.core.addEntry(['joy']);
    await a.core.remove(e.id);
    expect(a.disk.items).toEqual({});
  });
});

describe('with an account', () => {
  let srv: ReturnType<typeof server>;
  let a: ReturnType<typeof phone>;
  let phrase: string;
  const signIn = (p: ReturnType<typeof phone>) => p.core.verifyCode('sab@example.com', '123456');

  beforeEach(async () => {
    srv = server();
    a = phone(srv);
    await a.core.start();
    await a.core.addEntry(['anger.furious'], { why: 'before the account' });
    expect(await signIn(a)).toBe('needs-setup');
    phrase = a.core.makePhrase();
    await a.core.createBackup(phrase);
  });

  it('backs up what was already there, and the server cannot read it', () => {
    expect(srv.s.rows.size).toBe(1);
    const all = JSON.stringify([...srv.s.rows.values(), srv.s.vault]);
    for (const secret of ['before', 'furious', 'anger', a.keys['wtf.data'], ...phrase.split(' ').filter((w) => w.length > 5)]) expect(all).not.toContain(secret);
  });
  it('stays signed in after a restart', async () => {
    const again = phone(srv, a.disk, a.keys);
    await again.core.start();
    expect(again.core.get().account).toMatchObject({ email: 'sab@example.com', vault: 'ok' });
  });
  it('moves to a new phone with the phrase, keeping what each phone had', async () => {
    const b = phone(srv);
    await b.core.start();
    await b.core.addEntry(['calm.hopeful'], { why: 'written on the new phone' });
    expect(await signIn(b)).toBe('needs-phrase');
    await expect(b.core.unlockBackup(newRecoveryPhrase(random))).rejects.toThrow(/don't open/);
    await b.core.unlockBackup(phrase);
    expect([...b.core.get().items.values()].map((i: any) => i.why).sort()).toEqual(['before the account', 'written on the new phone']);
    await a.core.sync();
    expect(a.core.get().items.size).toBe(2);
  });
  it('finishes changing keys if the app was closed halfway', async () => {
    const b = phone(srv);
    await b.core.start();
    await b.core.addEntry(['joy'], { why: 'one' });
    await b.core.addEntry(['joy'], { why: 'two' });
    const next = a.keys['wtf.data'];
    // Simulate a crash: one row already moved, the switch not finished.
    b.keys['wtf.next'] = next;
    const [id, row] = Object.entries(b.disk.items)[0];
    const { fromBase64, recordContext } = await import('../src/crypto/vault');
    const plain = open(fromBase64(b.keys['wtf.data']), row.blob!, recordContext(id));
    b.disk.items[id] = { ...row, blob: seal(fromBase64(next), plain, recordContext(id), random) };
    const again = phone(srv, b.disk, b.keys);
    await again.core.start();
    expect([...again.core.get().items.values()].map((i: any) => i.why).sort()).toEqual(['one', 'two']);
    expect(again.keys['wtf.next']).toBeUndefined();
  });
  it('keeps the newest edit, and never brings back something deleted', async () => {
    const b = phone(srv);
    await b.core.start(); await signIn(b); await b.core.unlockBackup(phrase);
    const [entry] = [...a.core.get().items.values()] as any[];
    await a.core.save({ ...entry, why: 'older edit' });
    await new Promise((r) => setTimeout(r, 5));
    await b.core.save({ ...entry, why: 'newer edit' });
    await b.core.sync(); await a.core.sync(); await b.core.sync();
    expect((a.core.get().items.get(entry.id) as any).why).toBe('newer edit');
    await a.core.remove(entry.id); await a.core.sync();
    await b.core.save({ ...entry, why: 'late edit' });
    await b.core.sync(); await a.core.sync();
    expect(a.core.get().items.has(entry.id)).toBe(false);
    expect(b.core.get().items.has(entry.id)).toBe(false);
    expect(srv.s.rows.get(entry.id).blob).toBeNull();
  });
  it('works offline and catches up later', async () => {
    srv.s.online = false;
    await a.core.addEntry(['fear.anxious']);
    expect(await a.core.sync()).toBe(false);
    expect(await a.core.signOut()).toBe('unsaved');
    expect(a.core.get().items.size).toBe(2);
    srv.s.online = true;
    expect(await a.core.sync()).toBe(true);
    expect(srv.s.rows.size).toBe(2);
  });
  it('clears the phone on sign-out but keeps the backup', async () => {
    expect(await a.core.signOut()).toBe('done');
    expect(a.core.get()).toMatchObject({ account: null });
    expect(a.disk.items).toEqual({});
    expect(srv.s.rows.size).toBe(1);
  });
  it('deletes the content everywhere on "delete everything"', async () => {
    expect(await a.core.removeEverything()).toBe(true);
    expect([...srv.s.rows.values()].every((r) => r.blob === null && r.deleted)).toBe(true);
    expect(a.core.get().account).not.toBeNull();
  });
  it('deletes the account and this phone together, or not at all', async () => {
    srv.s.online = false;
    await expect(a.core.deleteAccount()).rejects.toThrow(/not deleted/);
    expect(a.core.get().items.size).toBe(1);
    srv.s.online = true;
    await a.core.deleteAccount();
    expect(srv.s.deletedUser).toBe(true);
    expect(a.core.get()).toMatchObject({ account: null });
    expect(a.core.get().items.size).toBe(0);
  });
  it('swaps the recovery phrase: new works, old does not', async () => {
    const next = a.core.makePhrase();
    await a.core.replacePhrase(next);
    const b = phone(srv);
    await b.core.start(); await signIn(b);
    await expect(b.core.unlockBackup(phrase)).rejects.toThrow();
    await b.core.unlockBackup(next);
    expect(b.core.get().items.size).toBe(1);
  });
  it('starts over when the phrase is lost, and the other phone notices', async () => {
    const b = phone(srv);
    await b.core.start(); await b.core.addEntry(['calm']); await signIn(b);
    await b.core.startOver();
    expect(b.core.get().account?.vault).toBe('needs-setup');
    await b.core.createBackup(b.core.makePhrase());
    expect(srv.s.rows.size).toBe(1);
    await a.core.addEntry(['joy']); await a.core.sync();
    expect(a.core.get().account?.vault).not.toBe('ok');
    expect(srv.s.rows.size).toBe(1);
  });
});

describe('in a browser', () => {
  it('clears the browser when a session ends elsewhere, once everything is backed up', async () => {
    const srv = server();
    const web = phone(srv, undefined, undefined, { clearWhenSignedOut: true });
    await web.core.start();
    await web.core.verifyCode('sab@example.com', '123456');
    await web.core.createBackup(web.core.makePhrase());
    await web.core.addEntry(['joy']);
    await web.core.sync();
    srv.s.end();
    await new Promise((r) => setTimeout(r, 20));
    expect(web.core.get().account).toBeNull();
    expect(web.disk.items).toEqual({});
    expect(srv.s.rows.size).toBe(1);
  });
  it('stays signed in when the server is unreachable at launch, and signs out only when told', async () => {
    const srv = server();
    const web = phone(srv, undefined, undefined, { clearWhenSignedOut: true });
    await web.core.start();
    await web.core.verifyCode('sab@example.com', '123456');
    await web.core.createBackup(web.core.makePhrase());
    await web.core.addEntry(['joy']);
    await web.core.sync();
    expect(JSON.stringify(web.disk)).not.toContain('sab@example.com');

    srv.s.online = false;
    const again = phone(srv, web.disk, web.keys, { clearWhenSignedOut: true });
    await again.core.start();
    await new Promise((r) => setTimeout(r, 20));
    expect(again.core.get().account).toMatchObject({ email: 'sab@example.com', vault: 'ok' });
    expect(again.core.get().items.size).toBe(1);
    srv.s.online = true;
    expect(await again.core.sync()).toBe(true);

    srv.s.end();
    await new Promise((r) => setTimeout(r, 20));
    const after = phone(srv, web.disk, web.keys, { clearWhenSignedOut: true });
    await after.core.start();
    expect(after.core.get().account).toBeNull();
    expect(after.core.get().items.size).toBe(0);
  });
  it("carries a guest's entries into the account they make later", async () => {
    const srv = server();
    const web = phone(srv, undefined, undefined, { clearWhenSignedOut: true });
    await web.core.start();
    await web.core.continueAsGuest();
    await web.core.addEntry(['joy'], { why: 'as a guest' });
    const again = phone(srv, web.disk, web.keys, { clearWhenSignedOut: true });
    await again.core.start();
    expect(again.core.get().settings.guest).toBe(true);
    expect(again.core.get().items.size).toBe(1);
    expect(srv.s.rows.size).toBe(0);
    await again.core.verifyCode('sab@example.com', '123456');
    expect(await again.core.unsaved()).toBe(1);
    await again.core.createBackup(again.core.makePhrase());
    expect(srv.s.rows.size).toBe(1);
    expect(again.core.get().settings.guest).toBe(false);
  });
  it("never shows a guest someone else's unsaved entries", async () => {
    const srv = server();
    const web = phone(srv, undefined, undefined, { clearWhenSignedOut: true });
    await web.core.start();
    await web.core.verifyCode('sab@example.com', '123456');
    await web.core.createBackup(web.core.makePhrase());
    srv.s.online = false;
    await web.core.addEntry(['anger'], { why: 'private' });
    srv.s.end();
    await new Promise((r) => setTimeout(r, 20));
    expect(web.core.get().account).toBeNull();
    await expect(web.core.continueAsGuest()).rejects.toThrow('waiting to be backed up');
    expect(web.core.get().settings.guest).toBe(false);
    expect(Object.keys(web.disk.items)).toHaveLength(1);
  });
  const google = (back: object | null, more: object = {}) => {
    const went: string[] = [];
    return { went, google: {
      isOn: async () => true, address: async () => ({ url: 'https://google.test', flowId: 'f' }), tokens: async () => ({ access_token: 'a', refresh_token: 'r' }),
      canLeave: async () => true, returnTo: () => 'https://wtfeels.com/', go: (u: string) => { went.push(u); }, back: () => back, forgetOnClose: async () => { went.push('forget'); }, ...more,
    } };
  };
  it('signs in with Google across the trip away, bringing guest entries along', async () => {
    const srv = server();
    const out = google(null);
    const web = phone(srv, undefined, undefined, { clearWhenSignedOut: true, ...out });
    await web.core.start();
    await web.core.continueAsGuest();
    await web.core.addEntry(['joy']);
    await web.core.continueWithGoogle(false);
    expect(out.went).toEqual(['https://google.test']);
    const home = google({ code: 'x' });
    const again = phone(srv, web.disk, web.keys, { clearWhenSignedOut: true, ...home });
    await again.core.start();
    expect(again.core.get().account).toMatchObject({ email: 'sab@example.com', vault: 'needs-setup' });
    expect(again.core.get().items.size).toBe(1);
    expect(home.went).toEqual(['forget']);
  });
  it('ignores a Google code this browser never asked for, and explains a cancelled one', async () => {
    const srv = server();
    const a = phone(srv, undefined, undefined, { clearWhenSignedOut: true, ...google({ code: 'planted' }) });
    await a.core.start();
    expect(a.core.get().account).toBeNull();
    await a.core.continueWithGoogle(true);
    const b = phone(srv, a.disk, a.keys, { clearWhenSignedOut: true, ...google({ error: 'access_denied' }) });
    await b.core.start();
    expect(b.core.get().account).toBeNull();
    expect(b.core.get().googleProblem).toContain('cancelled');
  });
  it("won't leave for Google when that would lose entries, or when it's switched off", async () => {
    const lost = google(null, { canLeave: async () => false });
    const a = phone(server(), undefined, undefined, lost);
    await a.core.start();
    await expect(a.core.continueWithGoogle(true)).rejects.toThrow('would be lost');
    const off = google(null, { isOn: async () => false });
    const b = phone(server(), undefined, undefined, off);
    await b.core.start();
    await expect(b.core.continueWithGoogle(true)).rejects.toThrow("isn't turned on");
    expect([...lost.went, ...off.went]).toEqual([]);
  });
  it("never mixes one person's leftovers into another person's backup", async () => {
    const srv = server();
    const web = phone(srv, undefined, undefined, { clearWhenSignedOut: true });
    await web.core.start();
    await web.core.addEntry(['anger'], { why: 'someone else wrote this' });
    web.disk.meta.owner = 'a-different-person';
    await web.core.verifyCode('sab@example.com', '123456');
    expect(web.core.get().items.size).toBe(0);
    expect(web.disk.items).toEqual({});
  });
});

it('exports something a person can read', async () => {
  const a = phone();
  await a.core.start();
  await a.core.addEntry(['sadness.hurt.let-down', 'anger'], { why: 'the call', about: ['A promise'], talk: [{ ask: 'What would feel kind right now?', answer: 'an early night' }], strength: 4 });
  const text = exportText([...a.core.get().items.values()]);
  expect(text).toContain('Let down and anger (strength 4 of 5)');
  expect(text).toContain('What hurt? A promise. the call');
  expect(text).toContain('What would feel kind right now? an early night');
});
