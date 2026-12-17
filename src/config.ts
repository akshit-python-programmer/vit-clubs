// App-wide settings. Change the name or allowed domains here; the allowed
// domains must also be updated in firestore.rules (vitEmail function).
export const APP_NAME = 'CLIIC';

export const STUDENT_DOMAIN = 'vitstudent.ac.in';
export const SUPER_ADMIN_EMAIL = 'akshit.kumarlall2026@gmail.com';

export function isVitEmail(email: string) {
  const e = email.trim().toLowerCase();
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(e) && e.endsWith('@' + STUDENT_DOMAIN);
}

export const REACTIONS = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'clap', emoji: '👏', label: 'Clap' },
  { key: 'heart', emoji: '❤️', label: 'Love' },
  { key: 'laugh', emoji: '😂', label: 'Haha' },
  { key: 'party', emoji: '🎉', label: 'Celebrate' },
  { key: 'eyes', emoji: '👀', label: 'Watching' },
] as const;

export type ReactionKey = (typeof REACTIONS)[number]['key'];

export const ROLE_LABEL = { member: 'Member', core: 'Core team', lead: 'Lead', faculty: 'Faculty coordinator' } as const;

export const AWARD_ICONS = ['trophy', 'star', 'rocket', 'heart', 'zap', 'crown', 'medal', 'sparkles'] as const;

/** Hue used outside any club (home, profile, explore). */
export const HOME_HUE = 292;

/** The app's base path ('/' on Firebase Hosting, '/<repo>/' on GitHub Pages), without the trailing slash. */
export const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Absolute URL to a route in this app, for emails and QR codes. */
export const appUrl = (route: string) => `${location.origin}${BASE_PATH}${route}`;
