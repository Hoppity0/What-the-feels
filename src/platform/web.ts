/** Phones have one window and always stay signed in, so these do nothing here. */
export const staySignedIn = async (_: boolean) => {};
export const announce = (_: 'items' | 'restart') => {};
export const onAnnounce = (_: (what: 'items' | 'restart') => void) => {};
export const restart = () => {};
export type Back = { code?: string; error?: string };
/** Google sign-in is only on the web for now. */
export const trip: undefined | {
  canLeave(): Promise<boolean>; returnTo(): string; go(url: string): void; back(): Back | null; forgetOnClose(): Promise<void>;
} = undefined;
