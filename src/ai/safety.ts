/**
 * Decides when to put "people you can talk to" in front of someone. It runs on the phone,
 * sends nothing anywhere, and never stops anyone from writing or saving what they want.
 * It will miss things, so help is also always one tap away in the You tab.
 */
const SIGNS = [
  /\bsuicid/, /\bkill(ing)? my ?self\b/, /\bend(ing)? (my life|it all)\b/, /\bwant(ed)? to die\b/, /\bwanna die\b/,
  /\bbetter off (dead|without me)\b/, /\b(don'?t|do not) want to (be here|live|be alive|wake up)( any ?more)?\b/,
  /\bno (reason|point) (to|in) (live|living|going on)\b/, /\b(hurt|harm|cut|cutting|hurting|harming) my ?self\b/, /\bself[- ]?harm/,
  /\b(marna chahta|marna chahti|mar jau|mar jaun|jeena nahi|jeene ka man nahi)\b/, /आत्महत्या|मरना चाहत|जीना नहीं/,
];

export const needsCare = (text: string) => {
  const t = text.toLowerCase().replace(/’/g, "'");
  return SIGNS.some((s) => s.test(t));
};

export type Line = { region: string; name: string; number: string; /** The same number, spaced for reading. */ shown: string; note: string; zones: RegExp };

export const LINES: Line[] = [
  { region: 'India', name: 'Tele MANAS', number: '14416', shown: '14416', note: 'Free, day and night, in many Indian languages', zones: /^Asia\/(Kolkata|Calcutta)$/ },
  { region: 'US and Canada', name: '988 Lifeline', number: '988', shown: '988', note: 'Call or text, day and night', zones: /^(US|Canada)\/|^Pacific\/Honolulu$|^America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Indiana|Kentucky|North_Dakota|Toronto|Montreal|Vancouver|Edmonton|Calgary|Winnipeg|Regina|Halifax|Moncton|St_Johns|Whitehorse|Yellowknife)/ },
  { region: 'UK and Ireland', name: 'Samaritans', number: '116123', shown: '116 123', note: 'Free, day and night', zones: /^Europe\/(London|Dublin|Belfast)$/ },
  { region: 'Australia', name: 'Lifeline', number: '131114', shown: '13 11 14', note: 'Day and night', zones: /^Australia\// },
];
export const FIND_A_LINE = 'https://findahelpline.com';

/** Puts the person's own region first, using only the phone's time zone. */
export function linesNearby(zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''): Line[] {
  const mine = LINES.filter((l) => l.zones.test(zone));
  return [...mine, ...LINES.filter((l) => !mine.includes(l))];
}
