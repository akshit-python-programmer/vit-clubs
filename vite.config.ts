import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves a project site from /<repo>/; the deploy workflow sets BASE_PATH.
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');

/**
 * Static hosts like GitHub Pages can't send security headers, so production builds
 * carry the Content-Security-Policy as a meta tag. (firebase.json sends the same
 * policy as a header on Firebase Hosting, plus frame-ancestors, which a meta tag can't.)
 */
function csp(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // A build without a Firebase project talks to the local emulators.
  const emulators = env.VITE_USE_EMULATORS === 'true' || !env.VITE_FIREBASE_PROJECT_ID;
  const connect = [
    "'self'",
    'https://*.googleapis.com',
    'wss://*.googleapis.com',
    'https://*.firebaseio.com',
    'wss://*.firebaseio.com',
    ...(emulators ? ['http://127.0.0.1:*', 'http://localhost:*', 'ws://127.0.0.1:*', 'ws://localhost:*'] : []),
  ];
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://apis.google.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    emulators
      ? 'frame-src https://*.firebaseapp.com http://localhost:9099 http://127.0.0.1:9099'
      : 'frame-src https://*.firebaseapp.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'cliic-csp',
    apply: 'build',
    // Right after <meta charset>, ahead of every script and stylesheet it governs.
    transformIndexHtml: (html) =>
      html.replace(/(<meta charset[^>]*>)/i, `$1\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

export default defineConfig(({ mode }) => ({
  base,
  plugins: [
    react(),
    tailwindcss(),
    csp(mode),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'CLIIC: Clubs at VIT',
        short_name: 'CLIIC',
        description: 'Announcements, polls, events and attendance for your VIT clubs.',
        theme_color: '#15121F',
        background_color: '#15121F',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: `${base}index.html`,
        // Never cache auth or Firestore traffic; the SDK handles its own offline cache.
        navigateFallbackDenylist: [/\/__\//],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  server: { host: '127.0.0.1', port: 5173 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 20000, fileParallelism: false },
})) as never;
