import { keepsOnDisk, staySignedIn } from './browserStore';

export { announce, onAnnounce, staySignedIn } from './browserStore';
export const restart = () => location.reload();

export type Back = { code?: string; error?: string };
/** Leaving for Google's sign-in page, and coming back from it. */
export const trip = {
  canLeave: keepsOnDisk,
  returnTo: () => `${location.origin}/`,
  go: (url: string) => location.assign(url),
  /** Reads what came back once, then takes it out of the address and the history. */
  back(): Back | null {
    const q = new URLSearchParams(location.search);
    const code = q.get('code') ?? undefined;
    const error = q.get('error_code') ?? q.get('error') ?? undefined;
    if (!code && !error) return null;
    history.replaceState(null, '', location.pathname);
    return { code, error };
  },
  forgetOnClose: () => staySignedIn(false),
};
