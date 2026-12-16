import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const env = import.meta.env;
const configured = Boolean(env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_API_KEY);
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const usingEmulators = env.VITE_USE_EMULATORS === 'true' || (!configured && local);
/** Deployed without a Firebase project (e.g. a fresh GitHub Pages site): show setup steps instead of the app. */
export const setupNeeded = !configured && !usingEmulators;

const app = initializeApp(
  usingEmulators || setupNeeded
    ? { apiKey: 'demo-key', authDomain: 'demo-quad.firebaseapp.com', projectId: 'demo-quad', appId: 'demo' }
    : {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        appId: env.VITE_FIREBASE_APP_ID,
      },
);

// initializeAuth instead of getAuth leaves out pop-up, redirect and reCAPTCHA
// code that email-link sign-in never uses (a large share of the auth SDK).
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });

// Offline cache in production so the app opens instantly and works on patchy
// campus Wi-Fi; memory cache against the emulators so reseeding never shows stale data.
export const db = initializeFirestore(app, {
  localCache: usingEmulators
    ? memoryLocalCache()
    : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (usingEmulators) {
  const host = location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}
