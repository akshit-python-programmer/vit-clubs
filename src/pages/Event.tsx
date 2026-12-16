import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { collection, doc, query, where } from 'firebase/firestore';
import QRCode from 'qrcode';
import { ArrowLeft, CalendarPlus, Check, Clock, Download, MapPin, QrCode, Trash2, Users, X } from 'lucide-react';
import { db } from '../firebase';
import { appUrl, isVitEmail } from '../config';
import { useMe } from '../lib/auth';
import { useLiveDoc, useLiveQuery, useNow } from '../lib/hooks';
import { Markdown } from '../lib/markdown';
import { fullDate, timeRange } from '../lib/time';
import {
  cancelRegistration,
  closeCheckin,
  deleteEvent,
  explain,
  markPresent,
  register,
  rotateCheckin,
  unmarkPresent,
} from '../lib/actions';
import type { Attendance, Club, ClubEvent, Registration } from '../lib/types';
import { Button, Empty, Hue, IconButton, Input, Skeleton, Tabs, cx, useToast } from '../components/ui';

export default function EventPage() {
  const { clubId = '', eventId = '' } = useParams();
  const { user, email, name, isStaff } = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(30_000);
  const club = useLiveDoc<Club>(doc(db, 'clubs', clubId), `club:${clubId}`);
  const ev = useLiveDoc<ClubEvent>(doc(db, 'clubs', clubId, 'events', eventId), `ev:${eventId}`);
  const myReg = useLiveQuery<Registration>(
    query(collection(db, 'registrations'), where('eventId', '==', eventId), where('email', '==', email)),
    `myreg:${eventId}`,
  );
  const myAtt = useLiveQuery<Attendance>(
    query(collection(db, 'attendance'), where('eventId', '==', eventId), where('email', '==', email)),
    `myatt:${eventId}`,
  );
  const [busy, setBusy] = useState(false);
  const staff = isStaff(clubId);

  if (ev.loading || club.loading)
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <Skeleton className="h-72 rounded-[26px]" />
      </div>
    );
  if (!ev.data || !club.data)
    return <Empty icon={<CalendarPlus className="size-6" />} title="Event not found">It may have been cancelled.</Empty>;

  const e = ev.data;
  const c = club.data;
  const registered = myReg.data.length > 0;
  const attended = myAtt.data.length > 0;
  const ended = e.endsAt.toMillis() < now;
  const started = e.startsAt.toMillis() < now;
  const full = e.capacity !== null && e.registered >= e.capacity;

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      toast(msg);
    } catch (err) {
      toast(explain(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const ics = () => {
    const f = (t: Date) => t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const body = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CLIIC//Clubs//EN', 'BEGIN:VEVENT',
      `UID:${e.id}@cliic`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(e.startsAt.toDate())}`, `DTEND:${f(e.endsAt.toDate())}`,
      `SUMMARY:${esc(`${e.title} (${c.name})`)}`, `LOCATION:${esc(e.venue)}`, `DESCRIPTION:${esc(e.about)}`,
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${e.title}.ics` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Hue hue={c.hue}>
      <div className="mx-auto max-w-3xl px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-10">
        <Link to={`/c/${clubId}/board/events`} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> {c.name}
        </Link>

        <article className="mt-4 overflow-hidden rounded-[24px] border border-line bg-surface">
          <div className="poster px-5 pt-6 pb-7 sm:px-7">
            <p className="text-[13px] font-semibold opacity-85">{fullDate(e.startsAt)}</p>
            <h1 className="poster-title mt-2 text-[clamp(38px,10vw,56px)]">{e.title}</h1>
          </div>
          <div className="space-y-2.5 px-5 py-5 sm:px-7">
            <p className="flex items-center gap-2.5 text-[15px]">
              <Clock className="size-4 text-accent" /> {timeRange(e.startsAt, e.endsAt)}
            </p>
            <p className="flex items-center gap-2.5 text-[15px]">
              <MapPin className="size-4 text-accent" /> {e.venue}
            </p>
            <p className="flex items-center gap-2.5 text-[15px]">
              <Users className="size-4 text-accent" />
              {e.registered} registered{e.capacity ? ` of ${e.capacity}` : ''}
            </p>
            {e.about && <Markdown text={e.about} className="pt-3 text-[15px] text-ink/90" />}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-line-strong px-5 py-4 sm:px-7">
            {attended ? (
              <p className="flex items-center gap-2 font-semibold text-ok">
                <Check className="size-5" /> You attended this event
              </p>
            ) : ended ? (
              <p className="font-medium text-faint">{registered ? 'You registered but didn’t check in.' : 'This event has ended.'}</p>
            ) : registered ? (
              <p className="mr-auto flex items-center gap-2 font-semibold text-accent">
                <Check className="size-5" /> You’re registered
              </p>
            ) : (
              <Button busy={busy} disabled={full} onClick={() => run(() => register(clubId, e, user, name), 'You’re registered')}>
                {full ? 'Event is full' : 'Register'}
              </Button>
            )}
            {!ended && (
              <Button variant="secondary" onClick={ics}>
                <CalendarPlus className="size-4" /> Add to calendar
              </Button>
            )}
            {registered && !started && !attended && (
              <button
                disabled={busy}
                onClick={() => run(() => cancelRegistration(clubId, e.id, user), 'Registration cancelled')}
                className="basis-full pt-1 text-left text-[13.5px] text-faint underline-offset-4 hover:text-danger hover:underline"
              >
                Can’t make it? Cancel registration
              </button>
            )}
          </div>
        </article>

        {!attended && started && !ended && (
          <p className="mt-4 rounded-2xl bg-accent-soft px-4 py-3 text-[14px] text-accent">
            At the venue? Scan the QR code on the screen with your phone camera to check in.
          </p>
        )}

        {staff && (
          <StaffPanel
            club={c}
            event={e}
            onDelete={async () => {
              if (!confirm(`Delete “${e.title}”? Registrations and attendance stay in the records.`)) return;
              await run(() => deleteEvent(clubId, e.id), 'Event deleted');
              navigate(`/c/${clubId}/board/events`);
            }}
          />
        )}
      </div>
    </Hue>
  );
}

function StaffPanel({ club, event, onDelete }: { club: Club; event: ClubEvent; onDelete: () => void }) {
  const { email: me } = useMe();
  const toast = useToast();
  const [tab, setTab] = useState<'attendance' | 'registrations'>('attendance');
  const [qr, setQr] = useState(false);
  const [manual, setManual] = useState('');
  const att = useLiveQuery<Attendance>(
    query(collection(db, 'attendance'), where('eventId', '==', event.id), where('clubId', '==', club.id)),
    `att-all:${event.id}`,
  );
  const regs = useLiveQuery<Registration>(
    query(collection(db, 'registrations'), where('eventId', '==', event.id), where('clubId', '==', club.id)),
    `reg-all:${event.id}`,
  );
  const present = new Set(att.data.map((a) => a.email));

  const csv = () => {
    const rows = [['Name', 'Email', 'Registered', 'Attended', 'Check-in method', 'Checked in at']];
    const emails = new Set([...regs.data.map((r) => r.email), ...att.data.map((a) => a.email)]);
    for (const em of emails) {
      const r = regs.data.find((x) => x.email === em);
      const a = att.data.find((x) => x.email === em);
      rows.push([
        a?.name || r?.name || '',
        em,
        r ? 'yes' : 'no',
        a ? 'yes' : 'no',
        a?.method ?? '',
        a?.at ? a.at.toDate().toLocaleString('en-IN') : '',
      ]);
    }
    // Prefix cells that a spreadsheet would treat as formulas.
    const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const text = rows.map((r) => r.map(cell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `${event.title} attendance.csv` }).click();
    URL.revokeObjectURL(url);
  };

  const mark = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = manual.trim().toLowerCase();
    if (!isVitEmail(em)) return toast('Enter a VIT email address', 'error');
    try {
      const r = regs.data.find((x) => x.email === em);
      await markPresent(club.id, event.id, em, r?.name ?? '', me);
      setManual('');
      toast('Marked present');
    } catch (err) {
      toast(explain(err), 'error');
    }
  };

  return (
    <section className="mt-8 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-[22px] font-bold">Run this event</h2>
        <div className="flex gap-2">
          <Button onClick={() => setQr(true)}>
            <QrCode className="size-4" /> Start check-in
          </Button>
          <IconButton label="Delete event" onClick={onDelete} className="hover:text-danger">
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-[18px] border border-line bg-surface p-4">
          <p className="display text-[30px] font-extrabold tabular-nums">{att.data.length}</p>
          <p className="text-[13px] text-muted">checked in</p>
        </div>
        <div className="rounded-[18px] border border-line bg-surface p-4">
          <p className="display text-[30px] font-extrabold tabular-nums">{regs.data.length}</p>
          <p className="text-[13px] text-muted">registered</p>
        </div>
      </div>

      <form onSubmit={mark} className="mt-4 flex gap-2">
        <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Mark someone present by email" aria-label="Email to mark present" />
        <Button type="submit" variant="secondary" disabled={!manual.trim()}>
          Mark
        </Button>
      </form>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'attendance', label: 'Checked in', count: att.data.length },
            { value: 'registrations', label: 'Registered', count: regs.data.length },
          ]}
        />
        <Button variant="ghost" size="sm" onClick={csv}>
          <Download className="size-4" /> CSV
        </Button>
      </div>

      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
        {(tab === 'attendance' ? att.data : regs.data).map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-semibold">{p.name || p.email.split('@')[0]}</p>
              <p className="truncate text-[12.5px] text-faint">{p.email}</p>
            </div>
            {tab === 'attendance' ? (
              <div className="flex shrink-0 items-center gap-1">
                <span className="text-[12px] font-medium text-faint">{(p as Attendance).method === 'qr' ? 'QR' : 'Manual'}</span>
                <IconButton
                  label="Undo check-in"
                  className="size-8 hover:text-danger"
                  onClick={() => unmarkPresent(event.id, p.email).catch((e) => toast(explain(e), 'error'))}
                >
                  <X className="size-4" />
                </IconButton>
              </div>
            ) : present.has(p.email) ? (
              <span className="shrink-0 text-[12.5px] font-semibold text-ok">Checked in</span>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => markPresent(club.id, event.id, p.email, p.name, me).catch((e) => toast(explain(e), 'error'))}>
                Mark present
              </Button>
            )}
          </li>
        ))}
        {(tab === 'attendance' ? att.data : regs.data).length === 0 && (
          <li className="px-5 py-6 text-center text-[14px] text-faint">
            {tab === 'attendance' ? 'No one has checked in yet.' : 'No registrations yet.'}
          </li>
        )}
      </ul>

      {qr && <CheckinScreen club={club} event={event} count={att.data.length} onClose={() => setQr(false)} />}
    </section>
  );
}

const ROTATE_MS = 20_000;

/**
 * Full-screen QR for a projector. A fresh random token every 20 seconds;
 * the rules accept only the current or previous one, so a forwarded photo
 * of the screen stops working within a minute.
 */
function CheckinScreen({ club, event, count, onClose }: { club: Club; event: ClubEvent; count: number; onClose: () => void }) {
  const toast = useToast();
  const [svg, setSvg] = useState('');
  const [left, setLeft] = useState(ROTATE_MS);
  const token = useRef('');
  const next = useRef(0);

  useEffect(() => {
    let alive = true;
    const rotate = async () => {
      try {
        token.current = await rotateCheckin(club.id, event.id, token.current);
        const url = appUrl(`/checkin/${club.id}/${event.id}?t=${token.current}`);
        const s = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#15121f', light: '#ffffff' } });
        if (alive) setSvg(s);
        next.current = Date.now() + ROTATE_MS;
      } catch (e) {
        toast(explain(e), 'error');
      }
    };
    rotate();
    const rot = setInterval(rotate, ROTATE_MS);
    const tick = setInterval(() => setLeft(Math.max(0, next.current - Date.now())), 250);
    return () => {
      alive = false;
      clearInterval(rot);
      clearInterval(tick);
      closeCheckin(club.id, event.id).catch(() => {});
    };
  }, [club.id, event.id, toast]);

  const r = 20;
  const circ = 2 * Math.PI * r;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg px-6 text-center" role="dialog" aria-modal="true" aria-label="Check-in QR code">
      <button
        onClick={onClose}
        className="absolute top-[max(16px,env(safe-area-inset-top))] right-4 flex h-11 items-center gap-2 rounded-full bg-raised px-4 text-[14px] font-semibold"
      >
        <X className="size-4" /> Stop check-in
      </button>
      <p className="text-[15px] font-semibold text-accent">{club.name}</p>
      <h2 className="display mt-1 max-w-2xl text-[clamp(28px,5vw,48px)] font-extrabold">{event.title}</h2>
      <p className="mt-2 text-[16px] text-muted">Scan with your phone camera to check in</p>
      <div className="mt-8 rounded-[28px] bg-white p-4 shadow-[0_0_0_10px_var(--accent-soft)]">
        {svg ? (
          // The SVG is generated locally by the qrcode library from our own URL, not from user input.
          <div className="size-[min(68vw,52vh)] [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className="size-[min(68vw,52vh)]" />
        )}
      </div>
      <div className="mt-8 flex items-center gap-8">
        <div className="flex items-center gap-3">
          <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden className="-rotate-90">
            <circle cx="24" cy="24" r={r} fill="none" stroke="var(--line-strong)" strokeWidth="4" />
            <circle
              cx="24" cy="24" r={r} fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round"
              strokeDasharray={circ} strokeDashoffset={circ * (1 - left / ROTATE_MS)}
              style={{ transition: 'stroke-dashoffset 250ms linear' }}
            />
          </svg>
          <span className="text-left text-[14px] text-muted">
            New code in
            <br />
            <span className="font-semibold text-ink tabular-nums">{Math.ceil(left / 1000)}s</span>
          </span>
        </div>
        <div className="text-left">
          <p className={cx('display text-[40px] leading-none font-extrabold tabular-nums')}>{count}</p>
          <p className="text-[14px] text-muted">checked in</p>
        </div>
      </div>
    </div>
  );
}
