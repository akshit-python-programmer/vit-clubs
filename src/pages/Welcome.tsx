import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { APP_NAME } from '../config';
import { explain, saveProfile, signOut } from '../lib/actions';
import { useAuth } from '../lib/auth';
import { Button, Field, Input, useToast } from '../components/ui';
import { Splash, Wordmark, takeNext } from '../components/Shell';

/** "riya.menon2023@vitstudent.ac.in" -> "Riya Menon" */
function guessName(email: string) {
  return email
    .split('@')[0]!
    .replace(/[0-9]+/g, '')
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(' ');
}

export default function Welcome() {
  const { user, profile, loading, email, blocked } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(() => user?.displayName?.slice(0, 60) || guessName(email));
  const [regNo, setRegNo] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  if (blocked) return <Navigate to="/login" replace />;
  if (profile) return <Navigate to={takeNext()} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveProfile(user, name, regNo, true);
      navigate(takeNext(), { replace: true });
    } catch (err) {
      toast(explain(err), 'error');
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <Wordmark className="text-[34px]" />
      <h1 className="display mt-8 text-[30px] font-bold">Welcome to {APP_NAME}</h1>
      <p className="mt-2 text-muted">Club leads see this name on attendance lists and polls that aren’t anonymous.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Your name">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
        </Field>
        <Field label="Registration number" hint="Optional. Some clubs need it for event certificates.">
          <Input
            value={regNo}
            onChange={(e) => setRegNo(e.target.value)}
            maxLength={16}
            placeholder="24BCE1234"
            autoCapitalize="characters"
          />
        </Field>
        <Button type="submit" busy={busy} disabled={!name.trim()} className="w-full">
          Continue
        </Button>
      </form>
      <button onClick={() => signOut()} className="mt-6 text-[13.5px] text-faint hover:text-ink">
        Not {email}? Sign out
      </button>
    </div>
  );
}
