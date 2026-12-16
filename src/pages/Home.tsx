import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  Timestamp,
  collection,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { Compass } from 'lucide-react';
import { db } from '../firebase';
import { useMe } from '../lib/auth';
import type { Club, ClubEvent } from '../lib/types';
import { ClubPoster } from '../components/ClubPoster';
import { EventTicket } from '../components/EventTicket';
import { useMyClubs } from '../components/Shell';
import { Button, Empty, Skeleton } from '../components/ui';
import { lastSeen } from '../lib/seen';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Next few events across all of the user's clubs, live. */
function useUpcoming(clubs: Club[] | null) {
  const [byClub, setByClub] = useState<Record<string, ClubEvent[]>>({});
  const key = clubs?.map((c) => c.id).join(',') ?? '';
  useEffect(() => {
    if (!clubs) return;
    const now = Timestamp.now();
    const unsubs = clubs.map((c) =>
      onSnapshot(
        query(collection(db, 'clubs', c.id, 'events'), where('endsAt', '>=', now), orderBy('endsAt'), limit(3)),
        (s) => setByClub((m) => ({ ...m, [c.id]: s.docs.map((d) => ({ id: d.id, ...d.data() }) as ClubEvent) })),
        () => {},
      ),
    );
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (clubs ?? [])
    .flatMap((c) => (byClub[c.id] ?? []).map((e) => ({ e, c })))
    .sort((a, b) => a.e.startsAt.toMillis() - b.e.startsAt.toMillis())
    .slice(0, 6);
}

function useUnread(clubs: Club[] | null, uid: string) {
  const { memberships } = useMe();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const key = clubs?.map((c) => c.id).join(',') ?? '';
  useEffect(() => {
    if (!clubs) return;
    clubs.forEach((c) => {
      const joined = memberships.find((m) => m.clubId === c.id)?.joinedAt;
      const since = lastSeen(uid, c.id) ?? joined?.toMillis() ?? 0;
      getCountFromServer(
        query(collection(db, 'clubs', c.id, 'announcements'), where('createdAt', '>', Timestamp.fromMillis(since))),
      )
        .then((s) => setCounts((m) => ({ ...m, [c.id]: s.data().count })))
        .catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, uid]);
  return counts;
}

export default function Home() {
  const { name, user, roleIn } = useMe();
  const clubs = useMyClubs();
  const upcoming = useUpcoming(clubs);
  const unread = useUnread(clubs, user.uid);
  const first = name.split(' ')[0];

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 lg:px-10 lg:pt-12">
      <h1 className="display text-[34px] font-bold sm:text-[44px]">
        {greeting()}, {first}
      </h1>

      {upcoming.length > 0 && (
        <section className="mt-8" aria-labelledby="upcoming">
          <h2 id="upcoming" className="mb-3 text-[15px] font-semibold text-muted">
            Coming up
          </h2>
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
            {upcoming.map(({ e, c }) => (
              <div key={e.id} className="snap-start">
                <EventTicket event={e} clubId={c.id} clubName={c.name} hue={c.hue} compact />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-9" aria-labelledby="clubs">
        <h2 id="clubs" className="mb-3 text-[15px] font-semibold text-muted">
          Your clubs
        </h2>
        {clubs === null ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="aspect-[4/5] rounded-[22px]" />
            ))}
          </div>
        ) : clubs.length === 0 ? (
          <Empty icon={<Compass className="size-6" />} title="You’re not in a club yet">
            Ask a club lead to add your email, or join with a code.
            <div className="mt-5">
              <Link to="/explore">
                <Button>Find clubs</Button>
              </Link>
            </div>
          </Empty>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {clubs.map((c) => (
              <ClubPoster key={c.id} club={c} unread={unread[c.id] ?? 0} role={roleIn(c.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
