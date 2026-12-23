import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { PORTS } from '@hush/shared';

export default defineConfig(({ command }) => ({
  // Online the TV page lives at hushparty.app/tv/ (TV_PATH); at home it is the root of port 5173.
  base: command === 'build' ? '/tv/' : '/',
  // Not the usual "assets": until 2026-12-23 browsers could keep a wrong copy under those names (apps/edge/src/files.ts).
  // 'hidden': source maps for the error reports; scripts/build-web.mjs takes them out of the public website.
  build: { assetsDir: 'files', sourcemap: 'hidden' },
  plugins: [react()],
  // Games live in their own packages; make sure everyone shares one copy of React.
  resolve: { dedupe: ['react', 'react-dom'] },
  server: {
    port: PORTS.host,
    strictPort: true,
    // Reachable from phones and the TV on the home Wi-Fi.
    host: true,
  },
}));
