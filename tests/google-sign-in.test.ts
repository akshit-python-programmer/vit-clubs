import { expect, it, vi } from 'vitest';
import { browserPopupRedirectResolver, signInWithPopup } from 'firebase/auth';
import { auth } from '../src/firebase';
import { signInWithGoogle } from '../src/lib/actions';

vi.mock('../src/firebase', () => ({ auth: {}, db: {} }));
vi.mock('firebase/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('firebase/auth')>(),
  browserPopupRedirectResolver: class {},
  signInWithPopup: vi.fn(),
}));

it('opens the Google account chooser with the app auth instance and popup resolver', async () => {
  await signInWithGoogle();
  expect(signInWithPopup).toHaveBeenCalledWith(
    auth,
    expect.objectContaining({ providerId: 'google.com', customParameters: { prompt: 'select_account' } }),
    browserPopupRedirectResolver,
  );
});

it('passes popup errors back to the login page for email fallback', async () => {
  const error = { code: 'auth/popup-blocked' };
  vi.mocked(signInWithPopup).mockRejectedValueOnce(error);
  await expect(signInWithGoogle()).rejects.toBe(error);
});
