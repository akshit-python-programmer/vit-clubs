import { useMemo, useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { Copy, KeyRound, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { db } from '../../firebase';
import { AWARD_ICONS, ROLE_LABEL, isVitEmail } from '../../config';
import { useMe } from '../../lib/auth';
import { useLiveQuery } from '../../lib/hooks';
import {
  addMembers,
  createJoinCode,
  deleteJoinCode,
  explain,
  giveAward,
  removeMember,
  setRole,
} from '../../lib/actions';
import type { Club, Membership, Role } from '../../lib/types';
import { BadgePin } from '../../components/BadgePin';
import { Avatar, Button, Field, IconButton, Input, Sheet, Skeleton, Textarea, cx, useToast } from '../../components/ui';

const ROLES: Role[] = ['member', 'core', 'lead', 'faculty'];

export default function Manage({ club }: { club: Club }) {
  const [adding, setAdding] = useState(false);
  const [awarding, setAwarding] = useState<Membership | null>(null);
  const members = useLiveQuery<Membership>(
    query(collection(db, 'memberships'), where('clubId', '==', club.id)),
    `members:${club.id}`,
  );

  return (
    <div className="space-y-8 px-4 pb-8 sm:px-0">
      <JoinCodes club={club} />
      <MemberList
        club={club}
        members={members.data}
        loading={members.loading}
        onAdd={() => setAdding(true)}
        onAward={(m) => setAwarding(m)}
      />
      <AddMembers club={club} open={adding} onClose={() => setAdding(false)} existing={members.data} />
      {awarding && (
        <AwardSheet club={club} member={awarding} onClose={() => setAwarding(null)} />
      )}
    </div>
  );
}

function JoinCodes({ club }: { club: Club }) {
  const { email } = useMe();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const codes = useLiveQuery<{ id: string }>(
    query(collection(db, 'joinCodes'), where('clubId', '==', club.id)),
    `codes:${club.id}`,
  );

  const make = async () => {
    setBusy(true);
    try {
      await createJoinCode(club.id, email);
      toast('Join code created');
    } catch (e) {
      toast(explain(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[20px] border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="display text-[19px] font-bold">Join codes</h2>
          <p className="mt-1 text-[14px] text-muted">
            VIT students with this code can join as members. Delete a code to stop new joins.
          </p>
        </div>
        <KeyRound className="mt-1 size-5 shrink-0 text-accent" aria-hidden />
      </div>
      {codes.error && <p role="alert" className="mt-3 text-sm text-danger">Couldn’t load join codes.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {codes.data.map((c) => (
          <div key={c.id} className="flex items-center gap-1 rounded-full border border-accent-line bg-accent-soft py-1 pr-1 pl-4">
            <span className="font-semibold tracking-[0.14em] text-accent">{c.id}</span>
            <IconButton
              label="Copy code"
              className="size-8"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(c.id);
                  toast('Join code copied');
                } catch {
                  toast('Couldn’t copy the code. You can select and copy it manually.', 'error');
                }
              }}
            >
              <Copy className="size-4" />
            </IconButton>
            <IconButton
              label="Delete code"
              className="size-8 hover:text-danger"
              onClick={async () => {
                if (!confirm(`Delete code ${c.id}? It will stop working immediately.`)) return;
                try {
                  await deleteJoinCode(c.id);
                } catch (e) {
                  toast(explain(e), 'error');
                }
              }}
            >
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={make} busy={busy}>
          <Plus className="size-4" /> New code
        </Button>
      </div>
    </section>
  );
}

function MemberList({
  club,
  members,
  loading,
  onAdd,
  onAward,
}: {
  club: Club;
  members: Membership[];
  loading: boolean;
  onAdd: () => void;
  onAward: (m: Membership) => void;
}) {
  const { email: me } = useMe();
  const toast = useToast();
  const [q, setQ] = useState('');
  const order: Record<Role, number> = { faculty: 0, lead: 1, core: 2, member: 3 };
  const list = useMemo(
    () =>
      members
        .filter((m) => !q || `${m.name} ${m.email}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => order[a.role] - order[b.role] || (a.name || a.email).localeCompare(b.name || b.email)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [members, q],
  );

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="display text-[19px] font-bold">
          Members <span className="font-normal text-faint">{members.length}</span>
        </h2>
        <Button size="sm" onClick={onAdd}>
          <UserPlus className="size-4" /> Add people
        </Button>
      </div>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" className="pl-10" aria-label="Search members" />
      </div>
      {loading ? (
        <Skeleton className="h-48" />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
          {list.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5">
              <Avatar name={m.name || m.email} hue={club.hue} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold">
                  {m.name || <span className="font-normal text-faint">Hasn’t signed in yet</span>}
                </p>
                <p className="truncate text-[12.5px] text-faint">{m.email}</p>
              </div>
              <div className="ml-[46px] flex w-full items-center gap-1 sm:ml-0 sm:w-auto">
              <select
                value={m.role}
                aria-label={`Role for ${m.name || m.email}`}
                onChange={async (e) => {
                  try {
                    await setRole(m.id, e.target.value as Role);
                    toast(`${m.name || m.email} is now ${ROLE_LABEL[e.target.value as Role].toLowerCase()}`);
                  } catch (err) {
                    toast(explain(err), 'error');
                  }
                }}
                className="mr-auto h-9 rounded-full border border-line-strong bg-raised px-3 text-[13px] font-medium text-ink sm:mr-0"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
              <IconButton label={`Give ${m.name || m.email} a badge`} onClick={() => onAward(m)}>
                <BadgeIcon />
              </IconButton>
              {m.email !== me && (
                <IconButton
                  label={`Remove ${m.name || m.email}`}
                  className="hover:text-danger"
                  onClick={async () => {
                    if (!confirm(`Remove ${m.name || m.email} from ${club.name}?`)) return;
                    try {
                      await removeMember(m.id);
                      toast('Removed');
                    } catch (e) {
                      toast(explain(e), 'error');
                    }
                  }}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              )}
              </div>
            </li>
          ))}
          {!list.length && <li className="px-5 py-6 text-center text-[14px] text-faint">No one matches “{q}”.</li>}
        </ul>
      )}
    </section>
  );
}

function BadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="9" r="6" />
      <path d="M8.5 13.9 7 22l5-3 5 3-1.5-8.1" />
    </svg>
  );
}

function AddMembers({
  club,
  open,
  onClose,
  existing,
}: {
  club: Club;
  open: boolean;
  onClose: () => void;
  existing: Membership[];
}) {
  const { email: me } = useMe();
  const toast = useToast();
  const [text, setText] = useState('');
  const [role, setRoleSel] = useState<Role>('member');
  const [busy, setBusy] = useState(false);

  const parsed = useMemo(() => {
    const all = text
      .toLowerCase()
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const unique = [...new Set(all)];
    const have = new Set(existing.map((m) => m.email));
    return {
      ok: unique.filter((e) => isVitEmail(e) && !have.has(e)),
      bad: unique.filter((e) => !isVitEmail(e)),
      dup: unique.filter((e) => have.has(e)),
    };
  }, [text, existing]);

  const submit = async () => {
    setBusy(true);
    try {
      for (let i = 0; i < parsed.ok.length; i += 400) await addMembers(club.id, parsed.ok.slice(i, i + 400), role, me);
      toast(`Added ${parsed.ok.length} ${parsed.ok.length === 1 ? 'person' : 'people'}`);
      setText('');
      onClose();
    } catch (e) {
      toast(explain(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Add people">
      <div className="space-y-4">
        <Field label="VIT emails" hint="Paste a list separated by commas, spaces or new lines. People see the club the next time they sign in.">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={'aarav.k2024@vitstudent.ac.in\nmeera.s2023@vitstudent.ac.in'} />
        </Field>
        <div>
          <p className="mb-2 text-[13.5px] font-medium text-muted">Add as</p>
          <div className="flex flex-wrap gap-1.5">
            {ROLES.map((r) => (
              <button
                key={r}
                onClick={() => setRoleSel(r)}
                className={cx(
                  'h-9 rounded-full border px-3.5 text-[13.5px] font-medium',
                  role === r ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong text-muted',
                )}
              >
                {ROLE_LABEL[r]}
              </button>
            ))}
          </div>
        </div>
        {(parsed.bad.length > 0 || parsed.dup.length > 0) && (
          <div className="space-y-1 text-[13px]">
            {parsed.bad.length > 0 && <p className="text-danger">Not VIT emails, skipped: {parsed.bad.join(', ')}</p>}
            {parsed.dup.length > 0 && <p className="text-faint">Already members, skipped: {parsed.dup.join(', ')}</p>}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} busy={busy} disabled={!parsed.ok.length}>
            Add {parsed.ok.length || ''}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

function AwardSheet({ club, member, onClose }: { club: Club; member: Membership; onClose: () => void }) {
  const { email: me } = useMe();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState<string>('trophy');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await giveAward(club.id, { email: member.email, name: member.name, title: title.trim(), icon, reason: reason.trim() }, me);
      toast(`Badge sent to ${member.name || member.email}`);
      onClose();
    } catch (e) {
      toast(explain(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={`Give ${member.name || 'them'} a badge`}>
      <div className="space-y-4">
        <div className="flex justify-center py-2">
          <BadgePin shape="star" icon={icon} hue={club.hue} earned gold size={96} />
        </div>
        <Field label="Badge name">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder="Hackathon winner" autoFocus />
        </Field>
        <div>
          <p className="mb-2 text-[13.5px] font-medium text-muted">Icon</p>
          <div className="flex flex-wrap gap-2">
            {AWARD_ICONS.map((i) => (
              <button
                key={i}
                onClick={() => setIcon(i)}
                aria-pressed={icon === i}
                aria-label={i}
                className={cx('rounded-full p-0.5', icon === i ? 'ring-2 ring-accent' : 'opacity-60 hover:opacity-100')}
              >
                <BadgePin shape="round" icon={i} hue={club.hue} earned gold size={40} />
              </button>
            ))}
          </div>
        </div>
        <Field label="Why (optional)">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="First place at CodeSprint 2026" />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} busy={busy} disabled={!title.trim()}>
            Give badge
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
