import { useMemo, useSyncExternalStore } from 'react';
import { keychain } from '../platform/keychain';
import { random, uuid } from '../platform/random';
import { announce, onAnnounce, restart, trip } from '../platform/web';
import * as reminders from '../platform/reminders';
import { onWeb } from '../config';
import { createCore, type State } from './core';
import { database } from './db';
import { googleAddress, googleIsOn, googleTokens, makeClient, remoteFor } from './supabase';
import type { Entry, Note } from './types';

export const core = createCore({
  db: database, keychain, random, uuid, reminders, makeClient, remoteFor, announce, clearWhenSignedOut: onWeb,
  google: trip && { ...trip, isOn: googleIsOn, address: googleAddress, tokens: googleTokens },
});
onAnnounce((what) => (what === 'restart' ? restart() : void core.reload()));

export function useApp<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(core.subscribe, () => pick(core.get()), () => pick(core.get()));
}

export function useEntries(): Entry[] {
  const items = useApp((s) => s.items);
  return useMemo(
    () => ([...items.values()].filter((i) => i.kind === 'entry') as Entry[]).sort((a, b) => b.at.localeCompare(a.at)),
    [items],
  );
}

export function useNotes(): Note[] {
  const items = useApp((s) => s.items);
  return useMemo(
    () => ([...items.values()].filter((i) => i.kind === 'note') as Note[]).sort((a, b) =>
      (a.remindAt ?? '9').localeCompare(b.remindAt ?? '9') || b.createdAt.localeCompare(a.createdAt)),
    [items],
  );
}
