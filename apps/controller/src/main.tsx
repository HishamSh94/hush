import '@hush/sdk/old-browsers'; // before everything that needs it
// The shared look loads first, so app and game styles can build on it.
import '@hush/theme/pop.css';
import { StrictMode, Suspense, lazy, type ReactNode } from 'react';
import { configureEdgeServer, edgeServerWanted, reportProblem, startErrorReporting } from '@hush/sdk';
import { CrashGuard } from '@hush/sdk/crash-guard';
import { preloadScreens } from '@hush/sdk/lazy-screen';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { DELETE_NOW, DeleteAccount, DeleteAccountNow } from './DeleteAccount.tsx';
import { InDeviceLanguage } from './deviceLanguage.tsx';
import { Games } from './Games.tsx';
import { Landing } from './Landing.tsx';
import { PrivacyPolicy, TermsOfUse } from './Legal.tsx';
import './style.css';
import { edgeServerUrl, isPhoneLike, isTvLike, tvUrl } from './site.ts';

// Online the game server is always Cloudflare (the same website). Only at home can a page use the old
// Colyseus server on this PC (npm run dev:render + ?server=render).
if (import.meta.env.PROD || edgeServerWanted()) configureEdgeServer(edgeServerUrl());
// Crashes on the real website go to Sentry (never at home).
startErrorReporting('phone', import.meta.env.PROD);

/** Downloaded only by whoever opens it. */
const Admin = lazy(() => import('./admin/Admin.tsx').then((m) => ({ default: m.Admin })));

/**
 * Which page to show:
 *   /privacy, /terms   the legal pages
 *   /delete-account    how to delete an account (and /delete-account/now: do it)
 *   /games             the list of games; /games/tap-rush: one game
 *   /about             the landing page
 *   /admin             the owner's dashboard
 *   /                  online on a TV: straight to the TV page; on a computer or tablet: the landing page
 *                      on a phone (and always at home on port 5174): the join form
 *   anything else      the phone app (/j/ABCD from the QR code, …)
 */
function page(): ReactNode {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/privacy') return <InDeviceLanguage><PrivacyPolicy /></InDeviceLanguage>;
  if (path === '/terms') return <InDeviceLanguage><TermsOfUse /></InDeviceLanguage>;
  if (path === '/delete-account') return <InDeviceLanguage><DeleteAccount /></InDeviceLanguage>;
  if (path === DELETE_NOW) return <InDeviceLanguage><DeleteAccountNow /></InDeviceLanguage>;
  if (path === '/games' || path.startsWith('/games/')) return <InDeviceLanguage><Games id={path.slice('/games/'.length)} /></InDeviceLanguage>;
  if (path === '/admin') return <Suspense><Admin /></Suspense>;
  if (path === '/about') return <InDeviceLanguage><Landing /></InDeviceLanguage>;
  if (path === '/' && import.meta.env.PROD && !isPhoneLike()) return <InDeviceLanguage><Landing /></InDeviceLanguage>;
  return <App />;
}

// A TV opening hushparty.app goes straight to the TV page (the remote is awkward on a web page).
const toTv = import.meta.env.PROD && (location.pathname === '/' || location.pathname === '') && isTvLike();
if (toTv) location.replace(tvUrl());
else {
  createRoot(document.getElementById('root')!, { onUncaughtError: (error) => reportProblem(error) }).render(<StrictMode><CrashGuard className="screen">{page()}</CrashGuard></StrictMode>);
  // The first screen is up: fetch the game screens in the background, so starting a game is instant.
  preloadScreens();
}
