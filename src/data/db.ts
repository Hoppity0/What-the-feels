import * as SQLite from 'expo-sqlite';
import type { Db, Row } from './types';

let db: SQLite.SQLiteDatabase;
type Raw = { id: string; blob: string | null; dirty: number; deleted: number };
const toRow = (r: Raw): Row => ({ id: r.id, blob: r.blob, dirty: !!r.dirty, deleted: !!r.deleted });

/** On-device storage. Everything in `items` is already sealed before it arrives here. */
export const nativeDb: Db = {
  async open() {
    db = await SQLite.openDatabaseAsync('wtfeels.db');
    // secure_delete overwrites deleted entries on disk instead of only unlinking them.
    await db.execAsync(`
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, blob TEXT, dirty INTEGER NOT NULL, deleted INTEGER NOT NULL);
    `);
  },
  async getMeta(key) {
    return (await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key))?.value ?? null;
  },
  async setMeta(key, value) {
    await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
  },
  async delMeta(key) {
    await db.runAsync('DELETE FROM meta WHERE key = ?', key);
  },
  async rows() {
    return (await db.getAllAsync<Raw>('SELECT * FROM items')).map(toRow);
  },
  async row(id) {
    const r = await db.getFirstAsync<Raw>('SELECT * FROM items WHERE id = ?', id);
    return r ? toRow(r) : null;
  },
  async put(r) {
    await db.runAsync('INSERT OR REPLACE INTO items (id, blob, dirty, deleted) VALUES (?, ?, ?, ?)',
      r.id, r.blob, r.dirty ? 1 : 0, r.deleted ? 1 : 0);
  },
  async drop(id) {
    await db.runAsync('DELETE FROM items WHERE id = ?', id);
  },
  async wipe() {
    await db.execAsync('DELETE FROM items; DELETE FROM meta;');
  },
};

export const database = nativeDb;
