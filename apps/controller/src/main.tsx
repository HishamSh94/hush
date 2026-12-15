// The shared look loads first, so app and game styles can build on it.
import '@hush/theme/pop.css';
import { StrictMode } from 'react';
import { configureServer } from '@hush/sdk';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './style.css';
import { SERVER_URL, isPhoneLike, tvUrl } from './site.ts';

// Online: talk to the game server at its own address. At home: the PC itself.
configureServer(SERVER_URL);

// hushparty.app on a computer or TV: straight to the TV page. Phones stay here and see the join form.
// (Only the bare address and only online; at home port 5174 is always the phone page.)
const toTv = import.meta.env.PROD && location.pathname === '/' && !isPhoneLike();
if (toTv) location.replace(tvUrl());
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
