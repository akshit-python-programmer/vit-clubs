# CLIIC: clubs at VIT

A small, installable web app for VIT student clubs. Students sign in with their VIT email, see every club they're in, react to announcements, vote in polls, register for events, check in with a QR code, track their attendance and collect badges. Club leads post, run events, take attendance and manage members from the same app.

## What's in it

**For students**
- Sign in with Google or an email link using a verified `@vitstudent.ac.in` or `@vit.ac.in` address
- **Your clubs**: one colour poster per club, with a count of new announcements
- **Announcements**: formatted posts, pinned posts, six emoji reactions and polls (single or multiple choice, optional close time, optional anonymity) that update live
- **Board**:
  - Notices (public to all of VIT, or members only)
  - Events: register, add to calendar, see spots left
  - Attendance: history and percentage
  - Badges
- **Badges**: eight automatic badges earned from attendance, polls and reactions, plus custom badges awarded by leads (gold rim)
- **Profile**: badges across clubs, dark/light theme
- **Explore**: every club's public board, and joining with a code
- Installable on phones (PWA), and works offline with cached data

**For club leads and core team**
- Post announcements and polls, pin or delete them
- Post notices, create events
- **QR check-in**: a full-screen code for the projector that changes every 20 seconds. Students scan it with their phone camera, so a forwarded photo stops working within a minute.
- Mark attendance by hand, export attendance to CSV
- Add members by pasting a list of emails, create and delete join codes, change roles, give badges
- **Roles**: member, core team, lead, faculty coordinator. A super-admin creates clubs.

## How it's built

| Part | Choice |
|---|---|
| App | React 19, TypeScript, Vite, Tailwind CSS 4, React Router |
| Backend | Firebase: Authentication (Google and email link), Cloud Firestore, Hosting |
| Server code | None. Every rule is enforced by `firestore.rules`. |

Everything runs on Firebase's free **Spark** plan. No Cloud Functions or paid services are needed.

### Security model

The browser is treated as untrusted. `firestore.rules` enforces every permission, and `tests/rules.test.ts` has 49 tests that try to break them.

- Only verified VIT email addresses can read or write anything. Any other Google or Firebase account gets nothing.
- Announcements are members only. Notices are public to VIT unless marked members only. Events are public to VIT.
- **Counters can't be faked:** a reaction, vote or registration count can only move by exactly one, in the same write as the record that justifies it. One vote per person per poll, no votes after closing, no registrations past capacity.
- **Anonymous polls are anonymous at the database level:** nobody, including leads, can read who voted for what.
- **QR attendance:** the database accepts only the current or previous token, and only while the lead's screen is actively rotating it. Students can never read the token directly.
- Members can't promote themselves. Join codes only grant the member role.
- Posts render a small Markdown subset straight to React elements. No HTML is ever injected.
- Hosting sends strict security headers (CSP, HSTS, frame-ancestors none, nosniff).

## Run it locally

Requirements: Node 20+ and Java 21+ (for the Firebase emulators).

```bash
npm install
npm run emulators      # terminal 1: local Auth + Firestore
npm run seed           # terminal 2: demo clubs, people and activity
npm run dev            # terminal 2: http://127.0.0.1:5173
```

Sign in with one of the demo accounts. The emulator doesn't send email, so after requesting a link press **Open link (dev)**.

| Email | Role |
|---|---|
| `riya.demo2024@vitstudent.ac.in` | Member of six clubs, core team in Lens & Light |
| `arjun.demo2023@vitstudent.ac.in` | Lead of Coding Collective |
| `demo.admin@vit.ac.in` | Super-admin |

To run the security rules tests: `npm run test:rules`

## Deploy to Firebase

1. Create a project at console.firebase.google.com. The Spark (free) plan is enough.
2. Under **Authentication → Sign-in method**, enable **Google**, choose a project support email and save. Also enable **Email/Password** and **Email link (passwordless sign-in)**.
3. **Authentication → Settings → Authorized domains**: add your domain if you'll use one besides `*.web.app`.
4. **Firestore Database**: create a database. Production mode is fine, because the rules get deployed.
5. **Project settings → Your apps**: add a Web app. Copy its config into `.env.local` (see `.env.example`).
6. Deploy:
   ```bash
   npx firebase login
   npx firebase use --add          # pick your project
   npm run deploy                  # builds, then deploys hosting, rules and indexes
   ```
7. Make yourself super-admin: in the Firestore console, create a document `admins/{your-vit-email}` (any fields). Then open **Admin** in the app to create clubs and appoint leads.

### Deploy to Firebase automatically from GitHub

`.github/workflows/firebase.yml` builds and deploys hosting, rules and indexes on every push to `main`. It skips the deploy until the secret below is set in the repository's **Settings → Secrets and variables → Actions**:

- **Variables** (optional): `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_APP_ID`. Both workflows default to the `cliicvit` project's public web config, so set these only to point at a different project.
- **Secret** `FIREBASE_SERVICE_ACCOUNT`: the whole JSON key from Firebase console → **Project settings → Service accounts → Generate new private key**

The site is then live at `https://cliicvit.web.app`. To deploy without pushing, run the workflow from the **Actions** tab.

## Host it on GitHub Pages

Every push to `main` builds the app and publishes it to GitHub Pages (`.github/workflows/pages.yml`). Pages hosts only the front end: sign-in and data still come from a Firebase project on the free plan. Until that project is connected, the site shows these setup steps instead of the app.

1. Do steps 1, 2 and 4 of "Deploy to Firebase" above: create the project, turn on Google and email-link sign-in, create the Firestore database.
2. **Authentication → Settings → Authorized domains**: add `<your-username>.github.io`. Both Google and email-link sign-in need this domain.
3. Publish the security rules and the one index. Either:
   - in the console, paste `firestore.rules` into **Firestore → Rules** and publish, then add a composite index under **Firestore → Indexes**: collection `notices`, `membersOnly` ascending, `createdAt` descending; or
   - from a clone of this repo: `npx firebase login`, then `npx firebase deploy --only firestore --project <project-id>`.
4. **Project settings → Your apps**: add a Web app. Then in this GitHub repo open **Settings → Secrets and variables → Actions → Variables** and add `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID` and `FIREBASE_APP_ID` from that config. These values are public by design, since they ship in the page's JavaScript; the security rules are what protect the data.
5. **Actions → Deploy to GitHub Pages → Run workflow.**
6. Make yourself super-admin (step 7 above).

GitHub Pages can't send HTTP headers, so the build puts the Content-Security-Policy in a meta tag, and github.io adds HTTPS and HSTS itself. Protection against the site being framed (`frame-ancestors`) only works as a header, so Firebase Hosting is the stricter of the two.

## Before launch

- **Email delivery:** sign-in emails come from `noreply@<project>.firebaseapp.com`. Send yourself a few at VIT addresses and check they don't land in Junk. You can set a custom sender domain under Authentication → Templates.
- **Allowed domains** live in two places: `src/config.ts` (for the form) and `vitEmail()` in `firestore.rules` (for enforcement). Change both, e.g. to add `vitapstudent.ac.in`.
- **Branding:** the app is called "CLIIC" and uses no VIT logo. Get the Students' Welfare office's approval before presenting it as official.

## Not built yet

- **Image uploads in posts:** Cloud Storage needs Firebase's paid Blaze plan.
- **Push notifications** (Firebase Cloud Messaging)
- **Editing posts and events** after publishing. You can delete and re-post them.
- **Search across announcements**

## Project layout

```
firestore.rules          all permissions (read this first)
tests/rules.test.ts      security tests
scripts/seed.mjs         demo data for the emulators
src/lib/actions.ts       every write the app makes
src/lib/badges.ts        automatic badge definitions
src/pages/               screens
src/components/          posters, tickets, badge pins, post cards, UI kit
src/app.css              design tokens (each club's colour comes from one hue value)
```
