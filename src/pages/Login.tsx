import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Mail } from 'lucide-react';
import { ALLOWED_DOMAINS, APP_NAME, isVitEmail } from '../config';
import { usingEmulators } from '../firebase';
import { explain, finishSignIn, isSignInLink, rememberedEmail, sendLink, signInWithGoogle } from '../lib/actions';
import { useAuth } from '../lib/auth';
import { Button, Field, Input } from '../components/ui';
import { Splash, Wordmark, takeNext } from '../components/Shell';

// Decorative only: the poster wall behind the sign-in form.
const WALL = [
  ['Robotics', 205, '🤖'], ['Debate', 25, '🎙️'], ['Photo', 330, '📷'], ['Music', 285, '🎸'], ['Coding', 262, '⌘'],
  ['Dance', 350, '💃'], ['Astro', 232, '🔭'], ['Finance', 152, '📈'], ['Theatre', 8, '🎭'], ['Design', 305, '✏️'],
  ['Quiz', 62, '❓'], ['Chess', 42, '♞'], ['Green', 135, '🌱'], ['Esports', 272, '🎮'], ['Literary', 18, '📚'],
] as const;

function PosterWall() {
  const cols = [0, 1, 2].map((c) => WALL.filter((_, i) => i % 3 === c));
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden lg:relative lg:min-h-dvh">
      <div className="absolute inset-0 flex gap-3 px-3 opacity-90 lg:gap-4 lg:px-4" style={{ transform: 'rotate(-6deg) scale(1.25)' }}>
        {cols.map((col, ci) => (
          <div key={ci} className="flex-1 overflow-hidden">
            <div className="drift flex flex-col gap-3 lg:gap-4" style={{ animationDuration: `${70 + ci * 18}s`, animationDirection: ci % 2 ? 'reverse' : 'normal' }}>
              {[...col, ...col, ...col, ...col].map(([name, hue, emoji], i) => (
                <div
                  key={i}
                  style={{ ['--h' as string]: hue }}
                  className="poster flex aspect-[4/5] flex-col justify-between rounded-[22px] p-4"
                >
                  <span className="text-[24px]">{emoji}</span>
                  <span className="poster-title text-[27px] [overflow-wrap:normal]">{name}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-bg/30 via-bg/70 to-bg lg:bg-gradient-to-r lg:from-bg lg:via-bg/40 lg:to-bg/10" />
    </div>
  );
}

export default function Login() {
  const { user, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [googleError, setGoogleError] = useState('');

  if (loading) return <Splash />;
  if (user) return <Navigate to={takeNext()} replace />;

  const startGoogle = async () => {
    if (busy) return;
    setBusy('google');
    setError('');
    setGoogleError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      setGoogleError(code === 'auth/popup-blocked'
        ? 'Allow pop-ups for this site or use the email link below.'
        : 'Google sign-in failed. Try again or use the email link below.');
    } finally {
      setBusy(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setGoogleError('');
    setError('');
    if (!isVitEmail(email)) {
      setError(`Use your VIT email, ending in ${ALLOWED_DOMAINS.map((d) => '@' + d).join(' or ')}.`);
      return;
    }
    setBusy('email');
    try {
      await sendLink(email);
      setSent(email.trim().toLowerCase());
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative min-h-dvh overflow-hidden lg:grid lg:grid-cols-[minmax(420px,1fr)_1.15fr]">
      <div className="relative z-10 flex min-h-dvh flex-col justify-end px-6 pt-16 pb-[calc(40px+env(safe-area-inset-bottom))] sm:px-10 lg:order-first lg:justify-center lg:px-16 lg:pb-16">
        <div className="mx-auto w-full max-w-[400px] lg:mx-0">
          <Wordmark className="text-[40px]" />
          {!sent ? (
            <>
              <h1 className="display mt-6 text-[34px] font-bold text-balance sm:text-[40px]">
                Every club you’re in at VIT, in one place.
              </h1>
              <p className="mt-3 text-[15.5px] text-muted">
                Announcements, polls, events and your attendance. Use your VIT account to sign in.
              </p>
              <Button type="button" variant="secondary" className="mt-8 w-full" onClick={startGoogle}
                busy={busy === 'google'} disabled={!!busy}>
                Continue with Google
              </Button>
              {googleError && <p role="alert" className="mt-2 text-[13.5px] text-danger">{googleError}</p>}
              <div className="my-5 flex items-center gap-3 text-sm text-muted">
                <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
              </div>
              <form onSubmit={submit} className="space-y-3" noValidate>
                <Field label="VIT email">
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="firstname.lastname2024@vitstudent.ac.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={!!error}
                    aria-describedby={error ? 'login-error' : undefined}
                    required
                  />
                </Field>
                {error && (
                  <p id="login-error" className="text-[13.5px] text-danger" role="alert">
                    {error}
                  </p>
                )}
                <Button type="submit" busy={busy === 'email'} disabled={!!busy} className="w-full">
                  Email me a sign-in link
                </Button>
              </form>
            </>
          ) : (
            <SentState email={sent} onBack={() => setSent(null)} />
          )}
        </div>
      </div>
      <PosterWall />
    </div>
  );
}

function SentState({ email, onBack }: { email: string; onBack: () => void }) {
  const navigate = useNavigate();
  const [devError, setDevError] = useState('');

  // Local development only: the Auth emulator doesn't send email, so fetch the link it generated.
  const openDevLink = async () => {
    try {
      const r = await fetch(`http://${location.hostname}:9099/emulator/v1/projects/demo-quad/oobCodes`);
      const { oobCodes } = (await r.json()) as { oobCodes: { email: string; oobCode: string; requestType: string }[] };
      const code = oobCodes.filter((c) => c.email === email && c.requestType === 'EMAIL_SIGNIN').pop();
      if (!code) throw new Error('No link found yet');
      navigate(`/auth/finish?mode=signIn&oobCode=${code.oobCode}&apiKey=demo-key&lang=en`);
    } catch (e) {
      setDevError((e as Error).message);
    }
  };

  return (
    <div className="mt-8">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Mail className="size-6" />
      </div>
      <h1 className="display mt-5 text-[32px] font-bold">Check your inbox</h1>
      <p className="mt-2 text-[15.5px] text-muted">
        We sent a sign-in link to <span className="font-semibold text-ink">{email}</span>. Open it on this device to
        finish signing in. It can take a minute, and sometimes lands in Junk.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onBack}>
          Use a different email
        </Button>
        {usingEmulators && (
          <Button variant="ghost" onClick={openDevLink}>
            Open link (dev)
          </Button>
        )}
      </div>
      {devError && <p className="mt-2 text-[13px] text-danger">{devError}</p>}
    </div>
  );
}

export function FinishSignIn() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [needEmail, setNeedEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = isSignInLink(location.href);

  const finish = async (addr: string) => {
    setBusy(true);
    setError('');
    try {
      await finishSignIn(addr, location.href);
      navigate(takeNext(), { replace: true });
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  };

  const once = useRef(false);
  useEffect(() => {
    if (!valid || once.current) return;
    once.current = true;
    const remembered = rememberedEmail();
    if (remembered) finish(remembered);
    else setNeedEmail(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (user && !busy && !error) return <Navigate to={takeNext()} replace />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <Wordmark className="text-[34px]" />
      {!valid ? (
        <>
          <h1 className="display mt-8 text-[26px] font-bold">This link doesn’t work</h1>
          <p className="mt-2 text-muted">It may be incomplete or already used. Request a new one.</p>
          <Button className="mt-6" onClick={() => navigate('/login')}>
            Back to sign in
          </Button>
        </>
      ) : needEmail ? (
        <form
          className="mt-8 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            finish(email);
          }}
        >
          <h1 className="display text-[26px] font-bold">Confirm your email</h1>
          <p className="text-muted">You opened the link on a different device. Enter the email you used to request it.</p>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@vitstudent.ac.in" />
          {error && <p className="text-[13.5px] text-danger">{error}</p>}
          <Button type="submit" busy={busy} className="w-full" disabled={!isVitEmail(email)}>
            Sign in
          </Button>
        </form>
      ) : error ? (
        <>
          <h1 className="display mt-8 text-[26px] font-bold">Couldn’t sign you in</h1>
          <p className="mt-2 text-muted">{error}</p>
          <Button className="mt-6" onClick={() => navigate('/login')}>
            Request a new link
          </Button>
        </>
      ) : (
        <p className="mt-8 text-muted">Signing you in…</p>
      )}
      <p className="mt-10 text-[12.5px] text-faint">{APP_NAME} only accepts VIT email addresses.</p>
    </div>
  );
}
