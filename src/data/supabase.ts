import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { hasBackend, SUPABASE_KEY, SUPABASE_URL } from '../config';
import type { Remote } from './sync';

export type SessionStore = {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
  removeItem(k: string): Promise<void>;
};

/** The session is kept sealed on the phone and renews itself, so people stay signed in. */
export const makeClient = (storage: SessionStore): SupabaseClient | null =>
  hasBackend
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      })
    : null;

const GOOGLE = 'wtf-google';
let forGoogle: SupabaseClient | undefined;
/**
 * Only for the trip to Google and back. It keeps its own storage names and uses PKCE, so the web
 * address only ever carries a one-time code that is useless without the secret kept in this browser.
 */
const googleClient = (storage: SessionStore) => (forGoogle ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage, storageKey: GOOGLE, flowType: 'pkce', persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
}));

export type Tokens = { access_token: string; refresh_token: string };

/** Supabase answers with a page of raw JSON if Google is off, so ask before leaving. */
export async function googleIsOn(): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
  if (!res.ok) throw new Error('unavailable');
  return (await res.json()).external?.google === true;
}

export async function googleAddress(storage: SessionStore, returnTo: string): Promise<{ url: string; flowId?: string }> {
  const { data, error } = await googleClient(storage).auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: returnTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data.url) throw error ?? new Error('unavailable');
  return { url: data.url, flowId: data.flowId ?? undefined };
}

export async function googleTokens(storage: SessionStore, code: string, flowId?: string): Promise<Tokens> {
  const { data, error } = await googleClient(storage).auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
  await storage.removeItem(GOOGLE); // the main client keeps the session from here
  if (error) throw error;
  const { access_token, refresh_token } = data.session;
  return { access_token, refresh_token };
}

const must = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

export const remoteFor = (client: SupabaseClient, userId: string): Remote => ({
  async keyId() {
    return must(await client.from('vaults').select('key_id').eq('user_id', userId).maybeSingle())?.key_id ?? null;
  },
  async pull(after, limit) {
    return must(await client.from('records').select('id, blob, deleted, rev').gt('rev', after).order('rev').limit(limit)) ?? [];
  },
  async push(rows) {
    must(await client.from('records').upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,id' }));
  },
});
