// The shared look loads first, so app and game styles can build on it.
import '@hush/theme/pop.css';
import { StrictMode, type ReactNode } from 'react';
import { configureServer } from '@hush/sdk';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Landing } from './Landing.tsx';
import { PrivacyPolicy, TermsOfUse } from './Legal.tsx';
import './style.css';
import { SERVER_URL, isPhoneLike } from './site.ts';

// Online: talk to the game server at its own address. At home: the PC itself.
configureServer(SERVER_URL);

/**
 * Which page to show:
 *   /privacy, /terms   the legal pages
 *   /about             the landing page
 *   /                  online on a computer or TV: the landing page ("Start a party on this screen");
 *                      on a phone (and always at home on port 5174): the join form
 *   anything else      the phone app (/j/ABCD from the QR code, …)
 */
function page(): ReactNode {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/privacy') return <PrivacyPolicy />;
  if (path === '/terms') return <TermsOfUse />;
  if (path === '/about') return <Landing />;
  if (path === '/' && import.meta.env.PROD && !isPhoneLike()) return <Landing />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(<StrictMode>{page()}</StrictMode>);
