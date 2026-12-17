// Security rules tests. Run with: npm run test:rules
// (starts the Firestore emulator, runs these, shuts it down)
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const CLUB = 'coding';
const LEAD = { uid: 'u-lead', email: 'lead.one2023@vitstudent.ac.in' };
const MEMBER = { uid: 'u-mem', email: 'member.one2024@vitstudent.ac.in' };
const OUTSIDER = { uid: 'u-out', email: 'other.one2024@vitstudent.ac.in' };
const GMAIL = { uid: 'u-gmail', email: 'someone@gmail.com' };

const ADMIN = { uid: 'u-admin', email: 'akshit.kumarlall2026@gmail.com' };

const ctx = (u: { uid: string; email: string }, verified = true, provider = 'google.com') =>
  env.authenticatedContext(u.uid, {
    email: u.email, email_verified: verified, firebase: { sign_in_provider: provider, identities: {} },
  }).firestore();

const zeroReactions = { fire: 0, clap: 0, heart: 0, laugh: 0, party: 0, eyes: 0 };
const hour = 3600_000;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-quad-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});

afterAll(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const now = Timestamp.now();
    await setDoc(doc(db, 'clubs', CLUB), {
      name: 'Coding Collective', short: 'Coding', tagline: '', about: '', category: 'Tech',
      hue: 260, emoji: '⌘', createdAt: now,
    });
    const m = (u: typeof LEAD, role: string) =>
      setDoc(doc(db, 'memberships', `${CLUB}__${u.email}`), {
        clubId: CLUB, email: u.email, role, addedBy: 'seed', joinedAt: now, name: 'X', uid: u.uid, via: 'invite',
      });
    await m(LEAD, 'lead');
    await m(MEMBER, 'member');
    await setDoc(doc(db, 'clubs', CLUB, 'announcements', 'a1'), {
      body: 'Hello', pinned: false, authorUid: LEAD.uid, authorName: 'Lead', createdAt: now,
      reactions: zeroReactions,
      poll: {
        question: 'Pick', options: ['A', 'B', 'C'], multi: false, anonymous: true,
        closesAt: Timestamp.fromMillis(Date.now() + 24 * hour), counts: { '0': 0, '1': 0, '2': 0 }, voters: 0,
      },
    });
    await setDoc(doc(db, 'clubs', CLUB, 'announcements', 'closed'), {
      body: 'Old poll', pinned: false, authorUid: LEAD.uid, authorName: 'Lead', createdAt: now,
      reactions: zeroReactions,
      poll: {
        question: 'Old', options: ['A', 'B'], multi: false, anonymous: false,
        closesAt: Timestamp.fromMillis(Date.now() - hour), counts: { '0': 0, '1': 0 }, voters: 0,
      },
    });
    await setDoc(doc(db, 'clubs', CLUB, 'notices', 'pub'), {
      title: 'Open', body: '', membersOnly: false, important: false, authorName: 'L', createdAt: now,
    });
    await setDoc(doc(db, 'clubs', CLUB, 'notices', 'priv'), {
      title: 'Members', body: '', membersOnly: true, important: false, authorName: 'L', createdAt: now,
    });
    await setDoc(doc(db, 'clubs', CLUB, 'events', 'e1'), {
      title: 'Hack night', about: '', venue: 'SJT 801',
      startsAt: Timestamp.fromMillis(Date.now() + hour), endsAt: Timestamp.fromMillis(Date.now() + 3 * hour),
      capacity: 1, registered: 0, authorName: 'L', createdAt: now,
    });
    await setDoc(doc(db, 'clubs', CLUB, 'events', 'e1', 'private', 'checkin'), {
      token: 'GOODTOKEN-1234567890', prevToken: 'OLDTOKEN-1234567890', rotatedAt: now, open: true,
    });
    await setDoc(doc(db, 'joinCodes', 'JOINCODE1'), { clubId: CLUB, createdAt: now, createdBy: LEAD.email });
  });
});

function react(db: ReturnType<typeof ctx>, uid: string, key: string, on: boolean, delta = on ? 1 : -1) {
  const b = writeBatch(db);
  b.set(doc(db, 'reactions', `a1_${uid}`), { clubId: CLUB, aid: 'a1', uid, e: { [key]: on } }, { merge: true });
  b.update(doc(db, 'clubs', CLUB, 'announcements', 'a1'), { [`reactions.${key}`]: increment(delta) });
  return b.commit();
}

function vote(db: ReturnType<typeof ctx>, uid: string, aid: string, options: string[], bump = options) {
  const b = writeBatch(db);
  b.set(doc(db, 'votes', `${aid}_${uid}`), {
    clubId: CLUB, aid, uid, options, name: aid === 'closed' ? 'Mem' : '', at: serverTimestamp(),
  });
  const upd: Record<string, unknown> = { 'poll.voters': increment(1) };
  for (const o of bump) upd[`poll.counts.${o}`] = increment(1);
  b.update(doc(db, 'clubs', CLUB, 'announcements', aid), upd);
  return b.commit();
}

describe('identity', () => {
  it('blocks non-VIT accounts from everything', async () => {
    await assertFails(getDoc(doc(ctx(GMAIL), 'clubs', CLUB)));
  });
  it('blocks unverified VIT emails', async () => {
    await assertFails(getDoc(doc(ctx(MEMBER, false), 'clubs', CLUB)));
  });
  it('lets any verified VIT user read club info', async () => {
    await assertSucceeds(getDoc(doc(ctx(OUTSIDER), 'clubs', CLUB)));
  });
  it('blocks password sessions and faculty-domain Google accounts', async () => {
    await assertFails(getDoc(doc(ctx(MEMBER, true, 'password'), 'clubs', CLUB)));
    await assertFails(getDoc(doc(ctx({ uid: 'faculty', email: 'test@vit.ac.in' }), 'clubs', CLUB)));
  });
  it('restricts the user directory to the verified Google super admin', async () => {
    await assertSucceeds(getDocs(collection(ctx(ADMIN), 'users')));
    await assertFails(getDocs(collection(ctx(ADMIN, false), 'users')));
    await assertFails(getDocs(collection(ctx(ADMIN, true, 'password'), 'users')));
    await assertFails(getDocs(collection(ctx(MEMBER), 'users')));
  });
  it('lets the super admin create a club with a lead and manage its join codes', async () => {
    const db = ctx(ADMIN);
    const clubId = 'iic';
    const batch = writeBatch(db);
    batch.set(doc(db, 'clubs', clubId), {
      name: 'Institute Innovation Council', short: 'IIC', category: 'Innovation',
      tagline: '', about: '', hue: 230, emoji: 'IIC', createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'memberships', clubId + '__' + OUTSIDER.email), {
      clubId, email: OUTSIDER.email, uid: '', name: '', addedBy: ADMIN.email, role: 'lead',
      via: 'invite', joinedAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());
    await assertSucceeds(updateDoc(doc(db, 'memberships', clubId + '__' + OUTSIDER.email), { role: 'core' }));
    await assertSucceeds(setDoc(doc(db, 'joinCodes', 'IICCODE1'), { clubId, createdBy: ADMIN.email, createdAt: serverTimestamp() }));
    await assertSucceeds(getDocs(query(collection(db, 'joinCodes'), where('clubId', '==', clubId))));
  });
  it('prevents writing your own admin record', async () => {
    await assertFails(setDoc(doc(ctx(MEMBER), 'admins', MEMBER.email), {}));
  });
});

describe('announcements', () => {
  it('members can read, outsiders cannot', async () => {
    await assertSucceeds(getDoc(doc(ctx(MEMBER), 'clubs', CLUB, 'announcements', 'a1')));
    await assertFails(getDoc(doc(ctx(OUTSIDER), 'clubs', CLUB, 'announcements', 'a1')));
  });
  it('members cannot post; leads can', async () => {
    const data = (uid: string) => ({
      body: 'Hi', pinned: false, authorUid: uid, authorName: 'N', createdAt: serverTimestamp(), reactions: zeroReactions,
    });
    await assertFails(setDoc(doc(ctx(MEMBER), 'clubs', CLUB, 'announcements', 'x'), data(MEMBER.uid)));
    await assertSucceeds(setDoc(doc(ctx(LEAD), 'clubs', CLUB, 'announcements', 'x'), data(LEAD.uid)));
  });
  it('leads cannot create a post with pre-filled reaction counts', async () => {
    await assertFails(setDoc(doc(ctx(LEAD), 'clubs', CLUB, 'announcements', 'x'), {
      body: 'Hi', pinned: false, authorUid: LEAD.uid, authorName: 'N', createdAt: serverTimestamp(),
      reactions: { ...zeroReactions, fire: 500 },
    }));
  });
  it('leads cannot edit counters', async () => {
    await assertFails(updateDoc(doc(ctx(LEAD), 'clubs', CLUB, 'announcements', 'a1'), { 'reactions.fire': 99 }));
  });
});

describe('reactions', () => {
  it('a member can react and un-react', async () => {
    await assertSucceeds(react(ctx(MEMBER), MEMBER.uid, 'fire', true));
    await assertSucceeds(react(ctx(MEMBER), MEMBER.uid, 'fire', false));
  });
  it('cannot react twice with the same emoji', async () => {
    await assertSucceeds(react(ctx(MEMBER), MEMBER.uid, 'fire', true));
    await assertFails(react(ctx(MEMBER), MEMBER.uid, 'fire', true));
  });
  it('cannot inflate a counter', async () => {
    await assertFails(react(ctx(MEMBER), MEMBER.uid, 'fire', true, 5));
  });
  it('cannot bump the counter without a reaction record', async () => {
    await assertFails(updateDoc(doc(ctx(MEMBER), 'clubs', CLUB, 'announcements', 'a1'), { 'reactions.fire': increment(1) }));
  });
  it('outsiders cannot react', async () => {
    await assertFails(react(ctx(OUTSIDER), OUTSIDER.uid, 'fire', true));
  });
  it('cannot write a reaction under someone else’s id', async () => {
    await assertFails(react(ctx(MEMBER), LEAD.uid, 'fire', true));
  });
});

describe('polls', () => {
  it('a member votes once', async () => {
    await assertSucceeds(vote(ctx(MEMBER), MEMBER.uid, 'a1', ['1']));
    await assertFails(vote(ctx(MEMBER), MEMBER.uid, 'a1', ['2']));
  });
  it('cannot pick two options on a single-choice poll', async () => {
    await assertFails(vote(ctx(MEMBER), MEMBER.uid, 'a1', ['0', '1']));
  });
  it('cannot add votes to an option you did not choose', async () => {
    await assertFails(vote(ctx(MEMBER), MEMBER.uid, 'a1', ['0'], ['1']));
  });
  it('cannot vote for an option that does not exist', async () => {
    await assertFails(vote(ctx(MEMBER), MEMBER.uid, 'a1', ['5']));
  });
  it('cannot vote after the poll closes', async () => {
    await assertFails(vote(ctx(MEMBER), MEMBER.uid, 'closed', ['0']));
  });
  it('other members cannot read your vote; leads cannot on anonymous polls', async () => {
    await vote(ctx(MEMBER), MEMBER.uid, 'a1', ['1']);
    await assertSucceeds(getDoc(doc(ctx(MEMBER), 'votes', `a1_${MEMBER.uid}`)));
    await assertFails(getDoc(doc(ctx(LEAD), 'votes', `a1_${MEMBER.uid}`)));
  });
});

describe('notices', () => {
  it('public notices are visible to every VIT user, members-only ones are not', async () => {
    await assertSucceeds(getDoc(doc(ctx(OUTSIDER), 'clubs', CLUB, 'notices', 'pub')));
    await assertFails(getDoc(doc(ctx(OUTSIDER), 'clubs', CLUB, 'notices', 'priv')));
    await assertSucceeds(getDoc(doc(ctx(MEMBER), 'clubs', CLUB, 'notices', 'priv')));
  });
  it('outsiders can list only public notices', async () => {
    const db = ctx(OUTSIDER);
    await assertSucceeds(getDocs(query(collection(db, 'clubs', CLUB, 'notices'), where('membersOnly', '==', false))));
    await assertFails(getDocs(collection(db, 'clubs', CLUB, 'notices')));
  });
});

describe('events and attendance', () => {
  const register = (u: typeof MEMBER, delta = 1) => {
    const db = ctx(u);
    const b = writeBatch(db);
    b.set(doc(db, 'registrations', `e1__${u.email}`), {
      clubId: CLUB, eventId: 'e1', email: u.email, uid: u.uid, name: 'N', at: serverTimestamp(),
    });
    b.update(doc(db, 'clubs', CLUB, 'events', 'e1'), { registered: increment(delta) });
    return b.commit();
  };
  const checkIn = (u: typeof MEMBER, token: string) =>
    setDoc(doc(ctx(u), 'attendance', `e1__${u.email}`), {
      clubId: CLUB, eventId: 'e1', email: u.email, uid: u.uid, name: 'N', method: 'qr', at: serverTimestamp(), token,
    });

  it('registration respects capacity', async () => {
    await assertSucceeds(register(MEMBER));
    await assertFails(register(OUTSIDER)); // capacity is 1
  });
  it('registration counter cannot be bumped by more than one', async () => {
    await assertFails(register(MEMBER, 2));
  });
  it('checks in with the current QR token', async () => {
    await assertSucceeds(checkIn(MEMBER, 'GOODTOKEN-1234567890'));
  });
  it('accepts the previous token as a grace period', async () => {
    await assertSucceeds(checkIn(MEMBER, 'OLDTOKEN-1234567890'));
  });
  it('rejects a made-up token', async () => {
    await assertFails(checkIn(MEMBER, 'GUESSEDTOKEN-0000000'));
  });
  it('students cannot read the token directly', async () => {
    await assertFails(getDoc(doc(ctx(MEMBER), 'clubs', CLUB, 'events', 'e1', 'private', 'checkin')));
  });
  it('rejects a stale token once the lead screen stops rotating', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await updateDoc(doc(c.firestore(), 'clubs', CLUB, 'events', 'e1', 'private', 'checkin'), {
        rotatedAt: Timestamp.fromMillis(Date.now() - 120_000),
      });
    });
    await assertFails(checkIn(MEMBER, 'GOODTOKEN-1234567890'));
  });
  it('students cannot mark others present; leads can', async () => {
    const data = (by: string) => ({
      clubId: CLUB, eventId: 'e1', email: OUTSIDER.email, uid: '', name: '', method: 'manual', at: serverTimestamp(), markedBy: by,
    });
    await assertFails(setDoc(doc(ctx(MEMBER), 'attendance', `e1__${OUTSIDER.email}`), data(MEMBER.email)));
    await assertSucceeds(setDoc(doc(ctx(LEAD), 'attendance', `e1__${OUTSIDER.email}`), data(LEAD.email)));
  });
  it('you can read your own attendance but not someone else’s', async () => {
    await checkIn(MEMBER, 'GOODTOKEN-1234567890');
    await assertSucceeds(getDocs(query(collection(ctx(MEMBER), 'attendance'), where('email', '==', MEMBER.email))));
    await assertFails(getDocs(query(collection(ctx(OUTSIDER), 'attendance'), where('email', '==', MEMBER.email))));
  });
});

describe('memberships', () => {
  const join = (u: typeof OUTSIDER, via: string, role = 'member') =>
    setDoc(doc(ctx(u), 'memberships', `${CLUB}__${u.email}`), {
      clubId: CLUB, email: u.email, role, addedBy: u.email, joinedAt: serverTimestamp(), name: 'New', uid: u.uid, via,
    });
  it('joins with a valid code', async () => {
    await assertSucceeds(join(OUTSIDER, 'JOINCODE1'));
  });
  it('cannot join with a wrong code', async () => {
    await assertFails(join(OUTSIDER, 'WRONGCODE'));
  });
  it('cannot join as a lead', async () => {
    await assertFails(join(OUTSIDER, 'JOINCODE1', 'lead'));
  });
  it('members cannot promote themselves', async () => {
    await assertFails(updateDoc(doc(ctx(MEMBER), 'memberships', `${CLUB}__${MEMBER.email}`), { role: 'lead' }));
  });
  it('leads can change roles and add people by email', async () => {
    await assertSucceeds(updateDoc(doc(ctx(LEAD), 'memberships', `${CLUB}__${MEMBER.email}`), { role: 'core' }));
    await assertSucceeds(setDoc(doc(ctx(LEAD), 'memberships', `${CLUB}__new.person2025@vitstudent.ac.in`), {
      clubId: CLUB, email: 'new.person2025@vitstudent.ac.in', role: 'member', addedBy: LEAD.email,
      joinedAt: serverTimestamp(), name: '', uid: '', via: 'invite',
    }));
  });
  it('leads cannot add non-VIT emails', async () => {
    await assertFails(setDoc(doc(ctx(LEAD), 'memberships', `${CLUB}__x@gmail.com`), {
      clubId: CLUB, email: 'x@gmail.com', role: 'member', addedBy: LEAD.email,
      joinedAt: serverTimestamp(), name: '', uid: '', via: 'invite',
    }));
  });
  it('anyone can leave a club', async () => {
    await assertSucceeds(deleteDoc(doc(ctx(MEMBER), 'memberships', `${CLUB}__${MEMBER.email}`)));
  });
});

describe('awards', () => {
  const award = (by: typeof LEAD) =>
    setDoc(doc(ctx(by), 'awards', 'w1'), {
      clubId: CLUB, email: MEMBER.email, name: 'M', title: 'MVP', icon: 'trophy', reason: '', awardedBy: by.email, at: serverTimestamp(),
    });
  it('leads can award badges, members cannot', async () => {
    await assertFails(award(MEMBER));
    await assertSucceeds(award(LEAD));
  });
});

describe('more edge cases', () => {
  it('multi-choice polls accept several options, each counted once', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await updateDoc(doc(c.firestore(), 'clubs', CLUB, 'announcements', 'a1'), { 'poll.multi': true });
    });
    await assertSucceeds(vote(ctx(MEMBER), MEMBER.uid, 'a1', ['0', '2']));
  });
  it('a multi-choice vote cannot list the same option twice', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await updateDoc(doc(c.firestore(), 'clubs', CLUB, 'announcements', 'a1'), { 'poll.multi': true });
    });
    await assertFails(vote(ctx(MEMBER), MEMBER.uid, 'a1', ['1', '1'], ['1']));
  });
  it('leads can see who voted on polls that are not anonymous', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await updateDoc(doc(db, 'clubs', CLUB, 'announcements', 'closed'), { 'poll.closesAt': null });
    });
    await vote(ctx(MEMBER), MEMBER.uid, 'closed', ['0']);
    await assertSucceeds(getDoc(doc(ctx(LEAD), 'votes', `closed_${MEMBER.uid}`)));
    await assertFails(getDoc(doc(ctx(OUTSIDER), 'votes', `closed_${MEMBER.uid}`)));
  });
  it('a registration can be cancelled before the event, freeing the spot', async () => {
    const db = ctx(MEMBER);
    const b = writeBatch(db);
    b.set(doc(db, 'registrations', `e1__${MEMBER.email}`), {
      clubId: CLUB, eventId: 'e1', email: MEMBER.email, uid: MEMBER.uid, name: 'N', at: serverTimestamp(),
    });
    b.update(doc(db, 'clubs', CLUB, 'events', 'e1'), { registered: increment(1) });
    await assertSucceeds(b.commit());
    const c = writeBatch(db);
    c.delete(doc(db, 'registrations', `e1__${MEMBER.email}`));
    c.update(doc(db, 'clubs', CLUB, 'events', 'e1'), { registered: increment(-1) });
    await assertSucceeds(c.commit());
  });
  it('you cannot cancel someone else’s registration', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, 'registrations', `e1__${OUTSIDER.email}`), {
        clubId: CLUB, eventId: 'e1', email: OUTSIDER.email, uid: OUTSIDER.uid, name: 'N', at: Timestamp.now(),
      });
      await updateDoc(doc(db, 'clubs', CLUB, 'events', 'e1'), { registered: 1 });
    });
    const db = ctx(MEMBER);
    const b = writeBatch(db);
    b.delete(doc(db, 'registrations', `e1__${OUTSIDER.email}`));
    b.update(doc(db, 'clubs', CLUB, 'events', 'e1'), { registered: increment(-1) });
    await assertFails(b.commit());
  });
  it('profiles are private', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'users', LEAD.uid), { email: LEAD.email, name: 'L', regNo: '', updatedAt: Timestamp.now() });
    });
    await assertFails(getDoc(doc(ctx(MEMBER), 'users', LEAD.uid)));
    await assertSucceeds(getDoc(doc(ctx(LEAD), 'users', LEAD.uid)));
  });
  it('members cannot list join codes; leads can', async () => {
    await assertFails(getDocs(query(collection(ctx(MEMBER), 'joinCodes'), where('clubId', '==', CLUB))));
    await assertSucceeds(getDocs(query(collection(ctx(LEAD), 'joinCodes'), where('clubId', '==', CLUB))));
  });
  it('outsiders cannot see the member list', async () => {
    await assertFails(getDocs(query(collection(ctx(OUTSIDER), 'memberships'), where('clubId', '==', CLUB))));
    await assertSucceeds(getDocs(query(collection(ctx(MEMBER), 'memberships'), where('clubId', '==', CLUB))));
  });
  it('only staff can open the check-in screen', async () => {
    const data = { token: 'NEWTOKEN-123456789012', prevToken: '', rotatedAt: serverTimestamp(), open: true };
    await assertFails(setDoc(doc(ctx(MEMBER), 'clubs', CLUB, 'events', 'e1', 'private', 'checkin'), data));
    await assertSucceeds(setDoc(doc(ctx(LEAD), 'clubs', CLUB, 'events', 'e1', 'private', 'checkin'), data));
  });
  it('check-in is refused once the lead closes it', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await updateDoc(doc(c.firestore(), 'clubs', CLUB, 'events', 'e1', 'private', 'checkin'), { open: false });
    });
    await assertFails(setDoc(doc(ctx(MEMBER), 'attendance', `e1__${MEMBER.email}`), {
      clubId: CLUB, eventId: 'e1', email: MEMBER.email, uid: MEMBER.uid, name: 'N', method: 'qr', at: serverTimestamp(), token: 'GOODTOKEN-1234567890',
    }));
  });
});
