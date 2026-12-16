import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, getDoc, query, where } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isVitEmail } from '../config';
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setAuthReady(true);
      }),
    [],
  );

  const email = user?.email?.toLowerCase() ?? '';
  const blocked = !!user && (!user.emailVerified || !isVitEmail(email));
  const active = !!user && !blocked;

  const profile = useLiveDoc<Profile>(active ? doc(db, 'users', user!.uid) : null, `p:${active && user!.uid}`);
  const memberships = useLiveQuery<Membership>(
    active ? query(collection(db, 'memberships'), where('email', '==', email)) : null,
    `m:${active && email}`,
  );

  useEffect(() => {
    if (!active) return setIsAdmin(false);
    getDoc(doc(db, 'admins', email))
      .then((s) => setIsAdmin(s.exists()))
      .catch(() => setIsAdmin(false));
  }, [active, email]);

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
