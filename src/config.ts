import { Platform } from 'react-native';

/** Set these in .env (see .env.example). Without them the app still works, on one device only. */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';
/** A look-around build with no server, no sign-in and no web addresses. Never deploy it. */
export const PREVIEW = process.env.EXPO_PUBLIC_PREVIEW === '1';

export const hasBackend = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const onWeb = Platform.OS === 'web';
/** On the web people sign in or choose to continue as a guest first. Phones open straight away. */
export const mustSignIn = onWeb && hasBackend;
/** Shown wherever we explain who receives companion messages. Keep in step with the relay. */
export const AI_PROVIDER = 'Anthropic';
/** What to call the thing they're holding or sitting at. */
export const HERE = onWeb ? 'browser' : 'phone';
