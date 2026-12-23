import { AppState } from 'react-native';

/** Runs when the app goes to the background, so the last words typed aren't lost. */
export function onLeaving(save: () => void) {
  const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') save(); });
  return () => sub.remove();
}
