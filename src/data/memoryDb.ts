import type { Db, Row } from './types';

/** A database that lives in memory, for tests. */
export function memoryDb(initial?: { meta: Record<string, string>; items: Record<string, Row> }, save?: (s: string) => void): Db {
  const state = initial ?? { meta: {}, items: {} };
  const keep = () => save?.(JSON.stringify(state));
  return {
    async open() {},
    async getMeta(k) { return state.meta[k] ?? null; },
    async setMeta(k, v) { state.meta[k] = v; keep(); },
    async delMeta(k) { delete state.meta[k]; keep(); },
    async rows() { return Object.values(state.items).map((r) => ({ ...r })); },
    async row(id) { return state.items[id] ? { ...state.items[id] } : null; },
    async put(r) { state.items[r.id] = { ...r }; keep(); },
    async drop(id) { delete state.items[id]; keep(); },
    async wipe() { state.meta = {}; state.items = {}; keep(); },
  };
}
