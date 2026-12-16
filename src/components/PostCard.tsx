import { useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { Check, EyeOff, MoreHorizontal, Pin, PinOff, Trash2, Users } from 'lucide-react';
import { REACTIONS, type ReactionKey } from '../config';
import { db } from '../firebase';
import { castVote, deleteAnnouncement, explain, setPinned, toggleReaction } from '../lib/actions';
import { useMe } from '../lib/auth';
import { useLiveQuery, useNow } from '../lib/hooks';
import { Markdown } from '../lib/markdown';
import { ago, until } from '../lib/time';
import type { Announcement, Poll, Vote } from '../lib/types';
import { Avatar, Button, cx, Sheet, Spinner, useToast } from './ui';

export function PostCard({
  clubId,
  hue,
  post,
  myReactions,
  myVote,
  staff,
}: {
  clubId: string;
  hue: number;
  post: Announcement;
  myReactions: Partial<Record<ReactionKey, boolean>>;
  myVote: string[] | null;
  staff: boolean;
}) {
  const now = useNow();
  const toast = useToast();
  const [menu, setMenu] = useState(false);

  const act = async (fn: () => Promise<unknown>, done?: string) => {
    setMenu(false);
    try {
      await fn();
      if (done) toast(done);
    } catch (e) {
      toast(explain(e), 'error');
    }
  };

  return (
    <article
      className={cx(
        'relative border-b border-line px-4 py-5 sm:rounded-[20px] sm:border sm:px-5',
        post.pinned ? 'bg-accent-soft sm:border-accent-line' : 'sm:bg-surface',
      )}
    >
      {post.pinned && (
        <p className="mb-3 flex items-center gap-1.5 text-[12.5px] font-semibold text-accent">
          <Pin className="size-3.5" aria-hidden /> Pinned
        </p>
      )}
      <header className="flex items-center gap-3">
        <Avatar name={post.authorName} hue={hue} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-semibold">{post.authorName}</p>
          <p className="text-[12.5px] text-faint">
            <time dateTime={post.createdAt?.toDate().toISOString()}>{ago(post.createdAt, now)}</time>
            {post.editedAt && <span> (edited)</span>}
          </p>
        </div>
        {staff && (
          <div className="relative">
            <button
              onClick={() => setMenu((m) => !m)}
              aria-label="Post options"
              aria-expanded={menu}
              className="flex size-9 items-center justify-center rounded-full text-faint hover:bg-raised hover:text-ink"
            >
              <MoreHorizontal className="size-5" />
            </button>
            {menu && (
              <div className="absolute top-10 right-0 z-20 w-44 overflow-hidden rounded-2xl border border-line-strong bg-raised py-1 shadow-2xl">
                <button
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[14px] hover:bg-line"
                  onClick={() =>
                    act(() => setPinned(clubId, post.id, post.body, !post.pinned), post.pinned ? 'Unpinned' : 'Pinned to top')
                  }
                >
                  {post.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
                  {post.pinned ? 'Unpin' : 'Pin to top'}
                </button>
                <button
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[14px] text-danger hover:bg-line"
                  onClick={() => {
                    if (confirm('Delete this announcement? Reactions and votes on it will be lost.'))
                      act(() => deleteAnnouncement(clubId, post.id), 'Announcement deleted');
                    else setMenu(false);
                  }}
                >
                  <Trash2 className="size-4" /> Delete
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <Markdown text={post.body} className="mt-3 text-[15px] leading-[1.6]" />

      {post.poll && (
        <PollView clubId={clubId} aid={post.id} poll={post.poll} myVote={myVote} staff={staff} now={now} />
      )}

      <ReactionBar clubId={clubId} aid={post.id} counts={post.reactions} mine={myReactions} />
    </article>
  );
}

function ReactionBar({
  clubId,
  aid,
  counts,
  mine,
}: {
  clubId: string;
  aid: string;
  counts: Record<ReactionKey, number>;
  mine: Partial<Record<ReactionKey, boolean>>;
}) {
  const { user } = useMe();
  const toast = useToast();
  const [busy, setBusy] = useState<ReactionKey | null>(null);
  const [popped, setPopped] = useState<ReactionKey | null>(null);

  const toggle = async (key: ReactionKey) => {
    if (busy) return;
    const on = !mine[key];
    setBusy(key);
    if (on) setPopped(key);
    try {
      await toggleReaction(clubId, aid, user.uid, key, on);
    } catch (e) {
      toast(explain(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Reactions">
      {REACTIONS.map((r) => {
        const n = counts?.[r.key] ?? 0;
        const active = !!mine[r.key];
        return (
          <button
            key={r.key}
            onClick={() => toggle(r.key)}
            aria-pressed={active}
            aria-label={`${r.label}, ${n}`}
            className={cx(
              'flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-semibold tabular-nums transition-colors',
              active
                ? 'border-accent-line bg-accent-soft text-accent'
                : n > 0
                  ? 'border-line-strong text-muted hover:border-accent-line'
                  : 'border-transparent text-faint opacity-60 hover:opacity-100',
            )}
          >
            <span
              className={cx('text-[15px] leading-none', popped === r.key && 'pop')}
              onAnimationEnd={() => setPopped(null)}
              aria-hidden
            >
              {r.emoji}
            </span>
            {n > 0 && <span>{n}</span>}
          </button>
        );
      })}
    </div>
  );
}

function PollView({
  clubId,
  aid,
  poll,
  myVote,
  staff,
  now,
}: {
  clubId: string;
  aid: string;
  poll: Poll;
  myVote: string[] | null;
  staff: boolean;
  now: number;
}) {
  const { user, name } = useMe();
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [voters, setVoters] = useState(false);

  const closed = !!poll.closesAt && poll.closesAt.toMillis() <= now;
  const showResults = !!myVote || closed;
  const total = poll.voters || 0;
  const left = poll.closesAt ? until(poll.closesAt, now) : null;
  const max = Math.max(...poll.options.map((_, i) => poll.counts[String(i)] ?? 0));

  const pick = (id: string) =>
    setPicked((p) => (poll.multi ? (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]) : [id]));

  const submit = async () => {
    setBusy(true);
    try {
      await castVote(clubId, aid, user.uid, name, picked, poll.anonymous);
      toast('Vote recorded');
    } catch (e) {
      toast(explain(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-line-strong bg-bg/40 p-4">
      <p className="display text-[17px] font-bold">{poll.question}</p>
      <p className="mt-0.5 text-[12.5px] text-faint">{poll.multi ? 'Choose any that apply' : 'Choose one'}</p>

      <ul className="mt-3 space-y-2">
        {poll.options.map((label, i) => {
          const id = String(i);
          const n = poll.counts[id] ?? 0;
          const pct = total ? Math.round((n / total) * 100) : 0;
          const mine = myVote?.includes(id);
          const sel = picked.includes(id);
          if (showResults) {
            return (
              <li key={id} className="relative overflow-hidden rounded-xl border border-line">
                <div
                  className={cx('bar absolute inset-y-0 left-0', n === max && n > 0 ? 'bg-accent/30' : 'bg-line-strong/60')}
                  style={{ width: `${pct}%` }}
                />
                <div className="relative flex items-center justify-between gap-3 px-3.5 py-2.5 text-[14.5px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate">{label}</span>
                    {mine && <Check className="size-4 shrink-0 text-accent" aria-label="Your vote" />}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{pct}%</span>
                </div>
              </li>
            );
          }
          return (
            <li key={id}>
              <button
                onClick={() => pick(id)}
                aria-pressed={sel}
                className={cx(
                  'flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[14.5px] transition-colors',
                  sel ? 'border-accent bg-accent-soft' : 'border-line-strong hover:border-accent-line',
                )}
              >
                <span
                  className={cx(
                    'flex size-[18px] shrink-0 items-center justify-center border-2',
                    poll.multi ? 'rounded-md' : 'rounded-full',
                    sel ? 'border-accent bg-accent text-on-accent' : 'border-faint',
                  )}
                >
                  {sel && <Check className="size-3" strokeWidth={3.5} />}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-faint">
          <span>
            {total} {total === 1 ? 'vote' : 'votes'}
          </span>
          <span>{closed ? 'Closed' : left ? `Closes in ${left}` : 'Open'}</span>
          {poll.anonymous && (
            <span className="flex items-center gap-1">
              <EyeOff className="size-3.5" aria-hidden /> Anonymous
            </span>
          )}
        </p>
        {!showResults && (
          <Button size="sm" onClick={submit} busy={busy} disabled={!picked.length}>
            Vote
          </Button>
        )}
        {showResults && staff && !poll.anonymous && (
          <Button size="sm" variant="ghost" onClick={() => setVoters(true)}>
            <Users className="size-4" /> See who voted
          </Button>
        )}
      </div>
      {voters && <VotersSheet clubId={clubId} aid={aid} poll={poll} onClose={() => setVoters(false)} />}
    </div>
  );
}

function VotersSheet({ clubId, aid, poll, onClose }: { clubId: string; aid: string; poll: Poll; onClose: () => void }) {
  const votes = useLiveQuery<Vote>(
    query(collection(db, 'votes'), where('clubId', '==', clubId), where('aid', '==', aid)),
    `voters:${aid}`,
  );
  return (
    <Sheet open onClose={onClose} title="Who voted">
      {votes.loading ? (
        <Spinner />
      ) : (
        <div className="space-y-5">
          {poll.options.map((label, i) => {
            const names = votes.data.filter((v) => v.options.includes(String(i))).map((v) => v.name);
            return (
              <section key={i}>
                <h3 className="text-[14px] font-semibold">
                  {label} <span className="font-normal text-faint">({names.length})</span>
                </h3>
                <p className="mt-1 text-[14px] text-muted">{names.length ? names.join(', ') : 'No votes'}</p>
              </section>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
