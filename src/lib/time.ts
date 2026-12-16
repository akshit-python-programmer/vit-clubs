import type { Timestamp } from 'firebase/firestore';

const ms = (t: Timestamp | Date | number) =>
  typeof t === 'number' ? t : t instanceof Date ? t.getTime() : t.toMillis();

export function ago(t: Timestamp | null | undefined, now = Date.now()) {
  if (!t) return 'now';
  const s = Math.max(0, Math.round((now - ms(t)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 2 * 86400) return 'yesterday';
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ms(t)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function until(t: Timestamp, now = Date.now()) {
  const s = Math.round((ms(t) - now) / 1000);
  if (s <= 0) return null;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return `${d} day${d === 1 ? '' : 's'}`;
}

export const day = (t: Timestamp) => new Date(ms(t)).toLocaleDateString('en-IN', { day: 'numeric' });
export const month = (t: Timestamp) => new Date(ms(t)).toLocaleDateString('en-IN', { month: 'short' });
export const weekday = (t: Timestamp) => new Date(ms(t)).toLocaleDateString('en-IN', { weekday: 'short' });
export const fullDate = (t: Timestamp) =>
  new Date(ms(t)).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

const clock = (t: Timestamp) =>
  new Date(ms(t)).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();

export function timeRange(a: Timestamp, b: Timestamp) {
  return `${clock(a)} – ${clock(b)}`;
}

export function isToday(t: Timestamp) {
  const d = new Date(ms(t));
  const n = new Date();
  return d.toDateString() === n.toDateString();
}
