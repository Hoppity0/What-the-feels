import { kv, openStore } from '../platform/browserStore';
import type { Db, Row } from './types';

export const database: Db = {
  open: openStore,
  getMeta: (k) => kv.get<string>('meta', k),
  setMeta: (k, v) => kv.set('meta', k, v),
  delMeta: (k) => kv.del('meta', k),
  rows: () => kv.all<Row>('items'),
  row: (id) => kv.get<Row>('items', id),
  put: (r) => kv.set('items', r.id, { ...r }),
  drop: (id) => kv.del('items', id),
  async wipe() { await kv.clear('items'); await kv.clear('meta'); },
};
