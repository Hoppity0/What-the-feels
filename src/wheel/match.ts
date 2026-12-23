import { allFeelings, type Feeling } from './feelings';

const NEGATIONS = new Set(['not', 'no', 'never', 'isnt', 'dont', 'didnt', 'wasnt', 'arent', 'cant', 'without', 'hardly']);

/** Everyday words that only count when someone says they feel them ("I feel used", not "I used to"). */
const NEEDS_FEEL = new Set(['still', 'used', 'clear', 'kind', 'nothing', 'present', 'free', 'fun', 'quiet', 'critical',
  'careful', 'lost', 'seen', 'enough', 'forced', 'down', 'positive', 'busy', 'blocked', 'watched', 'fine', 'good', 'ok', 'okay', 'hope', 'love', 'sorry']);
const FEEL = new Set(['feel', 'feeling', 'feels', 'felt', 'im', 'am', 'was', 'so', 'being']);

const normalise = (s: string) =>
  s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}-]+/gu, ' ').trim();

const index: { phrase: string; words: string[]; feeling: Feeling }[] = allFeelings()
  .flatMap((feeling) =>
    [...new Set([normalise(feeling.name), ...(feeling.words ?? []).map(normalise)])].map((phrase) => ({
      phrase, words: phrase.split(' '), feeling,
    })),
  )
  .sort((a, b) => b.words.length - a.words.length || b.phrase.length - a.phrase.length);

/**
 * Finds feelings named in someone's own words. Runs entirely on the phone,
 * so it works offline and for people who never turn the AI companion on.
 */
export function matchFeelings(text: string, limit = 4): Feeling[] {
  const tokens = normalise(text).split(' ').filter(Boolean);
  const used = new Array(tokens.length).fill(false);
  const found: { at: number; feeling: Feeling }[] = [];

  for (const { words, phrase, feeling } of index) {
    for (let i = 0; i + words.length <= tokens.length; i++) {
      if (used.slice(i, i + words.length).some(Boolean)) continue;
      if (!words.every((w, j) => tokens[i + j] === w)) continue;
      if (NEEDS_FEEL.has(phrase) && tokens.length > 2 && !tokens.slice(Math.max(0, i - 3), i).some((w) => FEEL.has(w))) continue;
      for (let j = 0; j < words.length; j++) used[i + j] = true;
      const before = tokens.slice(Math.max(0, i - 2), i);
      if (before.some((w) => NEGATIONS.has(w))) continue;
      if (!found.some((f) => f.feeling.id === feeling.id)) found.push({ at: i, feeling });
    }
  }
  return found.sort((a, b) => a.at - b.at).slice(0, limit).map((f) => f.feeling);
}

/** As-you-type search over names, for the list view. */
export function searchFeelings(query: string): Feeling[] {
  const q = normalise(query);
  if (!q) return [];
  return allFeelings().filter(
    (f) => normalise(f.name).startsWith(q) || (f.words ?? []).some((w) => normalise(w).startsWith(q)),
  );
}
