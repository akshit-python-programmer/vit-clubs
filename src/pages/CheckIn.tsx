import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { doc } from 'firebase/firestore';
import { Check, TimerOff } from 'lucide-react';
import { db } from '../firebase';
import { useMe } from '../lib/auth';
import { useLiveDoc } from '../lib/hooks';
import { checkIn } from '../lib/actions';
import type { Club, ClubEvent } from '../lib/types';
import { Button, Hue, Spinner } from '../components/ui';

type State = 'working' | 'ok' | 'already' | 'expired' | 'error';

export default function CheckIn() {
  const { clubId = '', eventId = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('t') ?? '';
  const { user, name } = useMe();
  const club = useLiveDoc<Club>(doc(db, 'clubs', clubId), `club:${clubId}`);
  const ev = useLiveDoc<ClubEvent>(doc(db, 'clubs', clubId, 'events', eventId), `ev:${eventId}`);
  const [state, setState] = useState<State>('working');

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) return setState('expired');
    checkIn(clubId, eventId, token, user, name)
      .then((r) => setState(r))
      .catch((e) => setState(String(e?.code).includes('permission') ? 'expired' : 'error'));
  }, [clubId, eventId, token, user, name]);

  return (
    <Hue hue={club.data?.hue ?? 292}>
      <div className="mx-auto flex min-h-[80dvh] max-w-sm flex-col items-center justify-center px-6 text-center">
        {state === 'working' ? (
          <>
            <Spinner className="size-8" />
            <p className="mt-4 text-muted">Checking you in…</p>
          </>
        ) : state === 'ok' || state === 'already' ? (
          <>
            <div className="pop flex size-24 items-center justify-center rounded-full bg-accent text-on-accent">
              <Check className="size-12" strokeWidth={3} />
            </div>
            <h1 className="display mt-6 text-[30px] font-bold">{state === 'ok' ? 'You’re checked in' : 'Already checked in'}</h1>
            <p className="mt-2 text-muted">
              {ev.data?.title}
              {club.data && <> with {club.data.name}</>}
            </p>
          </>
        ) : (
          <>
            <div className="flex size-20 items-center justify-center rounded-full bg-raised text-faint">
              <TimerOff className="size-9" />
            </div>
            <h1 className="display mt-6 text-[28px] font-bold">{state === 'expired' ? 'This code has expired' : 'Couldn’t check you in'}</h1>
            <p className="mt-2 text-muted">
              {state === 'expired'
                ? 'Codes change every 20 seconds. Scan the one on screen again.'
                : 'Check your connection and scan again.'}
            </p>
          </>
        )}
        {state !== 'working' && (
          <Link to={club.data ? `/c/${clubId}/board/attendance` : '/'} className="mt-8">
            <Button variant="secondary">{state === 'ok' || state === 'already' ? 'See your attendance' : 'Back to the club'}</Button>
          </Link>
        )}
      </div>
    </Hue>
  );
}
