// Fills the local emulators with demo clubs, people and activity.
// Usage: npm run emulators   (in one terminal)
//        npm run seed        (in another)
// Refuses to run against anything but the emulators.
process.env.TZ = 'Asia/Kolkata'; // so event times like "6 pm" are campus time
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
const PROJECT = 'demo-quad';

initializeApp({ projectId: PROJECT });
const db = getFirestore();
const auth = getAuth();

const H = 3600_000;
const D = 24 * H;
const now = Date.now();
const ts = (ms) => Timestamp.fromMillis(ms);
/** A time `days` from today at hh:mm local time. */
const at = (days, hh, mm = 0) => {
  const d = new Date(now + days * D);
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
};

// ------------------------------------------------------------ reset
await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });

// ------------------------------------------------------------ people
const people = {
  riya: { uid: 'riya', email: 'riya.demo2024@vitstudent.ac.in', name: 'Riya Menon', regNo: '24BCE1042' },
  arjun: { uid: 'arjun', email: 'arjun.demo2023@vitstudent.ac.in', name: 'Arjun Nair', regNo: '23BCE0311' },
  sneha: { uid: 'sneha', email: 'sneha.demo2023@vitstudent.ac.in', name: 'Sneha Iyer', regNo: '23BIT0127' },
  admin: { uid: 'admin', email: 'akshit.kumarlall2026@gmail.com', name: 'Dr. K. Raman', regNo: '' },
};
for (const p of Object.values(people)) {
  await auth.createUser({ uid: p.uid, email: p.email, emailVerified: true, displayName: p.name });
  await db.doc(`users/${p.uid}`).set({ email: p.email, name: p.name, regNo: p.regNo, createdAt: ts(now - 60 * D), updatedAt: ts(now - 60 * D) });
}

const FIRST = ['Aarav', 'Diya', 'Kabir', 'Ananya', 'Vihaan', 'Ishita', 'Rohan', 'Meera', 'Aditya', 'Saanvi', 'Karthik', 'Nisha', 'Dev', 'Tara', 'Farhan', 'Pooja', 'Rahul', 'Lakshmi', 'Siddharth', 'Zoya', 'Varun', 'Kavya', 'Nikhil', 'Aisha'];
const LAST = ['Sharma', 'Reddy', 'Iyer', 'Khan', 'Patel', 'Menon', 'Das', 'Gupta', 'Nair', 'Rao', 'Singh', 'Pillai', 'Bose', 'Joshi', 'Verma', 'Thomas'];
const crowd = Array.from({ length: 60 }, (_, i) => {
  const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;
  return { uid: `crowd${i}`, name, email: `${name.toLowerCase().replace(' ', '.')}.demo${i}@vitstudent.ac.in` };
});

// ------------------------------------------------------------ clubs
const clubs = [
  { id: 'coding', name: 'Coding Collective', short: 'Coding Collective', emoji: '💻', hue: 275, category: 'Technical', tagline: 'Build nights, hackathons and late-night debugging, together.' },
  { id: 'lens', name: 'Lens & Light', short: 'Lens & Light', emoji: '📷', hue: 25, category: 'Arts', tagline: 'Photo walks around campus and beyond.' },
  { id: 'robotics', name: 'Robotics Guild', short: 'Robotics Guild', emoji: '🤖', hue: 195, category: 'Technical', tagline: 'From line followers to competition bots.' },
  { id: 'music', name: 'Music Circle', short: 'Music Circle', emoji: '🎸', hue: 340, category: 'Cultural', tagline: 'Jams, open mics and the annual Riviera set.' },
  { id: 'debate', name: 'Debate Society', short: 'Debate Society', emoji: '🎙️', hue: 75, category: 'Literary', tagline: 'Parliamentary debate, MUNs and public speaking.' },
  { id: 'green', name: 'Green Campus', short: 'Green Campus', emoji: '🌱', hue: 150, category: 'Social', tagline: 'Tree drives, e-waste collection and a greener VIT.' },
  { id: 'astro', name: 'Astronomy Club', short: 'Astronomy', emoji: '🔭', hue: 245, category: 'Science', tagline: 'Star parties on the rooftop, every new moon.' },
  { id: 'dance', name: 'Dance Collective', short: 'Dance Collective', emoji: '💃', hue: 5, category: 'Cultural', tagline: 'Hip-hop, contemporary and classical crews.' },
  { id: 'ecell', name: 'Entrepreneurship Cell', short: 'E-Cell', emoji: '🚀', hue: 160, category: 'Business', tagline: 'Founders, pitch nights and startup internships.' },
  { id: 'esports', name: 'Esports Arena', short: 'Esports', emoji: '🎮', hue: 300, category: 'Gaming', tagline: 'Valorant, BGMI and chess leagues.' },
];
for (const c of clubs) {
  const { id, ...rest } = c;
  await db.doc(`clubs/${id}`).set({ ...rest, about: `${c.name} is a student club at VIT.`, createdAt: ts(now - 400 * D) });
}

const member = (clubId, p, role, joinedAgo) =>
  db.doc(`memberships/${clubId}__${p.email}`).set({
    clubId, email: p.email, role, addedBy: people.admin.email, joinedAt: ts(now - joinedAgo), name: p.name, uid: p.uid, via: 'invite',
  });

// Riya's clubs. joinedAt controls the "new" counts on her home screen.
await member('coding', people.riya, 'member', 3 * D - H);
await member('lens', people.riya, 'core', 1 * D - H);
await member('robotics', people.riya, 'member', 0);
await member('music', people.riya, 'member', 0);
await member('debate', people.riya, 'member', 0);
await member('green', people.riya, 'member', 0);
await member('coding', people.arjun, 'lead', 300 * D);
await member('coding', people.sneha, 'core', 200 * D);
await member('lens', people.arjun, 'member', 100 * D);
await member('coding', { email: 'faculty.demo@vitstudent.ac.in', name: 'Prof. S. Krishnan', uid: '' }, 'faculty', 300 * D);
for (const [i, p] of crowd.entries()) {
  await member('coding', p, i < 4 ? 'core' : 'member', (50 + i) * D);
  if (i % 2) await member('lens', p, 'member', 40 * D);
  if (i % 3 === 0) await member('robotics', p, 'member', 40 * D);
}
// Invited by email, hasn't signed in yet
await db.doc('memberships/coding__new.fresher.demo2026@vitstudent.ac.in').set({
  clubId: 'coding', email: 'new.fresher.demo2026@vitstudent.ac.in', role: 'member', addedBy: people.arjun.email,
  joinedAt: ts(now - H), name: '', uid: '', via: 'invite',
});
await db.doc('joinCodes/HACKVIT26').set({ clubId: 'coding', createdAt: ts(now - 5 * D), createdBy: people.arjun.email });

// ------------------------------------------------------------ announcements
const zero = { fire: 0, clap: 0, heart: 0, laugh: 0, party: 0, eyes: 0 };
async function post(clubId, id, author, agoMs, body, extra = {}) {
  await db.doc(`clubs/${clubId}/announcements/${id}`).set({
    body, pinned: false, authorUid: author.uid, authorName: author.name, createdAt: ts(now - agoMs),
    reactions: { ...zero, ...(extra.reactions ?? {}) }, ...(extra.poll ? { poll: extra.poll } : {}), ...(extra.pinned ? { pinned: true } : {}),
  });
}
const poll = (question, options, counts, { multi = false, anonymous = true, closesAt = null } = {}) => ({
  question, options, multi, anonymous, closesAt: closesAt ? ts(closesAt) : null,
  counts: Object.fromEntries(options.map((_, i) => [String(i), counts[i]])),
  voters: multi ? Math.max(...counts) + 9 : counts.reduce((a, b) => a + b, 0),
});

await post('coding', 'hackvit-prep', people.arjun, 2 * D,
  `**HackVIT prep starts this week** 🚀\n\nWe're running three build nights before the hackathon. Bring a laptop and an idea, or just come and find a team.\n\n- Tuesday: picking problem statements\n- Thursday: rapid prototyping\n- Saturday: pitch practice\n\nRegister for each night on the Board so we can book enough seats.`,
  { pinned: true, reactions: { fire: 42, clap: 18, party: 12, eyes: 9 } });
await post('coding', 'workshop-poll', people.sneha, 3 * H,
  `Planning the December workshop. Vote and we'll book the lab for whichever wins.`,
  { poll: poll('Which language should the next workshop cover?', ['Rust', 'Go', 'TypeScript deep-dive', 'Kotlin'], [31, 18, 46, 12], { closesAt: now + 2 * D + 3 * H }), reactions: { eyes: 14, fire: 6 } });
await post('coding', 'git-slides', people.arjun, 1 * D + 2 * H,
  `Slides and the recording from Saturday's *Intro to Git* session are up: [Git session slides](https://example.com/git-slides)\n\nIf rebasing still scares you, come to build night and ask anyone in a Core team badge.`,
  { reactions: { heart: 23, clap: 15, fire: 4 } });
await post('coding', 'snack-poll', people.sneha, 4 * D,
  `Last call for build night snacks. Treasury approved one option.`,
  { poll: poll('Snacks for build night?', ['Samosas', 'Pizza', 'Maggi', 'Fruit'], [22, 35, 41, 6], { anonymous: false, closesAt: now - 2 * D }), reactions: { laugh: 19, heart: 7 } });
await post('coding', 'welcome', people.arjun, 6 * D,
  `Welcome to the 38 people who joined this week 👋\n\nSay hi in the group chat and check the Board for what's coming up.`,
  { reactions: { party: 31, heart: 12, clap: 8 } });

await post('lens', 'walk', people.arjun, 5 * H, `Sunrise photo walk to the lake this Sunday. Meet at the main gate at 5:45 am. Phones are welcome, you don't need a DSLR.`, { reactions: { fire: 12, heart: 9 } });
await post('lens', 'expo', people.arjun, 3 * D, `Our photo exhibition submissions open next week. Theme: **Campus after dark**.`, { reactions: { eyes: 8 } });
await post('robotics', 'kits', people.arjun, 2 * D, `Arduino kits for the line-follower workshop are ready to collect from the lab.`, { reactions: { clap: 10 } });
await post('music', 'openmic', people.arjun, 4 * D, `Open mic sign-ups are live. Solo, duo or band: all welcome.`, { reactions: { fire: 20, heart: 11 } });
await post('debate', 'mun', people.arjun, 5 * D, `MUN delegate allocations are out. Check your email.`, {});
await post('green', 'drive', people.arjun, 6 * D, `Thanks to everyone who planted 140 saplings at the tree drive 🌳`, { reactions: { heart: 33 } });

// Riya's own reactions and votes (the counts above already include them)
await db.doc('reactions/hackvit-prep_riya').set({ clubId: 'coding', aid: 'hackvit-prep', uid: 'riya', e: { fire: true } });
await db.doc('reactions/git-slides_riya').set({ clubId: 'coding', aid: 'git-slides', uid: 'riya', e: { heart: true } });
await db.doc('reactions/welcome_riya').set({ clubId: 'coding', aid: 'welcome', uid: 'riya', e: { party: true } });
await db.doc('votes/snack-poll_riya').set({ clubId: 'coding', aid: 'snack-poll', uid: 'riya', options: ['2'], name: 'Riya Menon', at: ts(now - 3 * D) });
for (const [i, p] of crowd.slice(0, 18).entries()) {
  await db.doc(`votes/snack-poll_${p.uid}`).set({ clubId: 'coding', aid: 'snack-poll', uid: p.uid, options: [String([1, 2, 0, 2, 1, 3][i % 6])], name: p.name, at: ts(now - 3 * D) });
}

// ------------------------------------------------------------ notices
const notice = (clubId, id, title, body, agoMs, { important = false, membersOnly = false } = {}) =>
  db.doc(`clubs/${clubId}/notices/${id}`).set({ title, body, important, membersOnly, authorName: people.arjun.name, createdAt: ts(now - agoMs) });
await notice('coding', 'hackvit-reg', 'HackVIT team registration closes 20 December', 'Teams of 2–4. Register on the hackathon page and add every member’s VIT email. Late entries can’t be accepted.', 1 * D, { important: true });
await notice('coding', 'lab', 'SJT 801 is ours every Thursday, 6–9 pm', 'Carry your ID card; security checks it after 7 pm.', 3 * D);
await notice('coding', 'core-apps', 'Core team applications are open', 'Second-years and above. Fill in the form shared in the members’ group by Friday.', 4 * D, { membersOnly: true });
await notice('coding', 'conduct', 'Code of conduct', 'Be kind, credit others’ work, and keep the lab clean. Leads can remove anyone who makes the club unsafe.', 40 * D);

// ------------------------------------------------------------ events
const events = [];
async function event(clubId, id, title, startMs, durH, venue, about, { capacity = null, registered = 0 } = {}) {
  const e = { id, clubId, startsAt: startMs, endsAt: startMs + durH * H };
  events.push(e);
  await db.doc(`clubs/${clubId}/events/${id}`).set({
    title, about, venue, startsAt: ts(startMs), endsAt: ts(startMs + durH * H), capacity, registered, authorName: people.arjun.name, createdAt: ts(now - 10 * D),
  });
  return e;
}

// Upcoming / live
await event('coding', 'leetcode-7', 'LeetCode Sunday #7', now - 30 * 60_000, 2, 'TT 413', 'Four problems, increasing difficulty. Pairs welcome.', { registered: 40 });
await event('coding', 'build-1', 'Build Night #1: Problem statements', at(1, 18), 3, 'SJT 801', 'Pick a problem statement and form teams for HackVIT. Pizza at 8.', { capacity: 60, registered: 41 });
await event('coding', 'build-2', 'Build Night #2: Rapid prototyping', at(3, 18), 3, 'SJT 801', 'Get a working demo by the end of the night.', { capacity: 60, registered: 22 });
await event('coding', 'hackvit', 'HackVIT 2026', at(9, 9), 12, 'Anna Auditorium', '12 hours, 4 tracks, ₹1,00,000 in prizes.', { capacity: 300, registered: 212 });
await event('lens', 'sunrise', 'Sunrise photo walk', at(2, 5, 45), 2.5, 'Main gate', 'Golden hour at the lake.', { registered: 18 });
await event('robotics', 'linefollower', 'Line follower workshop', at(5, 16), 3, 'Robotics lab, TT ground floor', 'Build and race your first bot.', { capacity: 40, registered: 37 });
await event('music', 'openmic', 'Open Mic Night', at(4, 19), 3, 'Foodys amphitheatre', 'Sign-ups at the door.', { registered: 64 });

// Past Coding events: Riya attended 7 of 9
const past = [
  ['welcome-meetup', 'Welcome Meetup', 70, true, false],
  ['api-workshop', 'REST APIs in an evening', 60, false, false],
  ['linux-fest', 'Linux Install Fest', 52, true, true],
  ['leetcode-5', 'LeetCode Sunday #5', 45, true, true],
  ['ctf-warmup', 'CTF Warm-up', 38, true, false],
  ['sysdesign', 'System Design Teardown', 30, true, true],
  ['oss-101', 'Open Source 101', 21, false, false],
  ['leetcode-6', 'LeetCode Sunday #6', 12, true, false],
  ['git-intro', 'Intro to Git', 4, true, false],
];
for (const [id, title, daysAgo, attended, early] of past) {
  const e = await event('coding', id, title, at(-daysAgo, 17), 2, 'SJT 801', '', { registered: 30 + (daysAgo % 17) });
  if (attended) {
    await db.doc(`attendance/${id}__${people.riya.email}`).set({
      clubId: 'coding', eventId: id, email: people.riya.email, uid: 'riya', name: people.riya.name, method: 'qr',
      at: ts(e.startsAt + (early ? -6 : 9) * 60_000), token: 'SEEDEDTOKEN0000000',
    });
  }
}
await db.doc(`registrations/build-1__${people.riya.email}`).set({ clubId: 'coding', eventId: 'build-1', email: people.riya.email, uid: 'riya', name: people.riya.name, at: ts(now - D) });
await db.doc(`registrations/leetcode-7__${people.riya.email}`).set({ clubId: 'coding', eventId: 'leetcode-7', email: people.riya.email, uid: 'riya', name: people.riya.name, at: ts(now - D) });
await db.doc(`registrations/sunrise__${people.riya.email}`).set({ clubId: 'lens', eventId: 'sunrise', email: people.riya.email, uid: 'riya', name: people.riya.name, at: ts(now - D) });

// The live event: 40 registered, 23 already checked in
for (const [i, p] of crowd.slice(0, 40).entries()) {
  await db.doc(`registrations/leetcode-7__${p.email}`).set({ clubId: 'coding', eventId: 'leetcode-7', email: p.email, uid: p.uid, name: p.name, at: ts(now - 2 * D) });
  if (i < 23)
    await db.doc(`attendance/leetcode-7__${p.email}`).set({
      clubId: 'coding', eventId: 'leetcode-7', email: p.email, uid: p.uid, name: p.name,
      method: i % 7 === 3 ? 'manual' : 'qr', at: ts(now - (25 - i) * 60_000), ...(i % 7 === 3 ? { markedBy: people.arjun.email } : { token: 'SEEDEDTOKEN0000000' }),
    });
}

// ------------------------------------------------------------ awards
await db.collection('awards').add({
  clubId: 'coding', email: people.riya.email, name: people.riya.name, title: 'Bug hunter', icon: 'zap',
  reason: 'Found and reported the login bug in our club website', awardedBy: people.arjun.email, at: ts(now - 9 * D),
});

await db.doc('clubs/iic').set({
  name: 'Institute Innovation Council', short: 'IIC', category: 'Innovation',
  tagline: 'Ideas, prototypes and student innovation at VIT.',
  about: 'Test channel for IIC announcements and events.', hue: 231, emoji: 'IIC', createdAt: ts(now),
});

console.log(`Seeded ${clubs.length + 1} clubs, ${crowd.length + 4} people, ${events.length} events.`);
console.log('Sign in as riya.demo2024@vitstudent.ac.in (member), arjun.demo2023@vitstudent.ac.in (lead) or akshit.kumarlall2026@gmail.com (admin).');
process.exit(0);
