/**
 * Where the web app keeps things. Browser only: nothing on phones imports this.
 *
 * Browsers have no keychain, so the keys are sealed with a WebCrypto key that is marked
 * non-extractable: scripts can use it on this device, but nobody can read it out or copy it away.
 * If someone chooses not to stay signed in, everything lives in memory and goes with the page.
 */
type Store = 'meta' | 'items' | 'keys';
const STORES: Store[] = ['meta', 'items', 'keys'];
const memory: Record<Store, Map<string, unknown>> = { meta: new Map(), items: new Map(), keys: new Map() };
let idb: IDBDatabase | null = null;
let opening: Promise<void> | undefined;

const connect = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('wtfeels', 1);
  r.onupgradeneeded = () => STORES.forEach((s) => r.result.createObjectStore(s));
  r.onsuccess = () => { const db = r.result; db.onversionchange = () => db.close(); ok(db); };
  r.onerror = r.onblocked = () => no(r.error);
});

// Private windows can refuse. Memory still works.
export const openStore = () => (opening ??= connect().then((db) => { idb = db; }, () => {}));

/** Finishes only once the browser has really committed, so a full disk is an error and not a silent loss. */
const run = <T>(db: IDBDatabase, s: Store, mode: IDBTransactionMode, work: (o: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((ok, no) => {
  const tx = db.transaction(s, mode);
  const r = work(tx.objectStore(s));
  if (mode === 'readwrite') tx.commit?.(); // don't wait for the event loop, the page may be closing
  tx.oncomplete = () => ok(r.result);
  tx.onabort = () => no(tx.error ?? r.error);
});

/** Safari can drop the connection while a tab sleeps. Reconnect once before giving up. */
async function use<T>(s: Store, mode: IDBTransactionMode, work: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  try { return await run(idb!, s, mode, work); } catch (e) {
    if ((e as DOMException)?.name !== 'InvalidStateError' || !idb) throw e;
    idb = await connect();
    return run(idb, s, mode, work);
  }
}

export const kv = {
  get: async <T>(s: Store, k: string) => (idb ? (await use(s, 'readonly', (o) => o.get(k))) ?? null : memory[s].get(k) ?? null) as T | null,
  all: async <T>(s: Store) => (idb ? await use(s, 'readonly', (o) => o.getAll()) : [...memory[s].values()]) as T[],
  set: async (s: Store, k: string, v: unknown) => { if (idb) await use(s, 'readwrite', (o) => o.put(v, k)); else memory[s].set(k, v); },
  del: async (s: Store, k: string) => { if (idb) await use(s, 'readwrite', (o) => o.delete(k)); else memory[s].delete(k); },
  clear: async (s: Store) => { if (idb) await use(s, 'readwrite', (o) => o.clear()); else memory[s].clear(); },
};

/** Call before signing in. Turning it off moves everything into memory and clears the disk. */
export async function staySignedIn(on: boolean) {
  await openStore();
  if (on || !idb) return;
  for (const s of STORES) {
    const [keys, values] = [await use(s, 'readonly', (o) => o.getAllKeys()), await use(s, 'readonly', (o) => o.getAll())];
    keys.forEach((k, i) => memory[s].set(String(k), values[i]));
    await kv.clear(s);
  }
  idb.close();
  idb = null;
}

/** False when everything lives in memory and would be lost by leaving the page. */
export const keepsOnDisk = async () => { await openStore(); return !!idb; };

async function master(): Promise<CryptoKey> {
  const saved = await kv.get<CryptoKey>('keys', 'master');
  if (saved) return saved;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await kv.set('keys', 'master', key);
  return key;
}

export const browserKeychain = {
  async get(k: string): Promise<string | null> {
    await openStore();
    const box = await kv.get<{ iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer }>('keys', k);
    if (!box) return null;
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, await master(), box.data));
  },
  async set(k: string, v: string) {
    await openStore();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    await kv.set('keys', k, { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await master(), new TextEncoder().encode(v)) });
  },
  async del(k: string) { await openStore(); await kv.del('keys', k); },
};

/** Keeps two open tabs in step. */
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('wtfeels');
export const announce = (what: 'items' | 'restart') => channel?.postMessage(what);
export const onAnnounce = (hear: (what: 'items' | 'restart') => void) => { if (channel) channel.onmessage = (e) => hear(e.data); };
