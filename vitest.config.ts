import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Server test files each start a real test server; running them one at a time
    // avoids network port clashes. The whole suite still takes only a few seconds.
    fileParallelism: false,
  },
});
