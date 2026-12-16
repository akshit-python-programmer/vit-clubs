import { Link } from 'react-router';
import { Check, MapPin, Radio, Ticket } from 'lucide-react';
import type { ClubEvent } from '../lib/types';
import { day, month, timeRange, weekday } from '../lib/time';
import { cx } from './ui';

export type TicketStatus = 'registered' | 'attended' | 'missed' | null;

/** An event as a ticket: the stub holds the date, the body holds the details. */
export function EventTicket({
  event,
  clubId,
  clubName,
  hue,
  status,
  compact,
}: {
  event: ClubEvent;
  clubId: string;
  clubName?: string;
  hue: number;
  status?: TicketStatus;
  compact?: boolean;
}) {
  const left = event.capacity ? Math.max(0, event.capacity - event.registered) : null;
  const t = Date.now();
  const live = event.startsAt.toMillis() <= t && t < event.endsAt.toMillis();
  return (
    <Link
      to={`/c/${clubId}/e/${event.id}`}
      style={{ ['--h' as string]: hue }}
      className={cx(
        'hue ticket group flex min-h-[112px] items-stretch bg-surface transition-colors hover:bg-raised',
        'rounded-[18px] border border-line',
        compact ? 'w-[300px] shrink-0' : 'w-full',
      )}
    >
      <div className="flex w-[76px] shrink-0 flex-col items-center justify-center bg-accent-soft text-accent">
        <span className="text-[12px] font-medium">{weekday(event.startsAt)}</span>
        <span className="display text-[34px] leading-none font-extrabold">{day(event.startsAt)}</span>
        <span className="text-[12px] font-medium">{month(event.startsAt)}</span>
      </div>
      <div className="ticket-perf w-px shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-3">
        {clubName && <span className="truncate text-[12.5px] font-semibold text-accent">{clubName}</span>}
        <span className="display line-clamp-2 text-[17px] font-bold">{event.title}</span>
        <span className="text-[13px] text-muted">{timeRange(event.startsAt, event.endsAt)}</span>
        <span className="flex items-center gap-1 truncate text-[13px] text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{event.venue}</span>
        </span>
        {(status || left !== null || live) && (
          <span className="mt-1 flex items-center gap-3 text-[12.5px] font-semibold">
            {live && status !== 'attended' && (
              <span className="flex items-center gap-1 text-accent">
                <Radio className="size-3.5 animate-pulse" /> Happening now
              </span>
            )}
            {status === 'attended' && (
              <span className="flex items-center gap-1 text-ok">
                <Check className="size-3.5" /> Attended
              </span>
            )}
            {status === 'missed' && <span className="text-faint">Missed</span>}
            {status === 'registered' && !live && (
              <span className="flex items-center gap-1 text-accent">
                <Ticket className="size-3.5" /> You’re registered
              </span>
            )}
            {!status && left !== null && (
              <span className={left === 0 ? 'text-danger' : 'text-faint'}>
                {left === 0 ? 'Full' : `${left} spots left`}
              </span>
            )}
          </span>
        )}
      </div>
    </Link>
  );
}
