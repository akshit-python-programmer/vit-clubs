import { useState } from 'react';
import { BarChart3, Plus, X } from 'lucide-react';
import { createEvent, explain, postAnnouncement, postNotice, type NewPoll } from '../lib/actions';
import { useMe } from '../lib/auth';
import { Button, Field, IconButton, Input, Sheet, Switch, Textarea, cx, useToast } from './ui';

export function AnnouncementComposer({ clubId, open, onClose }: { clubId: string; open: boolean; onClose: () => void }) {
  const { user, name } = useMe();
  const toast = useToast();
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [withPoll, setWithPoll] = useState(false);
  const [poll, setPoll] = useState<NewPoll>({ question: '', options: ['', ''], multi: false, anonymous: true, closesInDays: 3 });
  const [busy, setBusy] = useState(false);

  const options = poll.options.map((o) => o.trim()).filter(Boolean);
  const pollOk = !withPoll || (poll.question.trim() && options.length >= 2 && new Set(options).size === options.length);
  const ok = body.trim().length > 0 && pollOk;

  const submit = async () => {
    setBusy(true);
    try {
      await postAnnouncement(clubId, user, name, body, pinned, withPoll ? poll : null);
      toast('Announcement posted');
      setBody('');
      setPinned(false);
      setWithPoll(false);
      setPoll({ question: '', options: ['', ''], multi: false, anonymous: true, closesInDays: 3 });
      onClose();
    } catch (e) {
      toast(explain(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="New announcement" wide>
      <div className="space-y-4">
        <Field label="Message" hint="**bold**, *italic*, - lists and links work.">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={4000}
            placeholder="What should members know?"
            autoFocus
            className="min-h-36"
          />
        </Field>

        {!withPoll ? (
          <Button variant="secondary" size="sm" onClick={() => setWithPoll(true)}>
            <BarChart3 className="size-4" /> Add a poll
          </Button>
        ) : (
          <div className="space-y-3 rounded-2xl border border-line-strong p-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Poll</p>
              <Button variant="ghost" size="sm" onClick={() => setWithPoll(false)}>
                Remove poll
              </Button>
            </div>
            <Input
              placeholder="Question"
              value={poll.question}
              maxLength={200}
              onChange={(e) => setPoll({ ...poll, question: e.target.value })}
              aria-label="Poll question"
            />
            {poll.options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  placeholder={`Option ${i + 1}`}
                  value={o}
                  maxLength={100}
                  aria-label={`Option ${i + 1}`}
                  onChange={(e) => setPoll({ ...poll, options: poll.options.map((x, j) => (j === i ? e.target.value : x)) })}
                />
                {poll.options.length > 2 && (
                  <IconButton
                    label={`Remove option ${i + 1}`}
                    onClick={() => setPoll({ ...poll, options: poll.options.filter((_, j) => j !== i) })}
                  >
                    <X className="size-4" />
                  </IconButton>
                )}
              </div>
            ))}
            {poll.options.length < 6 && (
              <Button variant="ghost" size="sm" onClick={() => setPoll({ ...poll, options: [...poll.options, ''] })}>
                <Plus className="size-4" /> Add option
              </Button>
            )}
            <Switch checked={poll.multi} onChange={(v) => setPoll({ ...poll, multi: v })} label="Allow more than one choice" />
            <Switch
              checked={poll.anonymous}
              onChange={(v) => setPoll({ ...poll, anonymous: v })}
              label="Anonymous"
              description="Nobody, including leads, can see who voted for what."
            />
            <div>
              <p className="mb-2 text-[13.5px] font-medium text-muted">Closes</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { v: 1, l: 'In 1 day' },
                  { v: 3, l: 'In 3 days' },
                  { v: 7, l: 'In a week' },
                  { v: null, l: 'Never' },
                ].map((c) => (
                  <button
                    key={String(c.v)}
                    onClick={() => setPoll({ ...poll, closesInDays: c.v })}
                    className={cx(
                      'h-9 rounded-full border px-3.5 text-[13.5px] font-medium',
                      poll.closesInDays === c.v ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong text-muted',
                    )}
                  >
                    {c.l}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <Switch checked={pinned} onChange={setPinned} label="Pin to top" description="Pinned posts stay above new ones." />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} busy={busy} disabled={!ok}>
            Post
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

export function NoticeComposer({ clubId, open, onClose }: { clubId: string; open: boolean; onClose: () => void }) {
  const { name } = useMe();
  const toast = useToast();
  const [n, setN] = useState({ title: '', body: '', membersOnly: false, important: false });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await postNotice(clubId, name, n);
      toast('Notice posted');
      setN({ title: '', body: '', membersOnly: false, important: false });
      onClose();
    } catch (e) {
      toast(explain(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="New notice">
      <div className="space-y-4">
        <Field label="Title">
          <Input value={n.title} maxLength={120} onChange={(e) => setN({ ...n, title: e.target.value })} autoFocus />
        </Field>
        <Field label="Details">
          <Textarea value={n.body} maxLength={4000} onChange={(e) => setN({ ...n, body: e.target.value })} />
        </Field>
        <Switch
          checked={n.important}
          onChange={(v) => setN({ ...n, important: v })}
          label="Mark as important"
          description="Highlighted at the top of the board."
        />
        <Switch
          checked={n.membersOnly}
          onChange={(v) => setN({ ...n, membersOnly: v })}
          label="Members only"
          description="Off: every VIT student can read it."
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} busy={busy} disabled={!n.title.trim()}>
            Post notice
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function EventComposer({ clubId, open, onClose }: { clubId: string; open: boolean; onClose: () => void }) {
  const { name } = useMe();
  const toast = useToast();
  const tomorrow = new Date(Date.now() + 86400_000);
  const [e, setE] = useState({
    title: '',
    about: '',
    venue: '',
    date: localDate(tomorrow),
    start: '17:00',
    end: '19:00',
    capacity: '',
  });
  const [busy, setBusy] = useState(false);

  const startsAt = new Date(`${e.date}T${e.start}`);
  const endsAt = new Date(`${e.date}T${e.end}`);
  const timeOk = startsAt < endsAt;
  const ok = e.title.trim() && e.venue.trim() && timeOk;

  const submit = async () => {
    setBusy(true);
    try {
      await createEvent(clubId, name, {
        title: e.title,
        about: e.about,
        venue: e.venue,
        startsAt,
        endsAt,
        capacity: e.capacity ? Math.max(1, parseInt(e.capacity, 10)) : null,
      });
      toast('Event created');
      onClose();
    } catch (err) {
      toast(explain(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="New event">
      <div className="space-y-4">
        <Field label="Event name">
          <Input value={e.title} maxLength={120} onChange={(x) => setE({ ...e, title: x.target.value })} autoFocus />
        </Field>
        <Field label="Venue">
          <Input
            value={e.venue}
            maxLength={120}
            placeholder="e.g. SJT 801, Anna Auditorium"
            onChange={(x) => setE({ ...e, venue: x.target.value })}
          />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Date">
            <Input type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} />
          </Field>
          <Field label="Starts">
            <Input type="time" value={e.start} onChange={(x) => setE({ ...e, start: x.target.value })} />
          </Field>
          <Field label="Ends">
            <Input type="time" value={e.end} onChange={(x) => setE({ ...e, end: x.target.value })} />
          </Field>
        </div>
        {!timeOk && <p className="text-[13px] text-danger">The event has to end after it starts.</p>}
        <Field label="Capacity" hint="Leave empty for no limit.">
          <Input
            type="number"
            min={1}
            inputMode="numeric"
            value={e.capacity}
            onChange={(x) => setE({ ...e, capacity: x.target.value })}
          />
        </Field>
        <Field label="About">
          <Textarea value={e.about} maxLength={3000} onChange={(x) => setE({ ...e, about: x.target.value })} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} busy={busy} disabled={!ok}>
            Create event
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
