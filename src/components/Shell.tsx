import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { Compass, LayoutGrid, Shield, UserRound } from 'lucide-react';
import { useEffect, useMemo, type ReactNode } from 'react';
import { collection, getDocs, documentId, query, where } from 'firebase/firestore';
import { useState } from 'react';
import { APP_NAME } from '../config';
import { db } from '../firebase';
import { useAuth } from '../lib/auth';
import { signOut } from '../lib/actions';
import type { Club } from '../lib/types';
import { Button, cx } from './ui';

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx('display font-extrabold tracking-[-0.04em]', className)}>
      {APP_NAME}
      <span className="text-accent">.</span>
    </span>
  );
}

/** Clubs the signed-in user belongs to, in membership order. */
export function useMyClubs() {
  const { memberships } = useAuth();
  const ids = useMemo(() => memberships.map((m) => m.clubId).sort(), [memberships]);
  const key = ids.join(',');
  const [clubs, setClubs] = useState<Club[] | null>(null);
  useEffect(() => {
    if (!ids.length) return setClubs([]);
    let live = true;
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
    Promise.all(chunks.map((c) => getDocs(query(collection(db, 'clubs'), where(documentId(), 'in', c)))))
      .then((snaps) => {
        if (!live) return;
        const list = snaps.flatMap((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }) as Club));
        setClubs(list.sort((a, b) => a.name.localeCompare(b.name)));
      })
      .catch(() => live && setClubs([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return clubs;
}

const nav = [
  { to: '/', label: 'Clubs', icon: LayoutGrid, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/me', label: 'Profile', icon: UserRound },
];

export function AppShell() {
  const { isAdmin } = useAuth();
  const clubs = useMyClubs();
  const items = isAdmin ? [...nav, { to: '/admin', label: 'Admin', icon: Shield }] : nav;
  useEffect(() => localStorage.removeItem(NEXT_KEY), []);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line bg-bg px-4 py-6 lg:flex">
        <Link to="/" className="px-3">
          <Wordmark className="text-[30px]" />
        </Link>
        <nav className="mt-8 space-y-0.5" aria-label="Main">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cx(
                  'flex h-10 items-center gap-3 rounded-xl px-3 text-[14.5px] font-medium transition-colors',
                  isActive ? 'bg-raised text-ink' : 'text-muted hover:text-ink',
                )
              }
            >
              <n.icon className="size-[18px]" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </nav>
        {!!clubs?.length && (
          <>
            <p className="mt-8 mb-2 px-3 text-[12.5px] font-medium text-faint">Your clubs</p>
            <nav className="no-scrollbar -mx-1 flex-1 space-y-0.5 overflow-y-auto px-1" aria-label="Your clubs">
              {clubs.map((c) => (
                <NavLink
                  key={c.id}
                  to={`/c/${c.id}`}
                  className={({ isActive }) =>
                    cx(
                      'flex h-10 items-center gap-3 rounded-xl px-2 text-[14px] transition-colors',
                      isActive ? 'bg-raised text-ink' : 'text-muted hover:text-ink',
                    )
                  }
                >
                  <span
                    style={{ ['--h' as string]: c.hue }}
                    className="poster flex size-7 shrink-0 items-center justify-center rounded-lg text-[14px]"
                    aria-hidden
                  >
                    {c.emoji}
                  </span>
                  <span className="truncate">{c.name}</span>
                </NavLink>
              ))}
            </nav>
          </>
        )}
      </aside>

      <main className="pb-nav lg:pl-[264px]">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="glass fixed inset-x-0 bottom-0 z-30 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto flex max-w-md justify-around px-2">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cx(
                  'flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11.5px] font-medium transition-colors',
                  isActive ? 'text-ink' : 'text-faint',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cx(
                      'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                      isActive && 'bg-accent-soft text-accent',
                    )}
                  >
                    <n.icon className="size-[19px]" aria-hidden />
                  </span>
                  {n.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Wordmark className="animate-pulse text-[34px]" />
    </div>
  );
}

const NEXT_KEY = 'quad.next';
/** Where to go after signing in. Pure (safe to call while rendering); AppShell clears it. */
export const takeNext = () => {
  const n = localStorage.getItem(NEXT_KEY);
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/';
};

/** Signed in with a VIT email and has a profile; otherwise sends them where they need to go. */
export function RequireProfile({ children }: { children: ReactNode }) {
  const { user, profile, loading, blocked, email } = useAuth();
  const loc = useLocation();
  if (loading) return <Splash />;
  if (!user) {
    localStorage.setItem(NEXT_KEY, loc.pathname + loc.search);
    return <Navigate to="/login" replace />;
  }
  if (blocked)
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
        <Wordmark className="text-[34px]" />
        <h1 className="display mt-8 text-[26px] font-bold">This account can’t use {APP_NAME}</h1>
        <p className="mt-2 text-muted">
          You’re signed in as {email || 'an account without an email'}. Only VIT email addresses can sign in.
        </p>
        <Button className="mt-6" onClick={() => signOut()}>
          Sign out
        </Button>
      </div>
    );
  if (!profile) {
    if (loc.pathname !== '/welcome') localStorage.setItem(NEXT_KEY, loc.pathname + loc.search);
    return <Navigate to="/welcome" replace />;
  }
  return <>{children}</>;
}
