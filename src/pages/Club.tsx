import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useParams } from 'react-router';
import {
  collection,
  doc,
  getCountFromServer,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  Lock,
  Megaphone,
  PenLine,
  Plus,
  ScrollText,
  Trash2,
} from 'lucide-react';
import { db } from '../firebase';
import { BASE_PATH, ROLE_LABEL } from '../config';
import { useMe } from '../lib/auth';
import { useLiveDoc, useLiveQuery, useNow } from '../lib/hooks';
import { Markdown } from '../lib/markdown';
import { ago, fullDate } from '../lib/time';
import { deleteNotice, explain } from '../lib/actions';
import type { Announcement, Club, ClubEvent, Notice, ReactionDoc, Vote } from '../lib/types';
import { PostCard } from '../components/PostCard';
import { AnnouncementComposer, EventComposer, NoticeComposer } from '../components/Composers';
import { EventTicket, type TicketStatus } from '../components/EventTicket';
import { BadgePin } from '../components/BadgePin';
import { JoinCode } from '../components/JoinCode';
import { Button, Empty, Hue, Skeleton, Tabs, cx, useToast } from '../components/ui';
import Manage from './manage/Manage';
import { markSeen } from '../lib/seen';
import { useClubActivity, useClubBadges } from '../lib/clubData';

// ---------------------------------------------------------------- page

export default function ClubPage() {
  const { clubId = '' } = useParams();
  const loc = useLocation();
  const { roleIn, isStaff, isLead } = useMe();
  const club = useLiveDoc<Club>(doc(db, 'clubs', clubId), `club:${clubId}`);
  const role = roleIn(clubId);
  const member = !!role;
  const lead = isLead(clubId);

  const section = loc.pathname.includes('/board') ? 'board' : loc.pathname.endsWith('/manage') ? 'manage' : 'feed';

  const [members, setMembers] = useState<number | null>(null);
  useEffect(() => {
    if (!member) return setMembers(null);
    getCountFromServer(query(collection(db, 'memberships'), where('clubId', '==', clubId)))
      .then((s) => setMembers(s.data().count))
      .catch(() => {});
  }, [clubId, member]);

  if (club.loading)
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <Skeleton className="h-56 rounded-[26px]" />
      </div>
    );
  if (!club.data)
    return (
      <Empty icon={<AlertCircle className="size-6" />} title="Club not found">
        It may have been removed. <Link to="/" className="text-accent underline">Back to your clubs</Link>
      </Empty>
    );

  const c = club.data;
  const tabCls = ({ isActive }: { isActive: boolean }) =>
    cx(
      'relative flex h-12 items-center px-1 text-[14.5px] font-semibold transition-colors',
      isActive ? 'text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-[2.5px] after:rounded-full after:bg-accent' : 'text-faint hover:text-ink',
    );

  return (
    <Hue hue={c.hue}>
      <div className="mx-auto max-w-3xl sm:px-6 sm:pt-6 lg:px-8 lg:pt-10">
        <header className="poster px-5 pt-4 pb-6 sm:rounded-[26px] sm:px-7 sm:pt-6 sm:pb-7">
          <Link
            to="/"
            className="-ml-2 inline-flex size-10 items-center justify-center rounded-full bg-black/15 lg:hidden"
            aria-label="Back to your clubs"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div className="mt-6 flex items-end justify-between gap-4 sm:mt-10">
            <div className="min-w-0">
              <span className="text-[30px] leading-none" aria-hidden>
                {c.id === 'iic' ? <img src={BASE_PATH + '/brand/iic.png'} alt="" className="w-full max-w-44 rounded-sm bg-white p-1" /> : c.emoji}
              </span>
              <h1 className="poster-title mt-3 text-[clamp(44px,13vw,68px)]">{c.name}</h1>
              {c.tagline && <p className="mt-3 max-w-md text-[15px] opacity-85">{c.tagline}</p>}
              <p className="mt-4 flex flex-wrap gap-2 text-[12.5px] font-semibold">
                <span className="rounded-full bg-black/20 px-2.5 py-1">{c.category}</span>
                {members !== null && (
                  <span className="rounded-full bg-black/20 px-2.5 py-1">
                    {members} {members === 1 ? 'member' : 'members'}
                  </span>
                )}
                {role && <span className="rounded-full bg-white/90 px-2.5 py-1 text-black">{ROLE_LABEL[role]}</span>}
              </p>
            </div>
          </div>
        </header>

        <nav className="glass sticky top-0 z-20 flex gap-6 border-b border-line px-5 sm:px-1" aria-label="Club sections">
          <NavLink to={`/c/${clubId}`} end className={tabCls}>
            Announcements
          </NavLink>
          <NavLink to={`/c/${clubId}/board`} className={() => tabCls({ isActive: section === 'board' })}>
            Board
          </NavLink>
          {lead && (
            <NavLink to={`/c/${clubId}/manage`} className={tabCls}>
              Manage
            </NavLink>
          )}
        </nav>

        <div className="pt-4 sm:pt-6">
          {section === 'feed' && <Feed club={c} member={member} staff={isStaff(clubId)} />}
          {section === 'board' && <Board club={c} member={member} staff={isStaff(clubId)} />}
          {section === 'manage' && lead && <Manage club={c} />}
        </div>
      </div>
    </Hue>
  );
}

// ---------------------------------------------------------------- announcements

function Feed({ club, member, staff }: { club: Club; member: boolean; staff: boolean }) {
  const { user, isAdmin } = useMe();
  const [n, setN] = useState(25);
  const [composing, setComposing] = useState(false);
  const canRead = member || isAdmin;

  const posts = useLiveQuery<Announcement>(
    canRead ? query(collection(db, 'clubs', club.id, 'announcements'), orderBy('createdAt', 'desc'), limit(n)) : null,
    `posts:${club.id}:${n}:${canRead}`,
  );
  const reactions = useLiveQuery<ReactionDoc>(
    canRead ? query(collection(db, 'reactions'), where('clubId', '==', club.id), where('uid', '==', user.uid)) : null,
    `rx:${club.id}:${canRead}`,
  );
  const votes = useLiveQuery<Vote>(
    canRead ? query(collection(db, 'votes'), where('clubId', '==', club.id), where('uid', '==', user.uid)) : null,
    `votes:${club.id}:${canRead}`,
  );

  useEffect(() => {
    if (canRead) markSeen(user.uid, club.id);
  }, [canRead, user.uid, club.id, posts.data.length]);

  const sorted = useMemo(
    () => [...posts.data].sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    [posts.data],
  );
  const myRx = useMemo(() => Object.fromEntries(reactions.data.map((r) => [r.aid, r.e])), [reactions.data]);
  const myVotes = useMemo(() => Object.fromEntries(votes.data.map((v) => [v.aid, v.options])), [votes.data]);

  if (!canRead)
    return (
      <div className="px-4 sm:px-0">
        <Empty icon={<Lock className="size-6" />} title="Announcements are for members">
          Notices and events on the Board are open to everyone at VIT.
        </Empty>
        <JoinCode />
      </div>
    );

  return (
    <div className="space-y-0 sm:space-y-3">
      {staff && (
        <button
          onClick={() => setComposing(true)}
          className="flex w-full items-center gap-3 border-b border-line px-4 py-4 text-left text-faint transition-colors hover:text-ink sm:rounded-[20px] sm:border sm:bg-surface sm:px-5"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-accent text-on-accent">
            <PenLine className="size-4" />
          </span>
          Write an announcement or start a poll
        </button>
      )}
      {posts.loading ? (
        [0, 1].map((i) => <Skeleton key={i} className="mx-4 h-44 sm:mx-0" />)
      ) : sorted.length === 0 ? (
        <Empty icon={<Megaphone className="size-6" />} title="No announcements yet">
          {staff ? 'Post the first one: say hello, share a plan, or ask a question with a poll.' : 'When the club posts, it shows up here.'}
        </Empty>
      ) : (
        sorted.map((p) => (
          <PostCard
            key={p.id}
            clubId={club.id}
            hue={club.hue}
            post={p}
            myReactions={myRx[p.id] ?? {}}
            myVote={myVotes[p.id] ?? null}
            staff={staff}
          />
        ))
      )}
      {posts.data.length >= n && (
        <div className="flex justify-center py-4">
          <Button variant="secondary" onClick={() => setN((x) => x + 25)}>
            Show older
          </Button>
        </div>
      )}
      {staff && <AnnouncementComposer clubId={club.id} open={composing} onClose={() => setComposing(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------- board

type Sub = 'notices' | 'events' | 'attendance' | 'badges';

function Board({ club, member, staff }: { club: Club; member: boolean; staff: boolean }) {
  const { sub = 'notices' } = useParams();
  const navigate = useNavigate();
  const items: { value: Sub; label: string }[] = [
    { value: 'notices', label: 'Notices' },
    { value: 'events', label: 'Events' },
    { value: 'attendance', label: 'Attendance' },
    ...(member ? [{ value: 'badges' as Sub, label: 'Badges' }] : []),
  ];
  return (
    <div>
      <Tabs
        className="px-4 sm:px-0"
        value={sub as Sub}
        onChange={(v) => navigate(`/c/${club.id}/board/${v}`, { replace: true })}
        items={items}
      />
      <div className="mt-4">
        {sub === 'notices' && <Notices club={club} member={member} staff={staff} />}
        {sub === 'events' && <Events club={club} staff={staff} />}
        {sub === 'attendance' && <AttendanceView club={club} />}
        {sub === 'badges' && member && <Badges club={club} />}
      </div>
    </div>
  );
}

function Notices({ club, member, staff }: { club: Club; member: boolean; staff: boolean }) {
  const { isAdmin } = useMe();
  const toast = useToast();
  const [composing, setComposing] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const all = member || isAdmin;
  const col = collection(db, 'clubs', club.id, 'notices');
  const notices = useLiveQuery<Notice>(
    all
      ? query(col, orderBy('createdAt', 'desc'), limit(50))
      : query(col, where('membersOnly', '==', false), orderBy('createdAt', 'desc'), limit(50)),
    `notices:${club.id}:${all}`,
  );
  const sorted = [...notices.data].sort((a, b) => Number(b.important) - Number(a.important));

  return (
    <div className="px-4 sm:px-0">
      {staff && (
        <Button variant="secondary" size="sm" className="mb-4" onClick={() => setComposing(true)}>
          <Plus className="size-4" /> New notice
        </Button>
      )}
      {notices.loading ? (
        <Skeleton className="h-40" />
      ) : sorted.length === 0 ? (
        <Empty icon={<ScrollText className="size-6" />} title="The board is clear">
          Notices about deadlines, rules and recruitment appear here.
        </Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
          {sorted.map((n) => {
            const expanded = open === n.id;
            return (
              <li key={n.id} className={cx('relative', n.important && 'bg-accent-soft')}>
                {n.important && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden />}
                <button
                  onClick={() => setOpen(expanded ? null : n.id)}
                  aria-expanded={expanded}
                  className="flex w-full items-start gap-3 px-4 py-4 text-left sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[15px] font-semibold">
                      {n.important && <AlertCircle className="size-4 shrink-0 text-accent" aria-label="Important" />}
                      <span>{n.title}</span>
                      {n.membersOnly && <Lock className="size-3.5 shrink-0 text-faint" aria-label="Members only" />}
                    </p>
                    {!expanded && n.body && <p className="mt-0.5 line-clamp-1 text-[14px] text-muted">{n.body}</p>}
                    <p className="mt-1 text-[12.5px] text-faint">
                      {n.authorName}, {ago(n.createdAt)}
                    </p>
                  </div>
                  <ChevronDown className={cx('mt-1 size-4 shrink-0 text-faint transition-transform', expanded && 'rotate-180')} />
                </button>
                {expanded && (
                  <div className="px-4 pb-4 sm:px-5">
                    {n.body ? <Markdown text={n.body} className="text-[14.5px] text-ink/90" /> : null}
                    {staff && (
                      <Button
                        variant="danger"
                        size="sm"
                        className="mt-3 -ml-3"
                        onClick={async () => {
                          if (!confirm('Delete this notice?')) return;
                          try {
                            await deleteNotice(club.id, n.id);
                            toast('Notice deleted');
                          } catch (e) {
                            toast(explain(e), 'error');
                          }
                        }}
                      >
                        <Trash2 className="size-4" /> Delete
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {staff && <NoticeComposer clubId={club.id} open={composing} onClose={() => setComposing(false)} />}
    </div>
  );
}

function statusFor(e: ClubEvent, attended: Set<string>, registered: Set<string>, now: number): TicketStatus {
  if (attended.has(e.id)) return 'attended';
  if (e.endsAt.toMillis() < now) return registered.has(e.id) ? 'missed' : null;
  return registered.has(e.id) ? 'registered' : null;
}

function Events({ club, staff }: { club: Club; staff: boolean }) {
  const now = useNow(60_000);
  const [composing, setComposing] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const { events, regs, att } = useClubActivity(club.id);
  const attended = new Set(att.data.map((a) => a.eventId));
  const registered = new Set(regs.data.map((r) => r.eventId));
  const upcoming = events.data.filter((e) => e.endsAt.toMillis() >= now).reverse();
  const past = events.data.filter((e) => e.endsAt.toMillis() < now);

  return (
    <div className="px-4 sm:px-0">
      {staff && (
        <Button variant="secondary" size="sm" className="mb-4" onClick={() => setComposing(true)}>
          <Plus className="size-4" /> New event
        </Button>
      )}
      {events.loading ? (
        <Skeleton className="h-28" />
      ) : upcoming.length === 0 ? (
        <Empty icon={<CalendarDays className="size-6" />} title="Nothing scheduled">
          New events show up here as soon as the club announces them.
        </Empty>
      ) : (
        <div className="space-y-3">
          {upcoming.map((e) => (
            <EventTicket
              key={e.id}
              event={e}
              clubId={club.id}
              hue={club.hue}
              status={statusFor(e, attended, registered, now)}
            />
          ))}
        </div>
      )}
      {past.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => setShowPast((s) => !s)}
            aria-expanded={showPast}
            className="flex items-center gap-1.5 text-[14.5px] font-semibold text-muted hover:text-ink"
          >
            Past events ({past.length})
            <ChevronDown className={cx('size-4 transition-transform', showPast && 'rotate-180')} />
          </button>
          {showPast && (
            <div className="mt-3 space-y-3 opacity-80">
              {past.map((e) => (
                <EventTicket
                  key={e.id}
                  event={e}
                  clubId={club.id}
                  hue={club.hue}
                  status={statusFor(e, attended, registered, now) ?? 'missed'}
                />
              ))}
            </div>
          )}
        </div>
      )}
      {staff && <EventComposer clubId={club.id} open={composing} onClose={() => setComposing(false)} />}
    </div>
  );
}

function AttendanceView({ club }: { club: Club }) {
  const now = useNow(60_000);
  const { events, att } = useClubActivity(club.id);
  const attended = new Set(att.data.map((a) => a.eventId));
  const past = events.data.filter((e) => e.endsAt.toMillis() < now || attended.has(e.id));
  const chrono = [...past].reverse();
  const count = past.filter((e) => attended.has(e.id)).length;
  const pct = past.length ? Math.round((count / past.length) * 100) : 0;

  if (events.loading) return <Skeleton className="mx-4 h-40 sm:mx-0" />;
  if (!past.length)
    return (
      <Empty icon={<CalendarDays className="size-6" />} title="No past events yet">
        After the club’s first event, your attendance shows up here.
      </Empty>
    );

  return (
    <div className="px-4 sm:px-0">
      <section className="rounded-[20px] border border-line bg-surface p-5">
        <p className="display text-[24px] leading-tight font-bold text-balance">
          You’ve been to {count} of {past.length} events
          <span className="text-accent"> ({pct}%)</span>
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5" role="img" aria-label={`Attended ${count} of ${past.length} events, oldest first`}>
          {chrono.map((e) => (
            <span
              key={e.id}
              title={`${e.title}: ${attended.has(e.id) ? 'attended' : 'missed'}`}
              className={cx(
                'h-7 w-4 rounded-[5px]',
                attended.has(e.id) ? 'bg-accent' : 'border border-dashed border-line-strong',
              )}
            />
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-faint">Oldest on the left. Filled means you checked in.</p>
      </section>

      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
        {past.map((e) => {
          const a = att.data.find((x) => x.eventId === e.id);
          return (
            <li key={e.id}>
              <Link to={`/c/${club.id}/e/${e.id}`} className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-raised sm:px-5">
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold">{e.title}</p>
                  <p className="text-[12.5px] text-faint">{fullDate(e.startsAt)}</p>
                </div>
                {a ? (
                  <span className="shrink-0 rounded-full bg-ok/12 px-2.5 py-1 text-[12.5px] font-semibold text-ok">
                    Attended
                  </span>
                ) : (
                  <span className="shrink-0 text-[12.5px] font-medium text-faint">Missed</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- badges

function Badges({ club }: { club: Club }) {
  const { user } = useMe();
  const toast = useToast();
  const { results, awards, loading } = useClubBadges(club);
  const earned = results.filter((r) => r.earned);
  const locked = results.filter((r) => !r.earned);

  // Celebrate badges earned since the last visit, once.
  const key = `quad.badges.${user.uid}.${club.id}`;
  const [fresh, setFresh] = useState<string[]>([]);
  const earnedIds = earned.map((r) => r.badge.id).join(',');
  useEffect(() => {
    if (loading) return;
    const seen = new Set((localStorage.getItem(key) ?? '').split(',').filter(Boolean));
    const newly = earned.map((r) => r.badge.id).filter((id) => !seen.has(id));
    if (newly.length && seen.size) toast(`New badge: ${earned.find((r) => r.badge.id === newly[0])!.badge.name}`);
    setFresh(newly);
    localStorage.setItem(key, earned.map((r) => r.badge.id).join(','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, earnedIds]);

  if (loading) return <Skeleton className="mx-4 h-60 sm:mx-0" />;

  return (
    <div className="space-y-8 px-4 sm:px-0">
      {awards.length > 0 && (
        <section>
          <h2 className="mb-3 text-[15px] font-semibold text-muted">From your club leads</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {awards.map((a) => (
              <div key={a.id} className="flex items-center gap-4 rounded-[20px] border border-gold/30 bg-surface p-4">
                <BadgePin shape="star" icon={a.icon} hue={club.hue} earned gold size={64} />
                <div className="min-w-0">
                  <p className="display text-[17px] font-bold">{a.title}</p>
                  {a.reason && <p className="text-[13.5px] text-muted">{a.reason}</p>}
                  <p className="mt-0.5 text-[12px] text-faint">{ago(a.at)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-1 text-[15px] font-semibold text-muted">
          Earned {earned.length} of {results.length}
        </h2>
        <div className="grid grid-cols-3 gap-x-2 gap-y-6 pt-3 sm:grid-cols-4">
          {[...earned, ...locked].map(({ badge, value, earned: got }) => (
            <div key={badge.id} className="flex flex-col items-center text-center">
              <BadgePin
                shape={badge.shape}
                icon={badge.icon}
                hue={club.hue}
                earned={got}
                shine={fresh.includes(badge.id)}
              />
              <p className={cx('mt-2.5 text-[13.5px] font-semibold', !got && 'text-muted')}>{badge.name}</p>
              <p className="mt-0.5 px-1 text-[12px] leading-snug text-faint">{badge.description}</p>
              {!got && (
                <div className="mt-2 h-1 w-14 overflow-hidden rounded-full bg-line-strong" aria-label={`${value} of ${badge.target}`}>
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(value / badge.target) * 100}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
