import { defineConfig } from 'vitest/config';

// The unit tests of the packages products install, in one run, for their coverage together (`pnpm coverage`).
// Each package still has its own `test`, which `pnpm test` runs. The thresholds are a floor, not a goal: a change
// that drops below one adds the tests it lacks. The browser checks (`pnpm accept`) are not counted here.
export default defineConfig({
  test: {
    projects: ['packages/react', 'packages/quantity', 'packages/charts'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/*.d.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: { statements: 85, branches: 80, functions: 85, lines: 85 },
    },
  },
});
