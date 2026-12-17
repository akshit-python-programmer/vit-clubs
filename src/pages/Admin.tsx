import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { collection, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useMe } from '../lib/auth';
import { useLiveQuery } from '../lib/hooks';
import { appointClubLead, createClub, explain } from '../lib/actions';
import { isVitEmail } from '../config';
import type { Club, Membership, Profile } from '../lib/types';
import { Button, Field, Input, Textarea, useToast } from '../components/ui';

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export default function Admin() {
  const { isAdmin, email } = useMe();
  const toast = useToast();
  const clubs = useLiveQuery<Club>(isAdmin ? query(collection(db, 'clubs'), orderBy('name')) : null, 'admin-clubs');
  const users = useLiveQuery<Profile & { id: string }>(isAdmin ? collection(db, 'users') : null, 'admin-users');
  const roster = useLiveQuery<Membership>(isAdmin ? collection(db, 'memberships') : null, 'admin-roster');
  const [search, setSearch] = useState('');
  const [selectedEmail, setSelectedEmail] = useState('');
  const [selectedClub, setSelectedClub] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [f, setF] = useState({ name: '', short: '', emoji: '✨', hue: 260, category: '', tagline: '', about: '', lead: '' });
  const [busy, setBusy] = useState(false);

  if (!isAdmin) return <Navigate to="/" replace />;

  const id = slug(f.short || f.name);
  const ok = f.name.trim().length >= 2 && f.short.trim() && f.category.trim() && id && (!f.lead || isVitEmail(f.lead));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clubs.data.some((c) => c.id === id)) return toast('A club with that short name already exists', 'error');
    setBusy(true);
    try {
      await createClub(id, {
        name: f.name.trim(),
        short: f.short.trim(),
        emoji: f.emoji.trim() || '✨',
        hue: Math.round(f.hue) % 360,
        category: f.category.trim(),
        tagline: f.tagline.trim(),
        about: f.about.trim(),
      }, f.lead ? { email: f.lead.trim().toLowerCase(), by: email } : undefined);
      toast(`${f.name} created`);
      setF({ name: '', short: '', emoji: '✨', hue: 260, category: '', tagline: '', about: '', lead: '' });
    } catch (err) {
      toast(explain(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  async function assign(e: React.FormEvent) {
    e.preventDefault();
    setAssigning(true);
    try {
      await appointClubLead(selectedClub, selectedEmail.trim().toLowerCase(), email);
      toast('Club admin appointed');
    } catch (err) {
      toast(explain(err), 'error');
    } finally {
      setAssigning(false);
    }
  }

  const counts = new Map<string, number>();
  for (const m of roster.data) counts.set(m.clubId, (counts.get(m.clubId) ?? 0) + 1);
  const term = search.trim().toLowerCase();
  const visible = users.data
    .filter((p) => [p.name, p.email, p.regNo].some((value) => value?.toLowerCase().includes(term)))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 lg:px-10 lg:pt-12">
      <h1 className="display text-[34px] font-bold sm:text-[44px]">Admin</h1>
      <nav aria-label="Admin sections" className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-accent">
        <a href="#directory">User directory</a><a href="#clubs">Clubs and join codes</a><a href="#new-club">Create club</a>
      </nav>

      <dl className="my-8 grid grid-cols-3 divide-x divide-line border-y border-line py-4">
        {([['User profiles', users], ['Clubs', clubs], ['Memberships', roster]] as const).map(([name, result]) => (
          <div key={name} className="px-3 sm:px-5">
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="display mt-1 text-3xl font-bold tabular-nums">{result.error ? 'Unavailable' : result.loading ? '…' : result.data.length}</dd>
          </div>
        ))}
      </dl>

      <section id="directory" className="scroll-mt-6">
        <h2 className="display text-2xl font-bold">User directory</h2>
        <p className="mt-1 text-sm text-muted">Lists users who have completed their CLIIC profile.</p>
        <div className="my-4 max-w-md">
          <Field label="Search profiles"><Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or registration number" /></Field>
        </div>
        <div className="max-h-80 overflow-auto border-y border-line">
          <ul className="divide-y divide-line">
            {visible.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0"><p className="font-semibold">{p.name}</p><p className="break-all text-sm text-muted">{p.email}{p.regNo && ' · ' + p.regNo}</p></div>
                {isVitEmail(p.email) && <a href="#appoint" className="text-sm font-semibold text-accent" onClick={() => setSelectedEmail(p.email)}>Choose for club admin</a>}
              </li>
            ))}
          </ul>
          {visible.length === 0 && <p className="py-4 text-sm text-muted" role="status">{users.error ? 'Couldn’t load profiles.' : users.loading ? 'Loading profiles…' : 'No matching profiles.'}</p>}
        </div>
        <form id="appoint" onSubmit={assign} className="mt-5 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Student email"><Input type="email" required value={selectedEmail} onChange={(e) => setSelectedEmail(e.target.value)} /></Field>
          <Field label="Club">
            <select required value={selectedClub} onChange={(e) => setSelectedClub(e.target.value)} className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-ink">
              <option value="">Choose club</option>
              {clubs.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Button type="submit" busy={assigning} disabled={!isVitEmail(selectedEmail) || !selectedClub}>Appoint club admin</Button>
        </form>
      </section>

      <h2 id="new-club" className="display mt-10 scroll-mt-6 text-2xl font-bold">Create a club</h2>
      <form onSubmit={submit} className="mt-8 grid gap-6 rounded-[24px] border border-line bg-surface p-5 sm:grid-cols-[1fr_180px] sm:p-6">
        <div className="space-y-4">
          <Field label="Club name">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} placeholder="Robotics Guild" />
          </Field>
          <div className="grid grid-cols-[1fr_88px] gap-3">
            <Field label="Short name" hint={id ? `Address: /c/${id}` : 'Shown on the club poster'}>
              <Input value={f.short} onChange={(e) => setF({ ...f, short: e.target.value })} maxLength={24} placeholder="Robotics" />
            </Field>
            <Field label="Emoji">
              <Input value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} maxLength={8} className="text-center text-[20px]" />
            </Field>
          </div>
          <Field label="Category">
            <Input value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} maxLength={30} placeholder="Technical, Cultural, Sports…" />
          </Field>
          <Field label="Tagline">
            <Input value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} maxLength={120} />
          </Field>
          <Field label="About">
            <Textarea value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} maxLength={1500} />
          </Field>
          <Field label="First lead’s email" hint="Optional. They can add the rest of the team.">
            <Input value={f.lead} onChange={(e) => setF({ ...f, lead: e.target.value })} placeholder="lead.name2023@vitstudent.ac.in" />
          </Field>
          <Field label="Colour">
            <input
              type="range"
              min={0}
              max={359}
              value={f.hue}
              onChange={(e) => setF({ ...f, hue: Number(e.target.value) })}
              className="h-3 w-full cursor-pointer appearance-none rounded-full"
              style={{ background: 'linear-gradient(90deg in oklch longer hue, oklch(0.7 0.17 0), oklch(0.7 0.17 359))' }}
              aria-label="Club colour"
            />
          </Field>
          <Button type="submit" busy={busy} disabled={!ok}>
            Create club
          </Button>
        </div>
        <div style={{ ['--h' as string]: f.hue }} className="poster flex aspect-[4/5] flex-col justify-between self-start rounded-[22px] p-4" aria-hidden>
          <span className="text-[26px]">{f.emoji}</span>
          <span className="poster-title text-[34px]">{f.short || 'Preview'}</span>
        </div>
      </form>

      <h2 id="clubs" className="display mt-10 mb-3 scroll-mt-6 text-2xl font-bold">Clubs and join codes</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
        {clubs.data.map((c) => (
          <li key={c.id}>
            <Link to={`/c/${c.id}/manage`} className="flex items-center gap-3 px-4 py-3 hover:bg-raised sm:px-5">
              <span style={{ ['--h' as string]: c.hue }} className="poster flex size-9 items-center justify-center rounded-xl" aria-hidden>
                {c.emoji}
              </span>
              <span className="flex-1 truncate font-medium">{c.name}</span>
              <span className="text-[13px] text-muted">{roster.loading || roster.error ? "—" : counts.get(c.id) ?? 0} memberships</span>
              <span className="text-[13px] font-semibold text-accent">Manage</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
