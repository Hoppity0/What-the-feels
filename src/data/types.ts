export type Entry = {
  kind: 'entry';
  id: string;
  /** Feeling ids from the wheel, in the order they were picked. */
  feelings: string[];
  /** When it was felt, ISO. */
  at: string;
  strength?: 1 | 2 | 3 | 4 | 5;
  /** Quick answers tapped for the first question. */
  about?: string[];
  /** The first question, in their own words. */
  why?: string;
  /** What they told themselves when they kept going. */
  talk?: { ask: string; answer: string }[];
  journal?: string;
  updatedAt: number;
};

export type Note = {
  kind: 'note';
  id: string;
  text: string;
  about?: string;
  createdAt: string;
  remindAt?: string;
  doneAt?: string;
  entryId?: string;
  updatedAt: number;
};

export type Item = Entry | Note;

/** What sits on disk: sealed text plus the little that sync needs. */
export type Row = { id: string; blob: string | null; dirty: boolean; deleted: boolean };

export type Settings = {
  welcomed: boolean;
  /** On the web, chose to look around without an account. */
  guest: boolean;
  lock: boolean;
  hideInSwitcher: boolean;
  showNoteInReminder: boolean;
  companion: boolean;
  companionAgreedAt?: string;
};

export const DEFAULT_SETTINGS: Settings = {
  welcomed: false, guest: false, lock: false, hideInSwitcher: true, showNoteInReminder: false, companion: false,
};

export interface Db {
  open(): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
  delMeta(key: string): Promise<void>;
  rows(): Promise<Row[]>;
  row(id: string): Promise<Row | null>;
  put(row: Row): Promise<void>;
  drop(id: string): Promise<void>;
  wipe(): Promise<void>;
}
