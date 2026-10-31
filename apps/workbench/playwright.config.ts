// Visual comparisons for a small set of representative screens and high-value states.
// Visual comparison detects change. It says nothing about whether the change is right:
// a reviewer decides that, and an updated baseline is not evidence of quality.
import { defineConfig } from '@playwright/test';

const port = 5180;

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 2,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  // Baselines are per platform: text rasterises differently between operating systems.
  // The directories carry page, size, fixture, and then theme-density-locale-scale.
  snapshotPathTemplate: '{testDir}/baselines/{platform}/{arg}{ext}',
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      stylePath: './e2e/stable.css',
      // Anti-aliasing noise, not design: 0.2 per pixel, and a few pixels in a screen.
      threshold: 0.2,
      maxDiffPixels: 24,
    },
  },
  use: {
    baseURL: `http://localhost:${port}`,
    browserName: 'chromium',
    colorScheme: 'dark',
    locale: 'en-GB',
    timezoneId: 'UTC',
  },
  webServer: {
    command: 'pnpm dev',
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
