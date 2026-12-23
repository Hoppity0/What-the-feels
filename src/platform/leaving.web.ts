/** Runs when the tab is hidden, refreshed or closed, so the last words typed aren't lost. */
export function onLeaving(save: () => void) {
  const hidden = () => { if (document.visibilityState === 'hidden') save(); };
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', save);
  return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', save); };
}
