import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { PORTS } from '@hush/shared';

export default defineConfig({
  plugins: [react()],
  server: {
    port: PORTS.controller,
    strictPort: true,
    // Reachable from phones and the TV on the home Wi-Fi.
    host: true,
  },
});
