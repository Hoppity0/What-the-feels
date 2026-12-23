import { Appearance, useColorScheme, useWindowDimensions } from 'react-native';

/** The app speaks in Figtree. The person's own words are always set in Newsreader, so they look like theirs. */
export const fonts = {
  text: 'Figtree_500Medium',
  strong: 'Figtree_700Bold',
  loud: 'Figtree_800ExtraBold',
  own: 'Newsreader_400Regular',
};

/** Ink that stays readable on every wheel colour, in light and dark. */
export const WHEEL_INK = '#17171C';

const light = { dark: false, bg: '#FFFFFF', raised: '#F4F4F6', card: '#FFFFFF', ink: '#17171C', soft: '#63636E', line: '#E1E1E6', button: '#17171C', onButton: '#FFFFFF', danger: '#C2352B' };
const dark: typeof light = { dark: true, bg: '#121216', raised: '#1F1F26', card: '#1F1F26', ink: '#F6F6F8', soft: '#A6A6B3', line: '#34343E', button: '#F6F6F8', onButton: '#17171C', danger: '#FF8A80' };

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);

/** For the few places outside React. */
export const currentTheme = (): Theme => (Appearance.getColorScheme() === 'dark' ? dark : light);

/** Wide enough for a side menu and two columns: laptops, and tablets on their side. */
export const useWide = () => useWindowDimensions().width >= 900;

const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Mixes two hex colours. 0 gives the first, 1 gives the second. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [parse(a), parse(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** A light wash of a feeling's colour, for screens with other things on them. */
export const tinted = (t: Theme, color?: string) => (color ? mix(t.bg, color, t.dark ? 0.2 : 0.24) : t.bg);
/** The colour at full strength, for screens that are only about the feeling. */
export const flooded = (t: Theme, color: string) => (t.dark ? mix(t.bg, color, 0.34) : mix(color, '#FFFFFF', 0.12));
