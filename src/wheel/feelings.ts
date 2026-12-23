import tree from './feelings.json';

/**
 * The wheel: 7 core feelings, 35 in the middle ring, 105 on the outside.
 * The words and definitions are our own arrangement, not a copy of a published chart.
 * To change a feeling, edit feelings.json, then run `npm run sync-feelings`.
 * Never change an `id` after launch: past entries point to it.
 */
export type Feeling = {
  id: string;
  name: string;
  means: string;
  /** The first, simple question. Outer words borrow it from their parent unless they have their own. */
  ask?: string;
  /** Tappable answers for when typing feels like too much. */
  starters?: string[];
  /** The gentle follow-ups for anyone who wants to keep talking to themselves. */
  more?: string[];
  words?: string[];
  color: string;
  depth: 0 | 1 | 2;
  parentId?: string;
  children: Feeling[];
};

type Raw = { id: string; name: string; means: string; ask?: string; starters?: string[]; more?: string[]; words?: string[]; color?: string; children?: Raw[] };

const byId = new Map<string, Feeling>();

function build(raw: Raw, color: string, depth: 0 | 1 | 2, parentId?: string): Feeling {
  const feeling: Feeling = {
    id: raw.id, name: raw.name, means: raw.means, ask: raw.ask, starters: raw.starters, more: raw.more, words: raw.words, color, depth, parentId, children: [],
  };
  byId.set(feeling.id, feeling);
  feeling.children = (raw.children ?? []).map((c) => build(c, color, (depth + 1) as 0 | 1 | 2, raw.id));
  return feeling;
}

export const CORES: Feeling[] = (tree as Raw[]).map((c) => build(c, c.color!, 0));

export const getFeeling = (id: string): Feeling | undefined => byId.get(id);
export const allFeelings = (): Feeling[] => [...byId.values()];

/** Core first: "sadness.hurt.let-down" gives Sadness, Hurt, Let down. */
export function pathOf(id: string): Feeling[] {
  const path: Feeling[] = [];
  let f = byId.get(id);
  while (f) {
    path.unshift(f);
    f = f.parentId ? byId.get(f.parentId) : undefined;
  }
  return path;
}

export const coreOf = (id: string): Feeling | undefined => pathOf(id)[0];

const nearest = <K extends 'ask' | 'starters' | 'more'>(id: string, key: K): Feeling[K] =>
  pathOf(id).reverse().find((f) => f[key])?.[key];

export const questionFor = (id: string): string => nearest(id, 'ask') ?? "What's going on?";
export const startersFor = (id: string): string[] =>
  nearest(id, 'starters') ?? ['Something that happened', 'A person', 'Work or study', "I'm not sure yet"];
export const moreFor = (id: string): string[] => nearest(id, 'more') ?? [];

export function namesOf(ids: string[]): string {
  const names = ids.map((id) => byId.get(id)?.name).filter(Boolean) as string[];
  if (names.length < 2) return names[0] ?? '';
  const rest = names.slice(1).map((n) => n.toLowerCase());
  return `${[names[0], ...rest.slice(0, -1)].join(', ')} and ${rest[rest.length - 1]}`;
}
