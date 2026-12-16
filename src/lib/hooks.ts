import { useEffect, useState } from 'react';
import {
  onSnapshot,
  type DocumentReference,
  type Query,
  type DocumentData,
} from 'firebase/firestore';

interface Result<T> {
  data: T;
  loading: boolean;
  error: Error | null;
}

/**
 * Live query. `key` must change whenever the query changes (queries are
 * rebuilt on every render, so they can't be used as effect dependencies).
 * `loading` is derived from the key, so it is true on the very first render
 * after the query changes, never a stale "done".
 */
export function useLiveQuery<T>(q: Query<DocumentData> | null, key: string): Result<T[]> {
  const [state, setState] = useState<{ key: string; data: T[]; error: Error | null }>({ key: '', data: [], error: null });
  useEffect(() => {
    if (!q) return;
    return onSnapshot(
      q,
      (snap) =>
        setState({
          key,
          data: snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }) as T),
          error: null,
        }),
      (error) => setState({ key, data: [], error }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!q) return { data: [], loading: false, error: null };
  const fresh = state.key === key;
  return { data: fresh ? state.data : [], loading: !fresh, error: fresh ? state.error : null };
}

export function useLiveDoc<T>(ref: DocumentReference<DocumentData> | null, key: string): Result<T | null> {
  const [state, setState] = useState<{ key: string; data: T | null; error: Error | null }>({ key: '', data: null, error: null });
  useEffect(() => {
    if (!ref) return;
    return onSnapshot(
      ref,
      (snap) =>
        setState({
          key,
          data: snap.exists() ? ({ id: snap.id, ...snap.data({ serverTimestamps: 'estimate' }) } as T) : null,
          error: null,
        }),
      (error) => setState({ key, data: null, error }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!ref) return { data: null, loading: false, error: null };
  const fresh = state.key === key;
  return { data: fresh ? state.data : null, loading: !fresh, error: fresh ? state.error : null };
}

/** Re-renders every `ms` so relative times and countdowns stay fresh. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
