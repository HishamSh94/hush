import '@hush/sdk/old-browsers'; // before everything that needs it
// The shared look loads first, so app and game styles can build on it.
import '@hush/theme/pop.css';
import { StrictMode } from 'react';
import { configureEdgeServer, edgeServerWanted, reportProblem, startErrorReporting } from '@hush/sdk';
import { CrashGuard } from '@hush/sdk/crash-guard';
import { preloadScreens } from '@hush/sdk/lazy-screen';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './style.css';
import { edgeServerUrl } from './site.ts';

// Online the game server is always Cloudflare (the same website). Only at home can a page use the old
// Colyseus server on this PC (npm run dev:render + ?server=render).
if (import.meta.env.PROD || edgeServerWanted()) configureEdgeServer(edgeServerUrl());
// Crashes on the real website go to Sentry (never at home).
startErrorReporting('tv', import.meta.env.PROD);

createRoot(document.getElementById('root')!, { onUncaughtError: (error) => reportProblem(error) }).render(
  <StrictMode>
    <CrashGuard className="center">
      <App />
    </CrashGuard>
  </StrictMode>,
);
// The lobby is up: fetch the game screens in the background, so starting a game is instant.
preloadScreens();
