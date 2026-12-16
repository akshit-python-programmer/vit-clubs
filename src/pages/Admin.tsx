import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { collection, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useMe } from '../lib/auth';
import { useLiveQuery } from '../lib/hooks';
import { addMembers, createClub, explain } from '../lib/actions';
import { isVitEmail } from '../config';
import type { Club } from '../lib/types';
import { Button, Field, Input, Textarea, useToast } from '../components/ui';

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export default function Admin() {
  const { isAdmin, email } = useMe();
  const toast = useToast();
  const clubs = useLiveQuery<Club>(query(collection(db, 'clubs'), orderBy('name')), 'admin-clubs');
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
      });
      if (f.lead) await addMembers(id, [f.lead.trim().toLowerCase()], 'lead', email);
      toast(`${f.name} created`);
      setF({ name: '', short: '', emoji: '✨', hue: 260, category: '', tagline: '', about: '', lead: '' });
    } catch (err) {
      toast(explain(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 lg:px-10 lg:pt-12">
      <h1 className="display text-[34px] font-bold sm:text-[44px]">Admin</h1>
      <p className="mt-2 text-muted">Create clubs and appoint their first lead. Leads manage everything else from the club’s Manage tab.</p>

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

      <h2 className="mt-10 mb-3 text-[15px] font-semibold text-muted">All clubs ({clubs.data.length})</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
        {clubs.data.map((c) => (
          <li key={c.id}>
            <Link to={`/c/${c.id}/manage`} className="flex items-center gap-3 px-4 py-3 hover:bg-raised sm:px-5">
              <span style={{ ['--h' as string]: c.hue }} className="poster flex size-9 items-center justify-center rounded-xl" aria-hidden>
                {c.emoji}
              </span>
              <span className="flex-1 truncate font-medium">{c.name}</span>
              <span className="text-[13px] text-faint">Manage</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
