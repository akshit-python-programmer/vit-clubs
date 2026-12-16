import { Wordmark } from '../components/Shell';

const REPO = import.meta.env.VITE_REPO_URL as string | undefined;

/** Shown when the site is deployed without a Firebase project, so visitors don't hit a broken sign-in. */
export default function Setup() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
      <Wordmark className="text-[34px]" />
      <h1 className="display mt-8 text-[28px] leading-tight font-bold">Almost live. CLIIC needs its database.</h1>
      <p className="mt-3 text-muted">
        This site isn’t connected to a Firebase project yet, so nobody can sign in. If you run it, here’s what’s left:
      </p>
      <ol className="mt-6 list-decimal space-y-3 pl-5 marker:text-accent marker:font-semibold">
        <li>Create a free Firebase project.</li>
        <li>
          Turn on Google and email-link sign-in, and add{' '}
          <code className="rounded bg-raised px-1.5 py-0.5 text-[0.9em]">{location.hostname}</code> to the authorized
          domains.
        </li>
        <li>Create a Firestore database and publish the rules from firestore.rules.</li>
        <li>Add the web app’s config as Actions variables in the GitHub repo, then run the deploy again.</li>
      </ol>
      {REPO && (
        <a
          className="mt-8 font-semibold text-accent underline underline-offset-4"
          href={`${REPO}#host-it-on-github-pages`}
        >
          Read the full setup guide
        </a>
      )}
    </main>
  );
}
