// Every write the app makes. The security rules check each one again on the
// server, so these functions only shape data correctly; they grant nothing.
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  runTransaction,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { auth, db } from '../firebase';
import type { ReactionKey } from '../config';
import type { Club, ClubEvent, Membership, Role } from './types';

// ---------------------------------------------------------------- auth

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(auth, provider, browserPopupRedirectResolver);
}

export const signOut = () => fbSignOut(auth);

// ---------------------------------------------------------------- profile

export async function saveProfile(user: User, name: string, regNo: string, isNew: boolean) {
  await setDoc(
    doc(db, 'users', user.uid),
    {
      email: user.email!.toLowerCase(),
      name: name.trim(),
      regNo: regNo.trim().toUpperCase(),
      updatedAt: serverTimestamp(),
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
    },
    { merge: true },
  );
}

/** Attach your name and uid to memberships a lead created for your email. */
export async function claimMemberships(memberships: Membership[], uid: string, name: string) {
  const stale = memberships.filter((m) => m.uid !== uid || m.name !== name);
  if (!stale.length) return;
  const b = writeBatch(db);
  for (const m of stale) b.update(doc(db, 'memberships', m.id), { uid, name });
  await b.commit();
}

// ---------------------------------------------------------------- announcements

export async function toggleReaction(clubId: string, aid: string, uid: string, key: ReactionKey, on: boolean) {
  const b = writeBatch(db);
  b.set(doc(db, 'reactions', `${aid}_${uid}`), { clubId, aid, uid, e: { [key]: on } }, { merge: true });
  b.update(doc(db, 'clubs', clubId, 'announcements', aid), { [`reactions.${key}`]: increment(on ? 1 : -1) });
  await b.commit();
}

export async function castVote(
  clubId: string,
  aid: string,
  uid: string,
  name: string,
  options: string[],
  anonymous: boolean,
) {
  const b = writeBatch(db);
  b.set(doc(db, 'votes', `${aid}_${uid}`), {
    clubId,
    aid,
    uid,
    options,
    name: anonymous ? '' : name,
    at: serverTimestamp(),
  });
  const upd: Record<string, unknown> = { 'poll.voters': increment(1) };
  for (const o of options) upd[`poll.counts.${o}`] = increment(1);
  b.update(doc(db, 'clubs', clubId, 'announcements', aid), upd);
  await b.commit();
}

export interface NewPoll {
  question: string;
  options: string[];
  multi: boolean;
  anonymous: boolean;
  closesInDays: number | null;
}

export async function postAnnouncement(
  clubId: string,
  user: User,
  authorName: string,
  body: string,
  pinned: boolean,
  poll: NewPoll | null,
) {
  const data: Record<string, unknown> = {
    body: body.trim(),
    pinned,
    authorUid: user.uid,
    authorName,
    createdAt: serverTimestamp(),
    reactions: { fire: 0, clap: 0, heart: 0, laugh: 0, party: 0, eyes: 0 },
  };
  if (poll) {
    const options = poll.options.map((o) => o.trim()).filter(Boolean);
    data.poll = {
      question: poll.question.trim(),
      options,
      multi: poll.multi,
      anonymous: poll.anonymous,
      closesAt: poll.closesInDays ? Timestamp.fromMillis(Date.now() + poll.closesInDays * 86400_000) : null,
      counts: Object.fromEntries(options.map((_, i) => [String(i), 0])),
      voters: 0,
    };
  }
  await addDoc(collection(db, 'clubs', clubId, 'announcements'), data);
}

export const setPinned = (clubId: string, aid: string, body: string, pinned: boolean) =>
  updateDoc(doc(db, 'clubs', clubId, 'announcements', aid), { body, pinned });

export const deleteAnnouncement = (clubId: string, aid: string) =>
  deleteDoc(doc(db, 'clubs', clubId, 'announcements', aid));

// ---------------------------------------------------------------- notices

export const postNotice = (
  clubId: string,
  authorName: string,
  n: { title: string; body: string; membersOnly: boolean; important: boolean },
) =>
  addDoc(collection(db, 'clubs', clubId, 'notices'), {
    title: n.title.trim(),
    body: n.body.trim(),
    membersOnly: n.membersOnly,
    important: n.important,
    authorName,
    createdAt: serverTimestamp(),
  });

export const deleteNotice = (clubId: string, nid: string) => deleteDoc(doc(db, 'clubs', clubId, 'notices', nid));

// ---------------------------------------------------------------- events

export const createEvent = (
  clubId: string,
  authorName: string,
  e: { title: string; about: string; venue: string; startsAt: Date; endsAt: Date; capacity: number | null },
) =>
  addDoc(collection(db, 'clubs', clubId, 'events'), {
    title: e.title.trim(),
    about: e.about.trim(),
    venue: e.venue.trim(),
    startsAt: Timestamp.fromDate(e.startsAt),
    endsAt: Timestamp.fromDate(e.endsAt),
    capacity: e.capacity,
    registered: 0,
    authorName,
    createdAt: serverTimestamp(),
  });

export const deleteEvent = (clubId: string, eid: string) => deleteDoc(doc(db, 'clubs', clubId, 'events', eid));

export async function register(clubId: string, ev: ClubEvent, user: User, name: string) {
  const email = user.email!.toLowerCase();
  const b = writeBatch(db);
  b.set(doc(db, 'registrations', `${ev.id}__${email}`), {
    clubId,
    eventId: ev.id,
    email,
    uid: user.uid,
    name,
    at: serverTimestamp(),
  });
  b.update(doc(db, 'clubs', clubId, 'events', ev.id), { registered: increment(1) });
  await b.commit();
}

export async function cancelRegistration(clubId: string, eventId: string, user: User) {
  const email = user.email!.toLowerCase();
  const b = writeBatch(db);
  b.delete(doc(db, 'registrations', `${eventId}__${email}`));
  b.update(doc(db, 'clubs', clubId, 'events', eventId), { registered: increment(-1) });
  await b.commit();
}

// ---------------------------------------------------------------- attendance

function randomToken(len = 24) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

/** Called by the lead's screen every few seconds while check-in is open. */
export async function rotateCheckin(clubId: string, eventId: string, prevToken: string) {
  const token = randomToken();
  await setDoc(doc(db, 'clubs', clubId, 'events', eventId, 'private', 'checkin'), {
    token,
    prevToken,
    rotatedAt: serverTimestamp(),
    open: true,
  });
  return token;
}

export const closeCheckin = (clubId: string, eventId: string) =>
  setDoc(doc(db, 'clubs', clubId, 'events', eventId, 'private', 'checkin'), {
    token: randomToken(),
    prevToken: '',
    rotatedAt: serverTimestamp(),
    open: false,
  });

export async function checkIn(clubId: string, eventId: string, token: string, user: User, name: string) {
  const email = user.email!.toLowerCase();
  const ref = doc(db, 'attendance', `${eventId}__${email}`);
  if ((await getDoc(ref).catch(() => null))?.exists()) return 'already' as const;
  await setDoc(ref, {
    clubId,
    eventId,
    email,
    uid: user.uid,
    name,
    method: 'qr',
    at: serverTimestamp(),
    token,
  });
  return 'ok' as const;
}

export const markPresent = (clubId: string, eventId: string, email: string, name: string, by: string) =>
  setDoc(doc(db, 'attendance', `${eventId}__${email.toLowerCase()}`), {
    clubId,
    eventId,
    email: email.toLowerCase(),
    uid: '',
    name,
    method: 'manual',
    at: serverTimestamp(),
    markedBy: by,
  });

export const unmarkPresent = (eventId: string, email: string) =>
  deleteDoc(doc(db, 'attendance', `${eventId}__${email}`));

// ---------------------------------------------------------------- members

export async function addMembers(clubId: string, emails: string[], role: Role, by: string) {
  const b = writeBatch(db);
  for (const email of emails) {
    b.set(doc(db, 'memberships', `${clubId}__${email}`), {
      clubId,
      email,
      role,
      addedBy: by,
      joinedAt: serverTimestamp(),
      name: '',
      uid: '',
      via: 'invite',
    });
  }
  await b.commit();
}

export const setRole = (mid: string, role: Role) => updateDoc(doc(db, 'memberships', mid), { role });
export const removeMember = (mid: string) => deleteDoc(doc(db, 'memberships', mid));

export async function joinWithCode(code: string, user: User, name: string) {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const snap = await getDoc(doc(db, 'joinCodes', clean)).catch(() => null);
  if (!snap?.exists()) throw new Error('That code doesn’t match any club. Check it with your club lead.');
  const clubId = snap.data().clubId as string;
  const email = user.email!.toLowerCase();
  await setDoc(doc(db, 'memberships', `${clubId}__${email}`), {
    clubId,
    email,
    role: 'member',
    addedBy: email,
    joinedAt: serverTimestamp(),
    name,
    uid: user.uid,
    via: clean,
  });
  return clubId;
}

export async function createJoinCode(clubId: string, by: string) {
  const code = randomToken(8);
  await setDoc(doc(db, 'joinCodes', code), { clubId, createdAt: serverTimestamp(), createdBy: by });
  return code;
}

export const deleteJoinCode = (code: string) => deleteDoc(doc(db, 'joinCodes', code));

export const giveAward = (
  clubId: string,
  a: { email: string; name: string; title: string; icon: string; reason: string },
  by: string,
) => addDoc(collection(db, 'awards'), { clubId, ...a, awardedBy: by, at: serverTimestamp() });

// ---------------------------------------------------------------- admin

export const createClub = (
  id: string,
  club: Omit<Club, 'id' | 'createdAt'>,
  firstLead?: { email: string; by: string },
) => runTransaction(db, async (tx) => {
  const ref = doc(db, 'clubs', id);
  if ((await tx.get(ref)).exists()) throw new Error('A club with that short name already exists.');
  tx.set(ref, { ...club, createdAt: serverTimestamp() });
  if (firstLead) {
    const { email, by } = firstLead;
    tx.set(doc(db, 'memberships', id + '__' + email), leadInvite(id, email, by));
  }
});

function leadInvite(clubId: string, email: string, by: string) {
  return { clubId, email, role: 'lead', addedBy: by, joinedAt: serverTimestamp(), name: '', uid: '', via: 'invite' };
}

export const appointClubLead = (clubId: string, email: string, by: string) =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, 'memberships', clubId + '__' + email);
    if ((await tx.get(ref)).exists()) tx.update(ref, { role: 'lead' });
    else tx.set(ref, leadInvite(clubId, email, by));
  });

/** Firestore errors are terse; turn the common ones into something a person can act on. */
export function explain(err: unknown) {
  const code = (err as { code?: string })?.code ?? '';
  if (code.includes('permission-denied')) return 'You don’t have permission to do that, or it has already been done.';
  if (code.includes('unavailable')) return 'You’re offline. Try again when you’re connected.';
  if (code.includes('auth/invalid-action-code') || code.includes('auth/expired-action-code'))
    return 'This sign-in link has expired or was already used. Request a new one.';
  if (code.includes('auth/invalid-email')) return 'That doesn’t look like an email address.';
  if (code.includes('auth/too-many-requests') || code.includes('quota'))
    return 'Too many attempts. Wait a few minutes and try again.';
  return (err as Error)?.message || 'Something went wrong. Try again.';
}
