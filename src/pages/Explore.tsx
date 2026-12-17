import { BASE_PATH } from '../config';
import { Link } from 'react-router';
import { collection, orderBy, query } from 'firebase/firestore';
import { Check } from 'lucide-react';
import { db } from '../firebase';
import { useMe } from '../lib/auth';
import { useLiveQuery } from '../lib/hooks';
import type { Club } from '../lib/types';
import { JoinCode } from '../components/JoinCode';
import { Skeleton } from '../components/ui';

export default function Explore() {
  const { roleIn } = useMe();
  const clubs = useLiveQuery<Club>(query(collection(db, 'clubs'), orderBy('name')), 'all-clubs');
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 lg:px-10 lg:pt-12">
      <h1 className="display text-[34px] font-bold sm:text-[44px]">Explore clubs</h1>
      <p className="mt-2 text-muted">Every club’s notices and events are open to all of VIT. Announcements are for members.</p>
      <div className="mt-6">
        <JoinCode />
      </div>
      <ul className="mt-8 divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
        {clubs.loading
          ? [0, 1, 2].map((i) => (
              <li key={i} className="p-4">
                <Skeleton className="h-12" />
              </li>
            ))
          : clubs.data.map((c) => (
              <li key={c.id}>
                <Link to={`/c/${c.id}${roleIn(c.id) ? '' : '/board'}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-raised sm:px-5">
                  <span
                    style={{ ['--h' as string]: c.hue }}
                    className="poster flex size-12 shrink-0 items-center justify-center rounded-2xl text-[22px]"
                    aria-hidden
                  >
                    {c.id === 'iic' ? <img src={BASE_PATH + '/brand/iic.png'} alt="" className="w-11 rounded-sm bg-white p-1" /> : c.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{c.name}</p>
                    <p className="truncate text-[13px] text-muted">{c.tagline || c.category}</p>
                  </div>
                  {roleIn(c.id) && (
                    <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-ok">
                      <Check className="size-3.5" /> Joined
                    </span>
                  )}
                </Link>
              </li>
            ))}
      </ul>
    </div>
  );
}
