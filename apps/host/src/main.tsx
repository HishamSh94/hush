// The shared look loads first, so app and game styles can build on it.
import '@hush/theme/pop.css';
import { StrictMode } from 'react';
import { configureEdgeServer, configureServer, edgeServerWanted, reportProblem, startErrorReporting } from '@hush/sdk';
import { preloadScreens } from '@hush/sdk/lazy-screen';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './style.css';
import { SERVER_URL, edgeServerUrl } from './site.ts';

// Online: talk to the game server at its own address. At home: the PC itself.
configureServer(SERVER_URL);
// The game server: Cloudflare for everyone (DEFAULT_GAME_SERVER), Render with ?server=render.
if (edgeServerWanted()) configureEdgeServer(edgeServerUrl());
// Crashes on the real website go to Sentry (never at home).
startErrorReporting('tv', import.meta.env.PROD);

createRoot(document.getElementById('root')!, { onUncaughtError: (error) => reportProblem(error) }).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
// The lobby is up: fetch the game screens in the background, so starting a game is instant.
preloadScreens();
