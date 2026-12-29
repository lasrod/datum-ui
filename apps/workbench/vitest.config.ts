import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom', globals: true, setupFiles: ['./vitest.setup.ts'], include: ['src/**/*.test.{ts,tsx}'],
    // Vitest reads a stylesheet as empty unless it is named: exampleSettings.test.ts looks for class names in this one.
    css: { include: [/datum-ui\.css/] },
  },
});
