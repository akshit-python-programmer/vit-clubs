import { useEffect, useState } from 'react';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { Link } from 'react-router';
import { LogOut, Moon, PenLine, Sun, SunMoon } from 'lucide-react';
import { useMe } from '../lib/auth';
import { explain, saveProfile, signOut } from '../lib/actions';
import { ROLE_LABEL } from '../config';
import type { Club } from '../lib/types';
import { useMyClubs } from '../components/Shell';
import { BadgePin } from '../components/BadgePin';
import { Avatar, Button, Field, Input, Sheet, Skeleton, cx, useToast } from '../components/ui';
import { useClubBadges } from '../lib/clubData';
import { applyTheme, type Theme } from '../lib/theme';

export default function Profile() {
  const { profile, email, user, roleIn } = useMe();
  const clubs = useMyClubs();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('quad.theme') as Theme) || 'dark');
  const [attended, setAttended] = useState<number | null>(null);
  useEffect(() => {
    getCountFromServer(query(collection(db, 'attendance'), where('email', '==', email)))
      .then((s) => setAttended(s.data().count))
      .catch(() => {});
  }, [email]);

  useEffect(() => {
    localStorage.setItem('quad.theme', theme);
    applyTheme(theme);
  }, [theme]);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 lg:px-10 lg:pt-12">
      <div className="flex items-center gap-4">
        <Avatar name={profile.name} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="display truncate text-[28px] font-bold">{profile.name}</h1>
          <p className="truncate text-[14px] text-muted">{email}</p>
          {profile.regNo && <p className="text-[13px] text-faint">{profile.regNo}</p>}
        </div>
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
          <PenLine className="size-4" /> Edit
        </Button>
      </div>

      {clubs && (
        <p className="mt-6 text-[15px] text-muted">
          In <span className="font-semibold text-ink">{clubs.length}</span> {clubs.length === 1 ? 'club' : 'clubs'}, checked in to{' '}
          <span className="font-semibold text-ink">{attended ?? '…'}</span> {attended === 1 ? 'event' : 'events'}.
        </p>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-[15px] font-semibold text-muted">Badges</h2>
        {clubs === null ? (
          <Skeleton className="h-32" />
        ) : clubs.length === 0 ? (
          <p className="text-[14px] text-faint">Join a club to start earning badges.</p>
        ) : (
          <div className="space-y-3">
            {clubs.map((c) => (
              <ClubBadges key={c.id} club={c} role={ROLE_LABEL[roleIn(c.id) ?? 'member']} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-[15px] font-semibold text-muted">Appearance</h2>
        <div className="inline-flex rounded-full border border-line-strong bg-surface p-1" role="radiogroup" aria-label="Theme">
          {(
            [
              ['dark', 'Dark', Moon],
              ['light', 'Light', Sun],
              ['system', 'Match device', SunMoon],
            ] as const
          ).map(([v, l, Icon]) => (
            <button
              key={v}
              role="radio"
              aria-checked={theme === v}
              onClick={() => setTheme(v)}
              className={cx(
                'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium transition-colors',
                theme === v ? 'bg-ink text-bg' : 'text-muted hover:text-ink',
              )}
            >
              <Icon className="size-4" /> {l}
            </button>
          ))}
        </div>
      </section>

      <Button variant="danger" className="mt-10 -ml-3" onClick={() => signOut()}>
        <LogOut className="size-4" /> Sign out
      </Button>

      <EditProfile
        open={editing}
        onClose={() => setEditing(false)}
        initial={profile}
        onSave={async (name, regNo) => {
          try {
            await saveProfile(user, name, regNo, false);
            toast('Profile updated');
            setEditing(false);
          } catch (e) {
            toast(explain(e), 'error');
          }
        }}
      />
    </div>
  );
}

function ClubBadges({ club, role }: { club: Club; role: string }) {
  const { results, awards, loading } = useClubBadges(club);
  const earned = results.filter((r) => r.earned);
  if (!loading && !earned.length && !awards.length)
    return (
      <Link
        to={`/c/${club.id}/board/badges`}
        style={{ ['--h' as string]: club.hue }}
        className="hue flex items-center justify-between gap-4 rounded-2xl px-4 py-2.5 transition-colors hover:bg-raised"
      >
        <span className="truncate text-[14px] text-muted">{club.name}</span>
        <span className="shrink-0 text-[12.5px] text-faint">No badges yet</span>
      </Link>
    );
  return (
    <Link
      to={`/c/${club.id}/board/badges`}
      style={{ ['--h' as string]: club.hue }}
      className="hue flex items-center gap-4 rounded-[20px] border border-line bg-surface p-4 transition-colors hover:bg-raised"
    >
      <div className="w-28 shrink-0 sm:w-36">
        <p className="truncate text-[14.5px] font-semibold">{club.name}</p>
        <p className="text-[12.5px] text-faint">{role}</p>
        <p className="mt-1 text-[12.5px] font-semibold text-accent">
          {loading ? '…' : `${earned.length + awards.length} earned`}
        </p>
      </div>
      <div className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto py-1">
        {awards.map((a) => (
          <BadgePin key={a.id} shape="star" icon={a.icon} hue={club.hue} earned gold size={48} />
        ))}
        {earned.map((r) => (
          <BadgePin key={r.badge.id} shape={r.badge.shape} icon={r.badge.icon} hue={club.hue} earned size={48} />
        ))}
      </div>
    </Link>
  );
}

function EditProfile({
  open,
  onClose,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial: { name: string; regNo: string };
  onSave: (name: string, regNo: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial.name);
  const [regNo, setRegNo] = useState(initial.regNo);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title="Edit profile">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onSave(name, regNo);
          setBusy(false);
        }}
      >
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </Field>
        <Field label="Registration number">
          <Input value={regNo} onChange={(e) => setRegNo(e.target.value)} maxLength={16} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy} disabled={!name.trim()}>
            Save
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
