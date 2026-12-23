import { open, recordContext } from '../crypto/vault';
import type { Db, Item } from './types';

export type RemoteRow = { id: string; blob: string | null; deleted: boolean; rev: number };

export interface Remote {
  /** The key fingerprint of this account's backup, or null if there isn't one. */
  keyId(): Promise<string | null>;
  pull(afterRev: number, limit: number): Promise<RemoteRow[]>;
  push(rows: { id: string; blob: string | null; deleted: boolean }[]): Promise<void>;
}

export class WrongKeyError extends Error {
  constructor() { super('This backup is locked with a different recovery phrase.'); }
}

const PAGE = 200;

/**
 * Pull, then push. Only sealed text moves in either direction.
 * Newest edit wins, and a deletion always wins, so deleted entries never come back.
 */
export async function syncOnce(db: Db, remote: Remote, dataKey: Uint8Array, myKeyId: string): Promise<{ changed: boolean; unreadable: number }> {
  if ((await remote.keyId()) !== myKeyId) throw new WrongKeyError();

  let cursor = Number((await db.getMeta('cursor')) ?? 0);
  let changed = false;
  let unreadable = 0;

  for (;;) {
    const page = await remote.pull(cursor, PAGE);
    for (const theirs of page) {
      const mine = await db.row(theirs.id);
      if (theirs.deleted) {
        if (mine) { await db.drop(theirs.id); changed = true; }
      } else if (theirs.blob && !mine?.deleted && theirs.blob !== mine?.blob) {
        let theirItem: Item;
        try {
          theirItem = JSON.parse(open(dataKey, theirs.blob, recordContext(theirs.id)));
        } catch {
          unreadable++;
          continue;
        }
        const mineIsNewer = mine?.dirty && mine.blob
          && (JSON.parse(open(dataKey, mine.blob, recordContext(mine.id))) as Item).updatedAt >= theirItem.updatedAt;
        if (!mineIsNewer) {
          await db.put({ id: theirs.id, blob: theirs.blob, dirty: false, deleted: false });
          changed = true;
        }
      }
    }
    if (page.length) {
      cursor = page[page.length - 1].rev;
      await db.setMeta('cursor', String(cursor));
    }
    if (page.length < PAGE) break;
  }

  const dirty = (await db.rows()).filter((r) => r.dirty);
  for (let i = 0; i < dirty.length; i += PAGE) {
    const batch = dirty.slice(i, i + PAGE);
    await remote.push(batch.map(({ id, blob, deleted }) => ({ id, blob, deleted })));
    for (const sent of batch) {
      const now = await db.row(sent.id);
      // Leave it marked if the user edited it while we were sending.
      if (!now || now.blob !== sent.blob || now.deleted !== sent.deleted) continue;
      if (sent.deleted) await db.drop(sent.id);
      else await db.put({ ...now, dirty: false });
    }
  }
  return { changed, unreadable };
}
