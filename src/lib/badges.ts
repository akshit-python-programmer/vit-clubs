// Automatic badges are worked out from records the rules already protect
// (attendance, votes, reactions), so they can't be faked and need no server.
import type { Attendance, ClubEvent } from './types';

export type Metric = 'attended' | 'early' | 'streak' | 'votes' | 'reactions';

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  metric: Metric;
  target: number;
  shape: 'round' | 'hex' | 'shield' | 'star';
}

export const BADGES: BadgeDef[] = [
  { id: 'first', name: 'First steps', description: 'Check in to your first event', icon: 'footprints', metric: 'attended', target: 1, shape: 'round' },
  { id: 'regular', name: 'Regular', description: 'Attend 5 events', icon: 'calendar-check', metric: 'attended', target: 5, shape: 'hex' },
  { id: 'veteran', name: 'Veteran', description: 'Attend 10 events', icon: 'medal', metric: 'attended', target: 10, shape: 'shield' },
  { id: 'legend', name: 'Legend', description: 'Attend 25 events', icon: 'crown', metric: 'attended', target: 25, shape: 'star' },
  { id: 'streak', name: 'On a roll', description: 'Attend 3 events in a row', icon: 'flame', metric: 'streak', target: 3, shape: 'hex' },
  { id: 'early', name: 'Early bird', description: 'Check in before the start, 3 times', icon: 'sunrise', metric: 'early', target: 3, shape: 'round' },
  { id: 'voice', name: 'Voice', description: 'Vote in 5 polls', icon: 'vote', metric: 'votes', target: 5, shape: 'shield' },
  { id: 'cheer', name: 'Cheerleader', description: 'React to 10 announcements', icon: 'party-popper', metric: 'reactions', target: 10, shape: 'round' },
];

export interface ClubProgress {
  attended: number;
  early: number;
  streak: number;
  votes: number;
  reactions: number;
}

export function progressFor(
  pastEvents: ClubEvent[],
  attendance: Attendance[],
  votes: number,
  reactions: number,
): ClubProgress {
  const byEvent = new Map(attendance.map((a) => [a.eventId, a]));
  const evById = new Map(pastEvents.map((e) => [e.id, e]));
  let early = 0;
  for (const a of attendance) {
    const ev = evById.get(a.eventId);
    if (ev && a.at && a.at.toMillis() < ev.startsAt.toMillis()) early++;
  }
  let streak = 0;
  let run = 0;
  for (const e of [...pastEvents].sort((a, b) => a.startsAt.toMillis() - b.startsAt.toMillis())) {
    run = byEvent.has(e.id) ? run + 1 : 0;
    streak = Math.max(streak, run);
  }
  return { attended: attendance.length, early, streak, votes, reactions };
}

export function evaluate(p: ClubProgress) {
  return BADGES.map((b) => {
    const value = Math.min(p[b.metric], b.target);
    return { badge: b, value, earned: value >= b.target };
  });
}
