// The shared look loads first, so app and game styles can build on it.
import '@hush/theme/pop.css';
import { StrictMode } from 'react';
import { configureServer } from '@hush/sdk';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './style.css';
import { SERVER_URL } from './site.ts';

// Online: talk to the game server at its own address. At home: the PC itself.
configureServer(SERVER_URL);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
