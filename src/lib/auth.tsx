import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getIdTokenResult, onIdTokenChanged, type User } from 'firebase/auth';
import { collection, doc, query, where } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isVitEmail, SUPER_ADMIN_EMAIL } from '../config';
import { useLiveDoc, useLiveQuery } from './hooks';
import { claimMemberships } from './actions';
import type { Membership, Profile } from './types';

interface AuthState {
  user: User | null;
  email: string;
  profile: Profile | null;
  memberships: Membership[];
  isAdmin: boolean;
  /** true until we know who the user is and have their profile */
  loading: boolean;
  /** signed in, but not with a verified VIT address */
  blocked: boolean;
  roleIn: (clubId: string) => Membership['role'] | null;
  isStaff: (clubId: string) => boolean;
  isLead: (clubId: string) => boolean;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<{ user: User | null; google: boolean } | null>(null);

  useEffect(() => {
    let version = 0;
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const request = ++version;
      const token = user ? await getIdTokenResult(user).catch(() => null) : null;
      if (request === version) setSession({ user, google: token?.signInProvider === 'google.com' });
    });
    return () => {
      version++;
      unsubscribe();
    };
  }, []);

  const user = session?.user ?? null;
  const authReady = session !== null;

  const email = user?.email?.toLowerCase() ?? '';
  const isAdmin = !!(session?.google && user?.emailVerified && email === SUPER_ADMIN_EMAIL);
  const blocked = !!user && (!session?.google || !user.emailVerified || (!isVitEmail(email) && !isAdmin));
  const active = !!user && !blocked;

  const profile = useLiveDoc<Profile>(active ? doc(db, 'users', user!.uid) : null, `p:${active && user!.uid}`);
  const memberships = useLiveQuery<Membership>(
    active ? query(collection(db, 'memberships'), where('email', '==', email)) : null,
    `m:${active && email}`,
  );

  // Once we know the person's name, attach it to memberships leads created by email.
  const claimed = useRef('');
  useEffect(() => {
    const name = profile.data?.name;
    if (!active || !name || memberships.loading) return;
    const sig = `${name}:${memberships.data.map((m) => m.id + m.uid + m.name).join()}`;
    if (claimed.current === sig) return;
    claimed.current = sig;
    claimMemberships(memberships.data, user!.uid, name).catch(() => {});
  }, [active, profile.data?.name, memberships.data, memberships.loading, user]);

  const value = useMemo<AuthState>(() => {
    const roleIn = (clubId: string) => memberships.data.find((m) => m.clubId === clubId)?.role ?? null;
    return {
      user,
      email,
      profile: profile.data,
      memberships: memberships.data,
      isAdmin,
      loading: !authReady || (active && (profile.loading || memberships.loading)),
      blocked,
      roleIn,
      isStaff: (c) => isAdmin || ['core', 'lead', 'faculty'].includes(roleIn(c) ?? ''),
      isLead: (c) => isAdmin || ['lead', 'faculty'].includes(roleIn(c) ?? ''),
    };
  }, [user, email, profile.data, profile.loading, memberships.data, memberships.loading, isAdmin, authReady, active, blocked]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/** For pages behind RequireProfile: user and profile are guaranteed. */
export function useMe() {
  const a = useAuth();
  return { ...a, user: a.user!, profile: a.profile!, name: a.profile?.name ?? '' };
}
