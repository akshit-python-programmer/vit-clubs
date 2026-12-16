import { collection, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useMe } from './auth';
import { useLiveQuery, useNow } from './hooks';
import { evaluate, progressFor } from './badges';
import type { Attendance, Award, Club, ClubEvent, ReactionDoc, Registration, Vote } from './types';

/** Events plus the signed-in user's registrations and attendance for this club. */
export function useClubActivity(clubId: string) {
  const { email } = useMe();
  const events = useLiveQuery<ClubEvent>(
    query(collection(db, 'clubs', clubId, 'events'), orderBy('startsAt', 'desc'), limit(100)),
    `events:${clubId}`,
  );
  const regs = useLiveQuery<Registration>(
    query(collection(db, 'registrations'), where('clubId', '==', clubId), where('email', '==', email)),
    `regs:${clubId}:${email}`,
  );
  const att = useLiveQuery<Attendance>(
    query(collection(db, 'attendance'), where('clubId', '==', clubId), where('email', '==', email)),
    `att:${clubId}:${email}`,
  );
  return { events, regs, att };
}

export function useClubBadges(club: Club) {
  const { user, email } = useMe();
  const now = useNow(60_000);
  const { events, att } = useClubActivity(club.id);
  const votes = useLiveQuery<Vote>(
    query(collection(db, 'votes'), where('clubId', '==', club.id), where('uid', '==', user.uid)),
    `bv:${club.id}`,
  );
  const reactions = useLiveQuery<ReactionDoc>(
    query(collection(db, 'reactions'), where('clubId', '==', club.id), where('uid', '==', user.uid)),
    `br:${club.id}`,
  );
  const awards = useLiveQuery<Award>(
    query(collection(db, 'awards'), where('clubId', '==', club.id), where('email', '==', email)),
    `aw:${club.id}:${email}`,
  );
  const attendedIds = new Set(att.data.map((a) => a.eventId));
  const past = events.data.filter((e) => e.endsAt.toMillis() < now || attendedIds.has(e.id));
  const reacted = reactions.data.filter((r) => Object.values(r.e ?? {}).some(Boolean)).length;
  const results = evaluate(progressFor(past, att.data, votes.data.length, reacted));
  const loading = events.loading || att.loading || votes.loading || reactions.loading || awards.loading;
  return { results, awards: awards.data, loading };
}

