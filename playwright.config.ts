import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // One worker on CI: the three browser engines share a single in-memory mock API,
  // so serialising them stops concurrent document creation from interfering.
  workers: process.env['CI'] ? 1 : undefined,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3600',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // axe inspects the DOM and computed styles; running it once is enough and keeps
    // the cross-browser runs fast. Excluded here via the @axe tag in test titles.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grepInvert: /@axe/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, grepInvert: /@axe/ },
  ],
  webServer: [
    {
      command: 'pnpm mock:api',
      url: 'http://localhost:3700/api/documents',
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
    {
      command: 'pnpm dev',
      url: 'http://localhost:3600/documents',
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
  ],
});
