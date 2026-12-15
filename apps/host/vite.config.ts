import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { PORTS } from '@hush/shared';

export default defineConfig(({ command }) => ({
  // Online the TV page lives at hushparty.app/tv/ (TV_PATH); at home it is the root of port 5173.
  base: command === 'build' ? '/tv/' : '/',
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
