import { useState } from 'react';
import { Navigate } from 'react-router';
import { ArrowRight, CalendarDays, Megaphone, Users } from 'lucide-react';
import { BASE_PATH } from '../config';
import { signInWithGoogle, signOut } from '../lib/actions';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui';
import { Splash, takeNext } from '../components/Shell';

export default function Login() {
  const { user, loading, blocked, email } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (loading) return <Splash />;
  if (user && !blocked) return <Navigate to={takeNext()} replace />;

  async function continueWithGoogle() {
    setBusy(true);
    setError('');
    try {
      if (user) await signOut();
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      setError(code === 'auth/popup-blocked'
        ? 'Allow pop-ups for this site and try again.'
        : 'Google sign-in failed. Try again in your browser.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh bg-[#f6f3eb] text-[#151e29] lg:grid-cols-[1fr_0.9fr]">
      <section className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-[12%]">
        <p className="display text-[34px] font-extrabold tracking-tight">CLIIC<span className="text-[#9c5630]">.</span></p>
        <div className="mx-auto w-full max-w-md py-16">
          <h1 className="display text-[clamp(44px,7vw,76px)] leading-[0.98] font-bold tracking-[-0.045em]">Clubs at VIT</h1>
          <p className="mt-5 max-w-sm text-base leading-7 text-[#4d5863]">
            Follow club announcements, RSVP to events and check your attendance.
          </p>
          <div className="mt-9 border-t border-[#d3d0c6] pt-6">
            <Button
              type="button"
              className="w-full !rounded-md !bg-[#163a54] !text-white hover:!bg-[#214e6c]"
              onClick={continueWithGoogle}
              busy={busy}
            >
              <span className="flex-1 text-left">{blocked ? 'Choose another Google account' : 'Continue with Google'}</span>
              <ArrowRight className="size-4" aria-hidden />
            </Button>
            {blocked
              ? <p className="mt-3 text-sm text-[#8b241c]" role="alert">{email || 'This account'} can’t access CLIIC. Choose your verified @vitstudent.ac.in Google account.</p>
              : <p className="mt-3 text-sm text-[#4d5863]">Use your @vitstudent.ac.in Google account.</p>}
            {error && <p className="mt-3 text-sm text-[#8b241c]" role="alert">{error}</p>}
          </div>
        </div>
        <img src={BASE_PATH + '/brand/vit.png'} alt="Vellore Institute of Technology" className="h-auto w-44" />
      </section>
      <aside className="flex flex-col justify-between gap-10 bg-[#152f43] px-6 py-10 text-[#f6f3eb] sm:px-12 lg:p-[12%]">
        <div>
          <p className="border-b border-white/30 pb-4 text-sm font-semibold">Campus clubs</p>
          <ul className="mt-4 divide-y divide-white/20">
            {([[Megaphone, 'Club announcements'], [CalendarDays, 'Events and check-ins'], [Users, 'Member channels']] as const)
              .map(([Icon, label]) => (
                <li key={label} className="flex items-center gap-4 py-5 text-lg">
                  <Icon className="size-5 text-[#edc573]" aria-hidden />{label}
                </li>
              ))}
          </ul>
        </div>
        <img src={BASE_PATH + '/brand/iic.png'} alt="Institution’s Innovation Council" className="w-full max-w-56 rounded-sm bg-white p-2" />
      </aside>
    </main>
  );
}
