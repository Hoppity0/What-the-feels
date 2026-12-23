import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createNavigationContainerRef, useNavigation as useNav, type NavigationProp } from '@react-navigation/native';

/** On the web these become part of the address, so never add a route that carries someone's words. Use `handoff`. */
export type Routes = {
  Tabs: undefined;
  Talk: { id: string; /** Opens one question to edit, instead of the whole conversation. */ only?: number };
  Entry: { id: string };
  Note: { id?: string; entryId?: string };
  Companion: { entryId?: string } | undefined;
  Account: undefined;
  Phrase: undefined;
  Help: undefined;
  Privacy: undefined;
};
export type Props<K extends keyof Routes> = NativeStackScreenProps<Routes, K>;
export const navRef = createNavigationContainerRef<Routes>();
export const useNavigation = () => useNav<NavigationProp<Routes> & { replace: NativeStackScreenProps<Routes>['navigation']['replace'] }>();

/** Passes private text between screens in memory only. Reading it clears it. */
let held = '';
export const handoff = {
  put: (text: string) => { held = text; },
  take: () => { const text = held; held = ''; return text; },
};
