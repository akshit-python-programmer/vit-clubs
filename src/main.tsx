import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import './app.css';
import { AuthProvider } from './lib/auth';
import { ToastProvider } from './components/ui';
import { AppShell, RequireProfile, Splash } from './components/Shell';
import { ErrorScreen } from './components/ErrorScreen';
import Login, { FinishSignIn } from './pages/Login';
import Welcome from './pages/Welcome';
import Home from './pages/Home';
import { applyTheme } from './lib/theme';
import { setupNeeded } from './firebase';
import Setup from './pages/Setup';

// Pages most people visit less often load on demand.
const Club = lazy(() => import('./pages/Club'));
const EventPage = lazy(() => import('./pages/Event'));
const CheckIn = lazy(() => import('./pages/CheckIn'));
const Explore = lazy(() => import('./pages/Explore'));
const Profile = lazy(() => import('./pages/Profile'));
const Admin = lazy(() => import('./pages/Admin'));

applyTheme((localStorage.getItem('quad.theme') as 'dark' | 'light' | 'system') || 'dark');

const router = createBrowserRouter(
  [
    { path: '/login', element: <Login />, errorElement: <ErrorScreen /> },
    { path: '/auth/finish', element: <FinishSignIn />, errorElement: <ErrorScreen /> },
    { path: '/welcome', element: <Welcome />, errorElement: <ErrorScreen /> },
    {
      element: (
        <RequireProfile>
          <AppShell />
        </RequireProfile>
      ),
      errorElement: <ErrorScreen />,
      children: [
        { index: true, element: <Home /> },
        { path: 'explore', element: <Explore /> },
        { path: 'me', element: <Profile /> },
        { path: 'admin', element: <Admin /> },
        { path: 'c/:clubId', element: <Club /> },
        { path: 'c/:clubId/board', element: <Club /> },
        { path: 'c/:clubId/board/:sub', element: <Club /> },
        { path: 'c/:clubId/manage', element: <Club /> },
        { path: 'c/:clubId/e/:eventId', element: <EventPage /> },
        { path: 'checkin/:clubId/:eventId', element: <CheckIn /> },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {setupNeeded ? (
      <Setup />
    ) : (
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<Splash />}>
            <RouterProvider router={router} />
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    )}
  </StrictMode>,
);
